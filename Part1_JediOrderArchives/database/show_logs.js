// Prints the mission logs straight from MongoDB, without the web application.
// Usage: node database/show_logs.js            -> number of logs and their titles
//        node database/show_logs.js "Supply"   -> the documents with "Supply" in the title

require('dotenv').config();
const { MongoClient } = require('mongodb');

const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const dbName = process.env.MONGO_DB || 'jedi_order';
const search = process.argv[2] || '';

async function main() {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const logs = client.db(dbName).collection('mission_logs');

  const total = await logs.countDocuments();
  console.log(dbName + '.mission_logs has ' + total + ' documents');

  if (search === '') {
    // Only the titles, newest first
    const all = await logs.find().sort({ created_at: -1 }).toArray();
    all.forEach(function (log) {
      console.log(' - ' + log.title + ' (' + log.author + ')');
    });
  } else {
    // "i" = upper and lower case letters are treated the same
    const found = await logs.find({ title: { $regex: search, $options: 'i' } }).toArray();
    console.log(found.length + ' document(s) with "' + search + '" in the title');
    found.forEach(function (log) {
      console.log(log);
    });
  }
  await client.close();
}

main().catch(function (err) {
  console.error('Could not read from MongoDB: ' + err.message);
  process.exit(1);
});
