// Runs database/mysql_init.sql: creates the MySQL tables and the sample data.
// Usage: npm run init-db   (or: node database/init_mysql.js)

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

async function main() {
  const sql = fs.readFileSync(path.join(__dirname, 'mysql_init.sql'), 'utf8');

  // No database is chosen here, the script creates it
  const connection = await mysql.createConnection({
    host: process.env.MYSQL_HOST || 'localhost',
    port: process.env.MYSQL_PORT || 3306,
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    multipleStatements: true
  });

  await connection.query(sql);
  await connection.end();
  console.log('MySQL: jedi_order database created and sample data inserted.');
}

main().catch(function (err) {
  console.error('MySQL init failed: ' + err.message);
  console.error('Check the MYSQL_ values in your .env file.');
  process.exit(1);
});
