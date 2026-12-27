# Jedi Order Archives

My project for CS 306 Database Systems (Group 94). It is built around one database that I
designed for the Jedi Order: the Jedi, their lightsabers, the councils, the missions, and who
was a member of which council or took part in which mission.

The project has two parts. Each part is a separate application in its own folder.

| Part | Folder | What it is | Built with |
|---|---|---|---|
| Part 1 | [`Part1_JediOrderArchives`](Part1_JediOrderArchives) | A web application to add, list, search, change and delete the records. MySQL keeps the tables and MongoDB keeps the mission logs. | Node.js, Express, EJS, MySQL, MongoDB |
| Part 2 | [`Group94_AgenticDatabase`](Group94_AgenticDatabase) | An SQL assistant: you type a question, it writes a read-only `SELECT` query, you check it and run it. | Python, Flask, MySQL |

Each folder has its own README that explains how to run it.

## The database

Both parts use the same MySQL database, `jedi_order`, with six tables:

```mermaid
erDiagram
    Jedi ||--o{ Jedi : "is master of"
    Jedi ||--o{ Lightsaber : "owns"
    Jedi ||--o{ Council_Membership : "is member"
    Council ||--o{ Council_Membership : "has"
    Jedi ||--o{ Mission_Assignment : "takes part"
    Mission ||--o{ Mission_Assignment : "has"
```

Part 1 also uses a MongoDB collection, `mission_logs`, for the reports that the Jedi write
about their missions.

## Part 1 - Web application

Pages for the Jedi, lightsabers, councils, missions and mission logs, with create, read,
update, delete, search and input checks.

![Part 1: the mission logs page](Part1_JediOrderArchives/screenshots/03_retrieve.jpg)

## Part 2 - SQL assistant

A question in plain English is translated into one SQL query. The query is shown first, and
it runs only when you click Run. The application connects with a read-only MySQL user, so the
data cannot be changed.

![Part 2: a question, the generated query and its result](Group94_AgenticDatabase/docs/screenshot_question.png)
