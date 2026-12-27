// CS 306 Project Part 1 - Jedi Order Archives (Group 94)
// Main file: starts Express and has the dashboard.

require('dotenv').config();
const express = require('express');
const path = require('path');
const { pool, logs } = require('./db');
const { mysqlMessage } = require('./helpers');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true })); // read form data
app.use(express.static(path.join(__dirname, 'public')));
// Bootstrap is served from node_modules, so the app also works offline
app.use('/vendor/bootstrap', express.static(path.join(__dirname, 'node_modules/bootstrap/dist')));
app.use('/vendor/icons', express.static(path.join(__dirname, 'node_modules/bootstrap-icons/font')));

// Reads the message from the URL (?success=... or ?error=...) for every page
app.use(function (req, res, next) {
  res.locals.success = req.query.success ? String(req.query.success) : '';
  res.locals.errors = req.query.error ? String(req.query.error).split('|') : [];
  res.locals.dbError = '';
  res.locals.active = '';
  next();
});

// ---------- Dashboard ----------
// Most senior rank first
const RANKS = ['Grand Master', 'Master', 'Knight', 'Padawan', 'Youngling'];

app.get('/', async function (req, res) {
  const data = {
    title: 'Dashboard',
    active: 'dashboard',
    counts: { jedi: '-', lightsabers: '-', councils: '-', missions: '-', logs: '-' },
    // shown in the banner at the top
    grandMaster: '-',
    ongoing: '-',
    inTraining: '-',
    ranks: [],
    mysqlOk: false,
    mysqlError: '',
    mongoOk: false,
    mongoError: '',
    dangerMissions: [],
    recentLogs: []
  };

  // MySQL part
  try {
    const [rows] = await pool.query(
      `SELECT (SELECT COUNT(*) FROM Jedi) AS jedi,
              (SELECT COUNT(*) FROM Lightsaber) AS lightsabers,
              (SELECT COUNT(*) FROM Council) AS councils,
              (SELECT COUNT(*) FROM Mission) AS missions,
              (SELECT COUNT(*) FROM Mission WHERE outcome IS NULL) AS ongoing,
              (SELECT COUNT(*) FROM Jedi WHERE master_id IS NOT NULL) AS in_training,
              (SELECT jedi_name FROM Jedi WHERE jedi_rank = 'Grand Master' LIMIT 1) AS grand_master`
    );
    data.counts.jedi = rows[0].jedi;
    data.counts.lightsabers = rows[0].lightsabers;
    data.counts.councils = rows[0].councils;
    data.counts.missions = rows[0].missions;
    data.ongoing = rows[0].ongoing;
    data.inTraining = rows[0].in_training;
    data.grandMaster = rows[0].grand_master || 'None';

    // Number of Jedi per rank. A rank without Jedi gets 0.
    const [rankRows] = await pool.query('SELECT jedi_rank, COUNT(*) AS total FROM Jedi GROUP BY jedi_rank');
    for (const rank of RANKS) {
      let total = 0;
      for (const row of rankRows) {
        if (row.jedi_rank === rank) {
          total = row.total;
        }
      }
      data.ranks.push({ name: rank, total: total });
    }

    const [missions] = await pool.query(
      // outcome is NULL while a mission is still ongoing
      `SELECT mission_id, mission_name, planet, threat_level, outcome
       FROM Mission
       WHERE threat_level IN ('High', 'Extreme')
       ORDER BY mission_id DESC
       LIMIT 5`
    );
    data.dangerMissions = missions;
    data.mysqlOk = true;
  } catch (err) {
    data.mysqlError = mysqlMessage(err, 'record');
  }

  // MongoDB part
  try {
    data.counts.logs = await logs.countDocuments();
    data.recentLogs = await logs.find().sort({ created_at: -1 }).limit(5).toArray();
    data.mongoOk = true;
  } catch (err) {
    data.mongoError = 'Could not connect to MongoDB. Is the MongoDB server running?';
  }

  res.render('dashboard', data);
});

// ---------- Pages ----------
app.use('/jedi', require('./routes/jedi'));
app.use('/lightsabers', require('./routes/lightsabers'));
app.use('/councils', require('./routes/councils'));
app.use('/missions', require('./routes/missions'));
app.use('/logs', require('./routes/logs'));

// 404 page
app.use(function (req, res) {
  res.status(404).render('error', {
    title: 'Page Not Found',
    message: 'This page does not exist in the archives.'
  });
});

// Errors that were not handled in a route
app.use(function (err, req, res, next) {
  console.error(err);
  res.status(500).render('error', {
    title: 'Something Went Wrong',
    message: err.message
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, function () {
  console.log('Jedi Order Archives running at http://localhost:' + PORT);
});
