# Jedi Order Archives - SQL Assistant

Ask a question in plain English and get an SQL query for it.

An AI agent translates the question into one `SELECT` query for my Jedi Order MySQL database.
The agent only writes the query. You read it, can edit it, and run it yourself with the
**Run** button. A query can also be typed by hand.

This is my project for CS 306 Database Systems (Project Part 2, Agentic Database Systems, Group 94).

![A question, the query of the agent and its result](docs/screenshot_question.png)

## What it can do

- Translates a question into SQL with a model on [OpenRouter](https://openrouter.ai) (free models work).
- The agent gets the real schema of the database (`SHOW CREATE TABLE`), so the tables and columns are not written in the Python code.
- The query is never run automatically. It is shown in an editor first.
- The results are shown in a table with the column names.
- The database cannot be changed from the application (see "Read-only" below).
- Readable messages for errors: wrong API key, busy model, MySQL error, no rows, no database connection.

## How it works

1. You type a question and click **Generate SQL**.
2. `main.py` reads the schema from MySQL and gives it to the agent together with the question.
3. The agent (`agent.py`) asks the model and gets back one `SELECT` query as text. Nothing is executed.
4. The query appears in the SQL editor. You can change it.
5. You click **Run**. `sql_checker.py` checks that the text is one read-only `SELECT` statement.
6. `database.py` runs it with a read-only MySQL user and the page shows the rows.

## Read-only

The application has three protections, so the data cannot be changed:

1. **The check before running.** Only one statement, it must start with `SELECT`, and words like
   `INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `CREATE` and `TRUNCATE` are rejected.
2. **A read-only transaction.** Every query runs inside `START TRANSACTION READ ONLY`.
3. **A read-only MySQL user.** The application connects as `jedi_reader`, which only has the
   `SELECT` permission. It never connects as root.

If you ask the agent to change data, it answers with a message instead of a query:

![The agent refuses to delete data](docs/screenshot_agent_refuses.png)

And a `DELETE` typed by hand is rejected by the Run button:

![A DELETE typed by hand is rejected](docs/screenshot_delete_rejected.png)

## The database

`database.sql` creates the `jedi_order` database with six tables and fills them:

| Table | Rows | What it stores |
|---|---|---|
| `Jedi` | 18 | Name, rank, title and the master of each Jedi |
| `Lightsaber` | 15 | The lightsabers and their owners |
| `Council` | 5 | The councils of the Jedi Order |
| `Mission` | 11 | Missions with planet, threat level and outcome |
| `Council_Membership` | 15 | Which Jedi is or was a member of which council |
| `Mission_Assignment` | 23 | Which Jedi took part in which mission |

Some questions you can try:

- How many missions has each Jedi taken part in?
- Which missions have a team of at least three Jedi?
- Which three councils have the most current members?
- Which Jedi have taken part in more missions than the average?

## Models I tried

I asked three free models the same ten questions and compared the results with my own SQL.
Only `MODEL_NAME` in `main.py` was changed between the runs.

| Model | Correct | Average time per question |
|---|---|---|
| `nvidia/nemotron-3.5-lightning:free` | 10 of 10 | 39.9 s |
| `recursive/flint-v1.1:free` | 9 of 10 | 38.4 s |
| `particle-ai/particle-1:free` | 8 of 10 | 9.5 s |

The application uses the first one, because it was the only one with all ten results correct.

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
| `docs/` | The screenshots of this page. |

## How to run

Needed: Python 3.10 or newer, MySQL 8 and a free [OpenRouter](https://openrouter.ai) API key.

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
   `.env.example` to `.env` and write them there. The `.env` file is not uploaded to GitHub.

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

## Limits

- The read-only check is simple. It does not understand strings, so a harmless query with a
  word like `update` inside a string (for example `WHERE jedi_name = 'Update me'`) is rejected too.
- Free models can be slow or busy, and a free OpenRouter key has a daily limit of requests.
- The agent can make mistakes, so always read the query before you run it.

## Built with

Python, Flask, MySQL (`mysql-connector-python`), the `openai` package for OpenRouter, and plain
HTML, CSS and JavaScript for the page.
