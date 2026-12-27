<div align="center">

# Jedi Order Archives

**A database project about the Jedi Order, in two parts: a web application and an SQL assistant.**

CS 306 Database Systems · Group 94

![MySQL](https://img.shields.io/badge/MySQL-4479A1?logo=mysql&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-5FA04E?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?logo=express&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-000000?logo=flask&logoColor=white)

<img src="docs/part1_dashboard.png" alt="The dashboard of the web application" width="880">

</div>

## Contents

- [About The Project](#about-the-project)
- [The Database](#the-database)
- [Part 1 - Web Application](#part-1---web-application)
- [Part 2 - SQL Assistant](#part-2---sql-assistant)
- [How To Run](#how-to-run)
- [Repository Structure](#repository-structure)
- [Built With](#built-with)

## About The Project

The project is built around one database that I designed for the Jedi Order: the Jedi, their
lightsabers, the councils, the missions, and who was a member of which council or took part in
which mission.

It has two parts. Each part is a separate application in its own folder.

| Part | Folder | What It Is |
|---|---|---|
| **Part 1** | [`Part1_JediOrderArchives`](Part1_JediOrderArchives) | A web application to add, list, search, change and delete the records. MySQL keeps the tables and MongoDB keeps the mission logs. |
| **Part 2** | [`Group94_AgenticDatabase`](Group94_AgenticDatabase) | An SQL assistant: you type a question, it writes a read-only `SELECT` query, you check it and run it. |

## The Database

Both parts use the same MySQL database, `jedi_order`.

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

| Table | Rows | What It Stores |
|---|---|---|
| `Jedi` | 18 | Name, rank, title and the master of each Jedi |
| `Lightsaber` | 15 | Blade color, crystal type and the owner of each lightsaber |
| `Council` | 5 | The councils of the Jedi Order and their task |
| `Mission` | 11 | Missions with planet, threat level and outcome |
| `Council_Membership` | 15 | Which Jedi is or was a member of which council, with dates |
| `Mission_Assignment` | 23 | Which Jedi took part in which mission, and in which role |

- A Jedi can have a master, who is also a Jedi (`master_id` points to the same table).
- Jedi and councils are a many-to-many relation, and `Council_Membership` keeps the history with dates.
- Jedi and missions are also many-to-many, through `Mission_Assignment`.
- Part 1 also uses a MongoDB collection, `mission_logs`, for the reports that the Jedi write about their missions.

## Part 1 - Web Application

A web application for the whole database. Folder: [`Part1_JediOrderArchives`](Part1_JediOrderArchives)

- Pages for the Jedi, lightsabers, councils, missions and mission logs.
- Create, read, update and delete on every page, with search and filters.
- The tables are in MySQL and the mission logs are in MongoDB. The dashboard reads from both.
- The input is checked in the browser and again on the server.
- Rules of the Order are checked before saving, for example there can be only one Grand Master.
- A red message is shown instead of a crash when one of the databases is not running.

| Jedi | Missions |
|---|---|
| ![The Jedi page](docs/part1_jedi.png) | ![The missions page](docs/part1_missions.png) |

| Mission Logs (MongoDB) | Dashboard |
|---|---|
| ![The mission logs page](docs/part1_mission_logs.png) | ![The dashboard](docs/part1_dashboard.png) |

## Part 2 - SQL Assistant

A question in plain English is translated into one SQL query. Folder: [`Group94_AgenticDatabase`](Group94_AgenticDatabase)

- The query is shown in an editor first. It runs only when you click **Run**.
- A query can also be typed by hand.
- The results are shown in a table with the column names.
- The application connects with a read-only MySQL user, so the data cannot be changed.
- `INSERT`, `UPDATE`, `DELETE`, `DROP` and other modifying statements are rejected before they reach the database.

| A Question And Its Query | A DELETE Is Rejected |
|---|---|
| ![A question, the generated query and its result](docs/part2_question.png) | ![A DELETE typed by hand is rejected](docs/part2_delete_rejected.png) |

## How To Run

Each folder has its own README with all the steps. In short:

**Part 1** (Node.js 18 or newer, MySQL 8, MongoDB)

```
cd Part1_JediOrderArchives
npm install
copy .env.example .env
npm run init-db
npm start
```

Then open <http://localhost:3000>.

**Part 2** (Python 3.10 or newer, MySQL 8, an OpenRouter API key)

```
cd Group94_AgenticDatabase
pip install -r requirements.txt
python main.py
```

Run `database.sql` and `create_readonly_user.sql` in MySQL first and fill the settings at the
top of `main.py`. Then open <http://127.0.0.1:5000>.

## Repository Structure

```
Part1_JediOrderArchives/     Part 1: web application (Node.js, Express, EJS)
    app.js, db.js            start file and database connections
    routes/                  one file for each page
    views/                   the pages (EJS templates)
    database/                scripts that create and fill MySQL and MongoDB
    screenshots/             test screenshots of Part 1
Group94_AgenticDatabase/     Part 2: SQL assistant (Python, Flask)
    main.py                  start file with the settings
    agent.py                 writes the query for a question
    database.py              runs a query with the read-only user
    sql_checker.py           allows only one read-only SELECT statement
    database.sql             creates and fills the whole database
docs/                        screenshots of this page
```

## Built With

| | Part 1 | Part 2 |
|---|---|---|
| **Language** | JavaScript (Node.js) | Python |
| **Web Framework** | Express with EJS templates | Flask |
| **Databases** | MySQL and MongoDB | MySQL |
| **Page Style** | Bootstrap 5 and my own style sheet | My own HTML, CSS and JavaScript |
