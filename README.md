# Jedi Order Archives - SQL Assistant (CS 306 Project Part 2, Group 94)

A Python application where an AI agent translates a question in plain English into an SQL
`SELECT` query for my Jedi Order MySQL database. The agent only writes the query. The user
reads it, can edit it, and runs it with the **Run** button. A query can also be written by hand.

This is a separate application. It does not use MongoDB or any file of my Part 1 application.

## Files

| File | What it is |
|---|---|
| `main.py` | Start file. The settings section is at the top. Flask routes of the application. |
| `agent.py` | The agent: sends the question and the schema to OpenRouter, reads the reply. |
| `database.py` | MySQL: connection with the read-only account, runs a query, reads the schema. |
| `sql_checker.py` | The check that allows only one read-only `SELECT` statement. |
| `prompts/system_prompt.txt` | The system prompt of the agent. |
| `templates/index.html`, `static/css/style.css`, `static/js/app.js` | The user interface. |
| `database.sql` | Creates and fills the whole `jedi_order` database. |
| `create_readonly_user.sql` | Creates the read-only MySQL user `jedi_reader`. |
| `.env.example` | Optional private settings file (placeholders only). |
| `requirements.txt` | The Python packages. |

## How to run

Needed: Python 3.10 or newer and MySQL 8.

1. Install the packages:

   ```
   pip install -r requirements.txt
   ```

2. Create the database: open `database.sql` in MySQL Workbench (as an administrator) and
   execute it. It creates the `jedi_order` database with its 6 tables and all the rows.

3. Create the read-only user: open `create_readonly_user.sql`, write a password instead of
   `REPLACE_WITH_YOUR_PASSWORD` and execute it. The user `jedi_reader` only gets the
   `SELECT` permission on `jedi_order`.

4. Open `main.py` and fill the **SETTINGS** section at the top: the OpenRouter API key, the
   model name, and the password of `jedi_reader` (and the host, port or user name if yours
   are different). Nothing else has to be changed.

   Instead of writing the key and the password in `main.py`, you can also copy
   `.env.example` to `.env` and write them there.

5. Start the application:

   ```
   python main.py
   ```

   It prints the address to open: <http://127.0.0.1:5000>. The application runs until it is
   closed with Ctrl+C.

## How to use

1. Type a question and click **Generate SQL**. The query of the agent appears in the SQL editor.
   Nothing is executed at this point.
2. Read the query and change it if you want, or type your own query in the editor.
3. Click **Run**. The application checks that the text is one read-only `SELECT` statement,
   executes it with the read-only account and shows the rows in the Results table.

`INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `CREATE`, `TRUNCATE`, two statements in one
text and everything else that is not a `SELECT` is rejected with a message.
