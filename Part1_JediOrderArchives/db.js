// Database connections.
// MySQL keeps the tables, MongoDB keeps the mission logs.
//
// Used in every route file:
//   await          wait until the database answers (only inside an "async" function)
//   const [rows]   take only the rows from the answer of pool.query
//   ?              a value that MySQL fills in from the list after the SQL
//   try / catch    on a database error, show a red message instead of crashing

require('dotenv').config(); // read the .env file
const mysql = require('mysql2/promise');
const { MongoClient } = require('mongodb');

// MySQL
const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || 'localhost',
  port: process.env.MYSQL_PORT || 3306,
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'jedi_order',
  connectionLimit: 5
});

// MongoDB (it connects by itself on the first query)
const mongoClient = new MongoClient(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017', {
  serverSelectionTimeoutMS: 3000
});
const mongoDb = mongoClient.db(process.env.MONGO_DB || 'jedi_order');
const logs = mongoDb.collection('mission_logs');

module.exports = { pool, mongoDb, logs };
