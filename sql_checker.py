"""
sql_checker.py - checks that a query is ONE read-only SELECT statement.

The application is read-only. Before a query is sent to MySQL, check_read_only()
looks at the text. INSERT, UPDATE, DELETE, DROP, ALTER, CREATE, TRUNCATE and
two statements in one text are rejected with a message for the user.

The same check is used for the queries of the agent and for the queries typed by hand.
"""

# A SELECT query does not need these words, so a query that has one of them is rejected.
# INTO is in the list because SELECT ... INTO writes the result into a file or a variable.
FORBIDDEN_WORDS = [
    "INSERT", "UPDATE", "DELETE", "REPLACE", "DROP", "ALTER", "CREATE", "TRUNCATE",
    "RENAME", "GRANT", "REVOKE", "CALL", "LOCK", "INTO",
]


def get_words(query):
    """Returns the words of a query in capital letters.

    Example: "SELECT j.jedi_name, COUNT(*)"  ->  ["SELECT", "J", "JEDI_NAME", "COUNT"]
    """
    text = ""
    for ch in query.upper():
        if ch.isalnum() or ch == "_":
            text = text + ch
        else:
            text = text + " "
    return text.split()


def check_read_only(sql):
    """Checks a query. Returns (True, "") if it may run, or (False, message) if not."""
    if sql is None or sql.strip() == "":
        return False, "The SQL editor is empty. Write a query or generate one first."

    query = sql.strip()

    # One semicolon at the end is fine
    if query.endswith(";"):
        query = query[:-1].strip()

    # 1) Only one statement: there must be no other semicolon
    if ";" in query:
        return False, ("Only one statement can be run at a time. "
                       "Remove everything after the first semicolon.")

    words = get_words(query)

    # 2) The statement must be a SELECT (WITH ... SELECT is also a SELECT query)
    if len(words) == 0 or (words[0] != "SELECT" and words[0] != "WITH"):
        if len(words) > 0 and words[0] in FORBIDDEN_WORDS:
            return False, ("Only SELECT queries are allowed. This application is read-only, "
                           "so a " + words[0] + " statement is rejected and nothing was changed.")
        return False, "Only SELECT queries are allowed. The query must start with SELECT."

    # 3) No word that changes data anywhere in the query (also not after WITH or in a subquery)
    for word in FORBIDDEN_WORDS:
        if word in words:
            return False, ("The query contains the keyword " + word + ", which is not allowed. "
                           "Only read-only SELECT queries can be run, so nothing was changed.")

    return True, ""
