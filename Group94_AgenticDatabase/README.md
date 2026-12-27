# Jedi Order Archives - SQL Assistant

A small web application for my Jedi Order MySQL database. You type a question in plain English,
the application writes an SQL `SELECT` query for it, and you check the query and run it yourself
with the **Run** button. A query can also be typed by hand.

This is my project for CS 306 Database Systems (Project Part 2, Group 94). The database is the one
I designed and filled in Part 1 of the project.

![A question, the generated query and its result](docs/screenshot_question.png)

## The Database

`database.sql` creates the `jedi_order` database with six tables and fills them with data.

| Table | Rows | What It Stores | Key |
|---|---|---|---|
| `Jedi` | 18 | Name, rank, title and the master of each Jedi | `jedi_id` |
| `Lightsaber` | 15 | Blade color, crystal type and the owner of each lightsaber | `lightsaber_id` |
| `Council` | 5 | The councils of the Jedi Order and their task | `council_id` |
| `Mission` | 11 | Missions with planet, threat level and outcome | `mission_id` |
| `Council_Membership` | 15 | Which Jedi is or was a member of which council, with dates | `council_id`, `jedi_id`, `appointment_date` |
| `Mission_Assignment` | 23 | Which Jedi took part in which mission, and in which role | `mission_id`, `jedi_id` |

```mermaid
erDiagram
    Jedi |o--o{ Jedi : "trains"
    Jedi ||--o{ Lightsaber : "owns"
    Jedi ||--o{ Council_Membership : "joins"
    Council ||--o{ Council_Membership : "has members"
    Jedi ||--o{ Mission_Assignment : "is assigned to"
    Mission ||--o{ Mission_Assignment : "has a team"

    Jedi {
        int jedi_id PK
        varchar jedi_name
        varchar jedi_rank
        int master_id FK "the master, also a Jedi"
        varchar jedi_title
    }
    Lightsaber {
        int lightsaber_id PK
        int jedi_id FK "the owner"
        varchar blade_color
        varchar crystal_type
        varchar emitter_design
        boolean is_main
    }
    Council {
        int council_id PK
        varchar council_name
        varchar council_task
    }
    Mission {
        int mission_id PK
        varchar mission_name
        varchar planet
        varchar threat_level
        varchar outcome "empty while ongoing"
    }
    Council_Membership {
        int council_id PK, FK
        int jedi_id PK, FK
        date appointment_date PK
        date resignation_date "empty for a current member"
        varchar member_type
    }
    Mission_Assignment {
        int mission_id PK, FK
        int jedi_id PK, FK
        varchar assigned_role
    }
```

Some points of the design:

- A Jedi can have a master, who is also a Jedi (`master_id` points to the same table).
- A Jedi can own more than one lightsaber. `is_main` marks the main one.
- Jedi and councils are a many-to-many relation. `Council_Membership` keeps the history: a
  membership without a `resignation_date` is a current one, and the same Jedi can join a
  council again on a later date.
- Jedi and missions are also many-to-many, through `Mission_Assignment`.
- A mission without an `outcome` is still going on.

Some questions the database can answer:

- How many missions has each Jedi taken part in?
- Which missions have a team of at least three Jedi?
- Which three councils have the most current members?
- Which Jedi are the master of at least one other Jedi?
- For each Jedi rank, how many lightsabers do the Jedi of that rank own?

## What The Application Does

- You can write a query by hand or let the application write one from a question.
- A generated query is never run automatically. It is shown in the editor first, so you can read and change it.
- The results are shown in a table with the column names.
- The page shows the connected MySQL user, its permissions and the tables with their columns.
- The database cannot be changed from the application (see "Read-Only" below).
- Readable messages for errors: MySQL error, no rows, no database connection, wrong API key, busy model.

## How It Works

1. You type a question and click **Generate SQL**.
2. `main.py` reads the schema of the database from MySQL (`SHOW CREATE TABLE`).
3. `agent.py` sends the schema and the question to a language model on [OpenRouter](https://openrouter.ai)
   and gets back one `SELECT` query as text. Nothing is executed.
4. The query appears in the SQL editor. You can change it.
5. You click **Run**. `sql_checker.py` checks that the text is one read-only `SELECT` statement.
6. `database.py` runs it with a read-only MySQL user and the page shows the rows.

## Read-Only

The application has three protections, so the data cannot be changed:

1. **The check before running.** Only one statement, it must start with `SELECT`, and words like
   `INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `CREATE` and `TRUNCATE` are rejected.
2. **A read-only transaction.** Every query runs inside `START TRANSACTION READ ONLY`.
3. **A read-only MySQL user.** The application connects as `jedi_reader`, which only has the
   `SELECT` permission. It never connects as root.

A `DELETE` typed by hand is rejected by the Run button:

![A DELETE typed by hand is rejected](docs/screenshot_delete_rejected.png)

And a request to change data is answered with a message instead of a query:

![A request to delete data is answered with a message](docs/screenshot_agent_refuses.png)

## Files

| File | What It Is |
|---|---|
| `main.py` | Start file. The settings section is at the top. Flask routes of the application. |
| `agent.py` | Sends the question and the schema to the model on OpenRouter, reads the reply. |
| `database.py` | MySQL: connection with the read-only account, runs a query, reads the schema. |
| `sql_checker.py` | The check that allows only one read-only `SELECT` statement. |
| `prompts/system_prompt.txt` | The instructions for the model. |
| `templates/index.html`, `static/css/style.css`, `static/js/app.js` | The user interface. |
| `database.sql` | Creates and fills the whole `jedi_order` database. |
| `create_readonly_user.sql` | Creates the read-only MySQL user `jedi_reader`. |
| `.env.example` | Optional private settings file (placeholders only). |
| `requirements.txt` | The Python packages. |
| `docs/` | The screenshots of this page. |

## How To Run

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

## How To Use

1. Type a question and click **Generate SQL**. The generated query appears in the SQL editor.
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
- A generated query can be wrong, so always read it before you run it.

## Built With

Python, Flask, MySQL (`mysql-connector-python`), the `openai` package for OpenRouter, and plain
HTML, CSS and JavaScript for the page.
