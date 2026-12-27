// Creates the MongoDB collection "mission_logs" and inserts sample documents.
// Usage: npm run init-db   (or: node database/init_mongo.js)

require('dotenv').config();
const { MongoClient } = require('mongodb');

const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const dbName = process.env.MONGO_DB || 'jedi_order';

// mission_id and mission_name match the rows in the MySQL Mission table
const sampleLogs = [
  {
    mission_id: 1,
    mission_name: 'Blockade of Naboo',
    author: 'Qui-Gon Jinn',
    log_type: 'Field Report',
    title: 'Negotiations Failed Before They Started',
    content: 'The Trade Federation tried to kill us in the meeting room. We escaped to the surface and are heading for the capital.',
    priority: 4,
    created_at: new Date('2026-09-02T08:30:00Z'),
    updated_at: new Date('2026-09-02T08:30:00Z')
  },
  {
    mission_id: 1,
    mission_name: 'Blockade of Naboo',
    author: 'Obi-Wan Kenobi',
    log_type: 'Debrief',
    title: 'Final Debrief for the Council',
    content: 'The blockade is broken and the Queen is back on the throne. Master Qui-Gon was lost during the duel in the palace.',
    priority: 5,
    created_at: new Date('2026-09-10T17:45:00Z'),
    updated_at: new Date('2026-09-10T17:45:00Z')
  },
  {
    mission_id: 2,
    mission_name: 'Rescue on Geonosis',
    author: 'Obi-Wan Kenobi',
    log_type: 'Intelligence',
    title: 'Droid Factories Found',
    content: 'I followed the bounty hunter to Geonosis. The Separatists are building a droid army here. Sending this before I get caught.',
    priority: 5,
    created_at: new Date('2026-09-21T06:10:00Z'),
    updated_at: new Date('2026-09-21T06:10:00Z')
  },
  {
    mission_id: 2,
    mission_name: 'Rescue on Geonosis',
    author: 'Mace Windu',
    log_type: 'Field Report',
    title: 'Arena Battle Summary',
    content: 'We entered the arena with about two hundred Jedi. Losses were heavy until Master Yoda arrived with the clone army.',
    priority: 5,
    created_at: new Date('2026-09-23T14:00:00Z'),
    updated_at: new Date('2026-09-23T14:00:00Z')
  },
  {
    mission_id: 3,
    mission_name: 'Battle of Christophsis',
    author: 'Anakin Skywalker',
    log_type: 'Field Report',
    title: 'Shield Generator Destroyed',
    content: 'My new Padawan and I got behind the enemy lines and took out the shield generator. The cannons can fire again.',
    priority: 3,
    created_at: new Date('2026-10-01T11:20:00Z'),
    updated_at: new Date('2026-10-01T11:20:00Z')
  },
  {
    mission_id: 4,
    mission_name: 'Rescue of the Hutt Heir',
    author: 'Ahsoka Tano',
    log_type: 'Incident',
    title: 'The Huttlet Is Sick',
    content: 'The little Hutt has a fever and we are stuck in the monastery. We need a ship and medicine as soon as possible.',
    priority: 4,
    created_at: new Date('2026-10-04T19:05:00Z'),
    updated_at: new Date('2026-10-04T19:05:00Z')
  },
  {
    mission_id: 5,
    mission_name: 'Defense of Kamino',
    author: 'Shaak Ti',
    log_type: 'Field Report',
    title: 'Cloning Facility Is Secure',
    content: 'The attack on Tipoca City was pushed back. The clone cadets helped defend the barracks. Damage to the facility is small.',
    priority: 3,
    created_at: new Date('2026-10-12T09:40:00Z'),
    updated_at: new Date('2026-10-12T09:40:00Z')
  },
  {
    mission_id: 6,
    mission_name: 'Second Battle of Geonosis',
    author: 'Luminara Unduli',
    log_type: 'Intelligence',
    title: 'Tunnels Under the Factory',
    content: 'There is a tunnel system under the main factory. Barriss memorised the map and will guide the infiltration team.',
    priority: 4,
    created_at: new Date('2026-10-20T05:55:00Z'),
    updated_at: new Date('2026-10-20T05:55:00Z')
  },
  {
    mission_id: 6,
    mission_name: 'Second Battle of Geonosis',
    author: 'Barriss Offee',
    log_type: 'Debrief',
    title: 'Factory Destroyed',
    content: 'Ahsoka and I planted the charges and the factory is gone. We were trapped under the rubble for a few hours before rescue.',
    priority: 3,
    created_at: new Date('2026-10-22T21:15:00Z'),
    updated_at: new Date('2026-10-22T21:15:00Z')
  },
  {
    mission_id: 7,
    mission_name: 'Siege of Mandalore',
    author: 'Ahsoka Tano',
    log_type: 'Field Report',
    title: 'Landing in Sundari',
    content: 'We landed in the capital with the clone battalion. Resistance is strong in the lower levels of the city.',
    priority: 4,
    created_at: new Date('2026-11-03T13:30:00Z'),
    updated_at: new Date('2026-11-03T13:30:00Z')
  },
  {
    mission_id: 8,
    mission_name: 'Battle of Felucia',
    author: 'Plo Koon',
    log_type: 'Incident',
    title: 'Outpost Overrun',
    content: 'The droids broke through our line during the night. I ordered a full retreat to the gunships. We could not hold the outpost.',
    priority: 5,
    created_at: new Date('2026-11-11T02:25:00Z'),
    updated_at: new Date('2026-11-11T02:25:00Z')
  },
  {
    mission_id: 9,
    mission_name: 'Diplomatic Visit to Alderaan',
    author: 'Quinlan Vos',
    log_type: 'Debrief',
    title: 'Quiet Trip',
    content: 'The talks went fine and nobody tried to shoot me this time. The senator agreed to send relief supplies.',
    priority: 1,
    created_at: new Date('2026-11-18T16:00:00Z'),
    updated_at: new Date('2026-11-18T16:00:00Z')
  },
  {
    mission_id: 10,
    mission_name: 'Kyber Crystal Gathering',
    author: 'Yoda',
    log_type: 'Field Report',
    title: 'Younglings Entered the Cave',
    content: 'Into the crystal cave, six younglings have gone. Before the ice door freezes, return they must.',
    priority: 2,
    created_at: new Date('2026-11-25T10:10:00Z'),
    updated_at: new Date('2026-11-25T10:10:00Z')
  },
  {
    mission_id: 11,
    mission_name: 'Archive Recovery',
    author: 'Jocasta Nu',
    log_type: 'Intelligence',
    title: 'Missing Holocron Records',
    content: 'Three holocrons are missing from the restricted vault. The access log shows an entry at night that nobody can explain.',
    priority: 3,
    created_at: new Date('2026-12-01T07:50:00Z'),
    updated_at: new Date('2026-12-01T07:50:00Z')
  }
];

async function main() {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const db = client.db(dbName);
  const logs = db.collection('mission_logs');

  // Start clean so the script can be run again
  await logs.deleteMany({});
  // Nobody has left the Order in the sample data
  sampleLogs.forEach(function (log) {
    log.author_left_order = false;
  });
  const result = await logs.insertMany(sampleLogs);

  // Indexes for the two things we filter/sort by
  await logs.createIndex({ mission_id: 1 });
  await logs.createIndex({ created_at: -1 });

  console.log('MongoDB: inserted ' + result.insertedCount + ' documents into ' + dbName + '.mission_logs');
  await client.close();
}

main().catch(function (err) {
  console.error('MongoDB init failed: ' + err.message);
  console.error('Check that MongoDB is running and MONGO_URI in your .env file is correct.');
  process.exit(1);
});
