# Jedi Order Archives - CS 306 Project Part 1 (Group 94)

This is the web application I made for my Jedi Order database. **MySQL** keeps the tables
from my Phase 2 report and **MongoDB** keeps the mission logs that the Jedi write.

---

## 1. Database design

### MySQL part

I used the same six tables as in my Phase 2 report: `Jedi`, `Lightsaber`, `Council`,
`Mission`, `Council_Membership` and `Mission_Assignment`. They are created by
`database/mysql_init.sql`. For this part I only added four columns: `jedi_title`, `is_main`,
`council_task` and `member_type`.

I also check some rules in my code before saving, for example there can be only one Grand
Master and a Youngling cannot be assigned to a mission.

### MongoDB part

- Database: `jedi_order`
- Collection: `mission_logs`

A mission log is a short report that a Jedi writes about a mission. I chose MongoDB for the
logs because a log is mostly free text, it is one complete document that I can list without
joins, and I can add a new field later without changing a table.

Example document:

```json
{
  "_id": ObjectId("..."),
  "mission_id": 2,
  "mission_name": "Rescue on Geonosis",
  "author": "Mace Windu",
  "author_left_order": false,
  "log_type": "Field Report",
  "title": "Arena Battle Summary",
  "content": "We entered the arena with about two hundred Jedi. ...",
  "priority": 5,
  "created_at": ISODate("2026-09-23T14:00:00Z"),
  "updated_at": ISODate("2026-09-23T14:00:00Z")
}
```

| Field | Type | What it is |
|---|---|---|
| `_id` | ObjectId | Made by MongoDB |
| `mission_id` | Int | The id of the mission in the MySQL `Mission` table |
| `mission_name` | String | A copy of the mission name |
| `author` | String | The name of the Jedi who wrote the log |
| `author_left_order` | Boolean | `true` when the author was deleted from the `Jedi` table |
| `log_type` | String | `Field Report`, `Intelligence`, `Incident` or `Debrief` |
| `title` | String | 3 to 100 characters |
| `content` | String | 10 to 1000 characters |
| `priority` | Int | From 1 (low) to 5 (urgent) |
| `created_at` | Date | When the log was created |
| `updated_at` | Date | Changes every time the log is edited |

The collection has two indexes, on `mission_id` and on `created_at`.

The two databases are linked with `mission_id`. When I save a log, my code checks in MySQL
that the mission exists and copies its name into the document. When a Jedi is deleted from
MySQL, their logs stay in MongoDB and only get `author_left_order: true`.

---

## 2. Implementation

| Part | What I used |
|---|---|
| Backend | Node.js with Express |
| Pages | EJS templates |
| Style | Bootstrap 5 and my own `public/css/style.css` |
| MySQL connection | the `mysql2` package |
| MongoDB connection | the official `mongodb` driver |
| Settings | a `.env` file, read with `dotenv` |

`db.js` makes one MySQL connection pool and one MongoDB client, and the route files use them:

- `routes/jedi.js`, `routes/lightsabers.js`, `routes/councils.js` and `routes/missions.js`
  run SQL queries with `pool.query(...)`. I send all values as `?` parameters.
- `routes/logs.js` uses MongoDB with `find`, `insertOne`, `updateOne` and `deleteOne`.
- The dashboard (`app.js`) and the mission pop-up read from both databases.

I check the input two times: in the browser (`public/js/main.js`) and again on the server.
No records are hardcoded in the pages, everything comes from the databases.

---

## 3. Setup instructions

Needed: Node.js 18 or newer, MySQL 8 and MongoDB (local or Atlas).

1. Open a terminal in the `Group_94` folder and install the packages:

   ```
   npm install
   ```

2. Copy `.env.example` to `.env` and write your own MySQL password in it
   (and `MONGO_URI` if you use Atlas):

   ```
   copy .env.example .env
   ```

3. Make sure MySQL and MongoDB are running, then create both databases with the sample data:

   ```
   npm run init-db
   ```

   This creates the 6 MySQL tables with sample rows and 14 sample documents in
   `mission_logs`. It can be run again any time to reset the data.

4. Start the application and open <http://localhost:3000>:

   ```
   npm start
   ```

---

## 4. Testing

I tested the six operations on the **Mission Logs** page (MongoDB) with one test log. The
MongoDB screenshots are the terminal output of `node database/show_logs.js`, a small script
I wrote that reads the collection directly, without the web application.

**1. Insert a new record.** I clicked *Add New Log*, filled the form and clicked *Save*.
The new log is the first row of the list.

![The new log is in the list](screenshots/01_insert.jpg)

MongoDB had 14 documents before. Now it has 15 and the new document is there:

![MongoDB after the insert](screenshots/02_insert_mongodb.png)

**2. Retrieve records.** The page lists the documents of the collection, newest first.
The titles are the same as in MongoDB.

![List of the mission logs](screenshots/03_retrieve.jpg)

![MongoDB: titles of all documents](screenshots/04_retrieve_mongodb.png)

**3. Search and filter.** I searched for the word `factory` and chose the type *Debrief*.
Only the matching log is shown.

![Search together with the type filter](screenshots/05_search_filter.jpg)

**4. Update a record.** I clicked the blue pencil of my test log and changed the title and
the priority (4 to 2).

![The changed log in the list](screenshots/06_update.jpg)

In MongoDB the same document has the new values and `updated_at` has changed:

![MongoDB after the update](screenshots/07_update_mongodb.png)

**5. Delete a record.** I clicked the red bin of my test log and confirmed the question.
The log is gone from the list and from MongoDB (14 documents again).

![The log is gone from the list](screenshots/08_delete.jpg)

![MongoDB after the delete](screenshots/09_delete_mongodb.png)

**6. Submit invalid input.** I clicked *Save* with an empty form. The empty fields are
listed and marked red, and nothing is saved.

![Empty form](screenshots/10_invalid_input.jpg)

**7. MongoDB does not work.** I started the app with a wrong MongoDB address, so it could
not reach MongoDB. The app does not crash. The dashboard still shows the MySQL data and
says that MongoDB is not connected.

![Dashboard without MongoDB](screenshots/11_mongodb_down_dashboard.jpg)

The Mission Logs page shows an error message instead of the list:

![Mission Logs page without MongoDB](screenshots/12_mongodb_down_logs.jpg)

**8. MySQL does not work.** I did the same with a wrong MySQL port. The dashboard says
that MySQL is not connected, and the mission logs from MongoDB are still shown.

![Dashboard without MySQL](screenshots/13_mysql_down_dashboard.jpg)

The Jedi page shows an error message instead of the list:

![Jedi page without MySQL](screenshots/14_mysql_down_jedi.jpg)

---

## 5. Individual contributions

I am the only member of Group 94. I implemented the whole project myself.
Every page below has Create, Read, Update and Delete with search and filter.

| Page | Database | What I did |
|---|---|---|
| Jedi | MySQL | CRUD, search and filters, list sorted by rank, the rules about ranks and masters |
| Lightsabers | MySQL | CRUD, search and filters, one main lightsaber per Jedi |
| Councils | MySQL | CRUD, search and filter, and the Council Members page |
| Missions | MySQL | CRUD, search and filters, the details pop-up, and the Mission Jedi page |
| Mission Logs | MongoDB | The design of the collection, CRUD, search, filters and sorting, the sample data |
