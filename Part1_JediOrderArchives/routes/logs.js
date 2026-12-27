// Mission Logs page (MongoDB) - Create, Read, Update, Delete on the mission_logs collection.
// The mission and author lists come from MySQL.

const express = require('express');
const router = express.Router();
const { ObjectId } = require('mongodb');
const { pool, logs } = require('../db');
const { goBack, mysqlMessage, escapeRegex, titleCase } = require('../helpers');

const TYPES = ['Field Report', 'Intelligence', 'Incident', 'Debrief'];

// The choices of the "sort" dropdown.
// order is what MongoDB gets in .sort(): 1 = ascending, -1 = descending.
const SORTS = {
  date_desc: { label: 'Date: newest first', order: { created_at: -1 } },
  date_asc: { label: 'Date: oldest first', order: { created_at: 1 } },
  priority_desc: { label: 'Priority: highest first', order: { priority: -1, created_at: -1 } },
  priority_asc: { label: 'Priority: lowest first', order: { priority: 1, created_at: -1 } }
};

// Checks the form values and builds the document fields.
async function validate(body) {
  const errors = [];
  const missionId = parseInt(body.mission_id);
  const author = (body.author || '').trim();
  const type = body.log_type || '';
  // "quiet trip" is saved as "Quiet Trip"
  const title = titleCase((body.title || '').trim());
  const content = (body.content || '').trim();
  const priority = Number(body.priority);

  let missionName = '';
  if (isNaN(missionId)) {
    errors.push('Mission is required.');
  } else {
    // The mission must exist in MySQL. We also copy its name into the document.
    const [rows] = await pool.query('SELECT mission_name FROM Mission WHERE mission_id = ?', [missionId]);
    if (rows.length === 0) {
      errors.push('The selected mission does not exist.');
    } else {
      missionName = rows[0].mission_name;
    }
  }
  // true when the author is not in the Jedi table any more
  let authorLeftOrder = false;
  if (author === '') {
    errors.push('Author is required.');
  } else if (author.length > 100) {
    errors.push('Author cannot be longer than 100 characters.');
  } else {
    const [rows] = await pool.query('SELECT jedi_id FROM Jedi WHERE jedi_name = ?', [author]);
    authorLeftOrder = rows.length === 0;
  }
  if (!TYPES.includes(type)) {
    errors.push('Please choose a valid log type.');
  }
  if (title === '') {
    errors.push('Title is required.');
  } else if (title.length < 3 || title.length > 100) {
    errors.push('Title must be between 3 and 100 characters.');
  }
  if (content === '') {
    errors.push('Log text is required.');
  } else if (content.length < 10 || content.length > 1000) {
    errors.push('Log text must be between 10 and 1000 characters.');
  }
  if (!Number.isInteger(priority) || priority < 1 || priority > 5) {
    errors.push('Priority must be a whole number between 1 and 5.');
  }

  const fields = {
    mission_id: missionId,
    mission_name: missionName,
    author: author,
    author_left_order: authorLeftOrder,
    log_type: type,
    title: title,
    content: content,
    priority: priority
  };
  return { errors, fields };
}

// READ - list, search in text fields, filter by type and mission, sort by date or priority
router.get('/', async function (req, res) {
  const q = (req.query.q || '').trim();
  const type = req.query.type || '';
  const mission = req.query.mission || '';
  // Unknown or missing value = newest first
  const sort = SORTS[req.query.sort] ? req.query.sort : 'date_desc';

  // The filter says which documents MongoDB gives back. {} = all documents.
  const filter = {};
  if (q !== '') {
    // Matches every text that contains the search word. "i" = ignore upper/lower case.
    const regex = new RegExp(escapeRegex(q), 'i');
    // $or = in the title OR in the text OR in the author
    filter.$or = [{ title: regex }, { content: regex }, { author: regex }];
  }
  if (type !== '') {
    filter.log_type = type;
  }
  if (mission !== '' && !isNaN(parseInt(mission))) {
    filter.mission_id = parseInt(mission);
  }

  const page = {
    title: 'Mission Logs', active: 'logs', q, type, mission, sort, types: TYPES, sorts: SORTS,
    logList: [], missions: [], allJedi: [], formerAuthors: []
  };

  // Dropdown data from MySQL
  try {
    const [missions] = await pool.query('SELECT mission_id, mission_name FROM Mission ORDER BY mission_name');
    const [jedi] = await pool.query('SELECT jedi_name FROM Jedi ORDER BY jedi_name');
    page.missions = missions;
    page.allJedi = jedi;
  } catch (err) {
    page.dbError = mysqlMessage(err, 'record');
  }

  // Logs from MongoDB
  try {
    page.logList = await logs.find(filter).sort(SORTS[sort].order).toArray();
    // Deleted Jedi who still have logs (for the Author dropdown)
    page.formerAuthors = await logs.distinct('author', { author_left_order: true });
  } catch (err) {
    const message = 'Could not connect to MongoDB. Is the MongoDB server running?';
    page.dbError = page.dbError ? page.dbError + ' ' + message : message;
  }

  res.render('logs', page);
});

// CREATE
router.post('/add', async function (req, res) {
  try {
    const v = await validate(req.body);
    if (v.errors.length > 0) {
      return goBack(res, '/logs', 'error', v.errors);
    }
    const doc = v.fields;
    doc.created_at = new Date();
    doc.updated_at = new Date();
    await logs.insertOne(doc);
    goBack(res, '/logs', 'success', 'Log "' + doc.title + '" added successfully!');
  } catch (err) {
    goBack(res, '/logs', 'error', 'Could not save the log: ' + err.message);
  }
});

// UPDATE
router.post('/edit/:id', async function (req, res) {
  if (!ObjectId.isValid(req.params.id)) {
    return goBack(res, '/logs', 'error', 'Invalid log id.');
  }
  try {
    const v = await validate(req.body);
    if (v.errors.length > 0) {
      return goBack(res, '/logs', 'error', v.errors);
    }
    const changes = v.fields;
    changes.updated_at = new Date(); // created_at stays the same
    const result = await logs.updateOne({ _id: new ObjectId(req.params.id) }, { $set: changes });
    if (result.matchedCount === 0) {
      return goBack(res, '/logs', 'error', 'Log not found.');
    }
    goBack(res, '/logs', 'success', 'Log "' + changes.title + '" updated successfully!');
  } catch (err) {
    goBack(res, '/logs', 'error', 'Could not update the log: ' + err.message);
  }
});

// DELETE
router.post('/delete/:id', async function (req, res) {
  if (!ObjectId.isValid(req.params.id)) {
    return goBack(res, '/logs', 'error', 'Invalid log id.');
  }
  try {
    const result = await logs.deleteOne({ _id: new ObjectId(req.params.id) });
    if (result.deletedCount === 0) {
      return goBack(res, '/logs', 'error', 'Log not found.');
    }
    goBack(res, '/logs', 'success', 'Log deleted successfully!');
  } catch (err) {
    goBack(res, '/logs', 'error', 'Could not delete the log: ' + err.message);
  }
});

module.exports = router;
