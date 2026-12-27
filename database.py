"""
database.py - everything that talks to MySQL.

All functions connect with the read-only account from the settings of main.py.
A new connection is opened for every request and closed again, so the application
keeps working if MySQL is restarted while it is running.
"""

import time

import mysql.connector

MAX_ROWS = 1000     # at most this many rows are sent to the page


def connect(settings):
    """Opens a connection with the read-only account."""
    return mysql.connector.connect(
        host=settings["host"],
        port=settings["port"],
        user=settings["user"],
        password=settings["password"],
        database=settings["database"],
        connection_timeout=5,
    )


def connection_message(err, settings):
    """Makes a sentence for the user from a MySQL connection error."""
    if err.errno in (2003, 2002, 2005):
        return ("Cannot connect to MySQL at " + str(settings["host"]) + ":" + str(settings["port"]) +
                ". Check that the MySQL server is running and that DB_HOST and DB_PORT in the settings are correct.")
    if err.errno == 1045:
        return ("MySQL did not accept the user name or the password of '" + str(settings["user"]) +
                "'. Check DB_USER and DB_PASSWORD in the settings.")
    if err.errno in (1049, 1044):
        return ("The user '" + str(settings["user"]) + "' has no access to the database '" +
                str(settings["database"]) + "', or the database does not exist. Run database.sql and "
                "create_readonly_user.sql, or check DB_NAME in the settings.")
    return "Database connection error: " + str(err)


def to_text(value):
    """Numbers and texts stay as they are. Dates and decimal numbers are changed to text for the page."""
    if value is None or isinstance(value, (int, float, str)):
        return value
    if isinstance(value, (bytes, bytearray)):
        return value.decode("utf-8", "replace")
    return str(value)


def run_query(sql, settings):
    """Runs one SELECT query and returns its column names and rows.

    The query is checked by sql_checker before this function is called. As a second
    protection the query runs inside a READ ONLY transaction, and as a third one the
    account itself only has the SELECT permission.
    """
    sql = sql.strip()
    if sql.endswith(";"):
        sql = sql[:-1]

    try:
        connection = connect(settings)
    except mysql.connector.Error as err:
        return {"ok": False, "kind": "connection", "message": connection_message(err, settings)}

    try:
        cursor = connection.cursor()
        cursor.execute("SET SESSION MAX_EXECUTION_TIME = 15000")   # MySQL stops a SELECT after 15 seconds
        cursor.execute("START TRANSACTION READ ONLY")

        start = time.time()
        cursor.execute(sql)
        rows = cursor.fetchall()
        seconds = round(time.time() - start, 3)

        columns = []
        for column in cursor.description:
            columns.append(column[0])
    except mysql.connector.Error as err:
        connection.close()
        return {"ok": False, "kind": "query", "message": "MySQL error " + str(err.errno) + ": " + str(err.msg)}

    connection.close()

    # Only the first MAX_ROWS rows are sent to the page
    shown_rows = []
    for row in rows[:MAX_ROWS]:
        new_row = []
        for value in row:
            new_row.append(to_text(value))
        shown_rows.append(new_row)

    return {
        "ok": True,
        "columns": columns,
        "rows": shown_rows,
        "row_count": len(rows),
        "truncated": len(rows) > MAX_ROWS,
        "seconds": seconds,
    }


def get_schema(settings):
    """Returns the CREATE TABLE statement of every table as one text.

    This text is the schema description that is given to the agent. It contains the
    tables, columns, data types, primary keys and foreign keys of the real database.
    It returns two values: (schema, "") or (None, error message).
    """
    try:
        connection = connect(settings)
        cursor = connection.cursor()

        cursor.execute("SHOW TABLES")
        tables = []
        for row in cursor.fetchall():
            tables.append(row[0])

        statements = []
        for table in tables:
            cursor.execute("SHOW CREATE TABLE `" + table + "`")
            statements.append(cursor.fetchone()[1])

        connection.close()
    except mysql.connector.Error as err:
        return None, connection_message(err, settings)

    if len(statements) == 0:
        return None, "The database '" + str(settings["database"]) + "' has no tables. Run database.sql first."
    return "\n\n".join(statements), ""


def get_status(settings):
    """Information for the Connection box of the page: who is connected, with which permissions."""
    status = {
        "connected": False,
        "user": settings["user"],
        "host": settings["host"],
        "port": settings["port"],
        "database": settings["database"],
        "grants": [],
        "read_only": False,
        "tables": [],
        "message": "",
    }

    try:
        connection = connect(settings)
        cursor = connection.cursor()

        cursor.execute("SELECT CURRENT_USER()")
        status["user"] = cursor.fetchone()[0]

        # The permissions of the account. Read-only means that every line is USAGE (no permission) or SELECT
        cursor.execute("SHOW GRANTS")
        read_only = True
        for row in cursor.fetchall():
            grant = row[0]
            status["grants"].append(grant)
            if not (grant.startswith("GRANT USAGE ON") or grant.startswith("GRANT SELECT ON")):
                read_only = False
        status["read_only"] = read_only

        # Tables and columns, shown on the page to help writing queries by hand
        cursor.execute("SHOW TABLES")
        names = []
        for row in cursor.fetchall():
            names.append(row[0])

        for name in names:
            cursor.execute("SHOW COLUMNS FROM `" + name + "`")
            columns = []
            for column in cursor.fetchall():
                # column = (name, type, null, key, default, extra)
                columns.append({"name": column[0], "type": to_text(column[1]), "key": to_text(column[3])})
            status["tables"].append({"name": name, "columns": columns})

        connection.close()
        status["connected"] = True
    except mysql.connector.Error as err:
        status["message"] = connection_message(err, settings)

    return status
