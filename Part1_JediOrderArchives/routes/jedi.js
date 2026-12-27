// Jedi page (MySQL) - Create, Read, Update, Delete on the Jedi table.

const express = require('express');
const router = express.Router();
const { pool, logs } = require('../db'); // logs = the MongoDB mission_logs collection
const { goBack, mysqlMessage } = require('../helpers');

const RANKS = ['Youngling', 'Padawan', 'Knight', 'Master', 'Grand Master'];

// Special titles. Only Anakin Skywalker can be "The Chosen One".
const CHOSEN_ONE = 'The Chosen One';
const TITLES = [CHOSEN_ONE];
const CHOSEN_NAME = 'Anakin Skywalker';

// Checks the form. Returns the error messages (empty list = ok).
function validate(body, ownId) {
  const errors = [];
  const name = (body.jedi_name || '').trim();
  const rank = body.jedi_rank || '';
  const masterId = body.master_id ? parseInt(body.master_id) : null;
  const title = body.jedi_title || null; // empty = no special title

  if (title !== null && !TITLES.includes(title)) {
    errors.push('Please choose a valid special title.');
  }
  // Only Anakin Skywalker can have this title
  if (title === CHOSEN_ONE && name !== '' && name.toLowerCase() !== CHOSEN_NAME.toLowerCase()) {
    errors.push('Only ' + CHOSEN_NAME + ' is the Chosen One. ' + name + ' cannot have this title.');
  }

  if (name === '') {
    errors.push('Name is required.');
  } else if (name.length < 2 || name.length > 100) {
    errors.push('Name must be between 2 and 100 characters.');
  }
  if (!RANKS.includes(rank)) {
    errors.push('Please choose a valid rank.');
  }
  if (body.master_id && isNaN(masterId)) {
    errors.push('Master is not valid.');
  }
  if (masterId !== null && masterId === ownId) {
    errors.push('A Jedi cannot be their own master.');
  }
  return { errors, name, rank, masterId, title };
}

// Returns the name of the Grand Master, or null if there is none.
// ownId = the Jedi being edited (not counted).
async function findOtherGrandMaster(ownId) {
  const [rows] = await pool.query(
    "SELECT jedi_name FROM Jedi WHERE jedi_rank = 'Grand Master' AND jedi_id <> ?",
    [ownId || 0]
  );
  return rows.length > 0 ? rows[0].jedi_name : null;
}

// Rank of the master -> the ranks that master can train.
// Nobody can train a Grand Master.
const CAN_TRAIN = {
  'Youngling': [],
  'Padawan': [],
  'Knight': ['Youngling', 'Padawan'],
  'Master': ['Youngling', 'Padawan', 'Knight', 'Master'],
  'Grand Master': ['Youngling', 'Padawan', 'Knight', 'Master']
};

// Checks the rules that need the database. Returns the error messages.
// ownId = the Jedi being edited (null when adding).
async function checkRules(v, ownId) {
  const errors = [];

  // Rule 1: only one Grand Master
  if (v.rank === 'Grand Master') {
    const current = await findOtherGrandMaster(ownId);
    if (current) {
      errors.push('There can only be one Grand Master. ' + current + ' already holds this rank.');
    }
  }

  // The title "The Chosen One" can be used only once
  if (v.title === CHOSEN_ONE) {
    const [holders] = await pool.query(
      'SELECT jedi_name FROM Jedi WHERE jedi_title = ? AND jedi_id <> ?',
      [CHOSEN_ONE, ownId || 0]
    );
    if (holders.length > 0) {
      errors.push('There is only one Chosen One, and ' + holders[0].jedi_name + ' already holds this title.');
    }
  }

  // Rule 2: the chosen master must be allowed to train a Jedi of this rank
  if (v.masterId !== null) {
    if (v.rank === 'Grand Master') {
      errors.push('A Grand Master cannot have a master.');
    } else {
      const [rows] = await pool.query('SELECT jedi_name, jedi_rank FROM Jedi WHERE jedi_id = ?', [v.masterId]);
      if (rows.length === 0) {
        errors.push('The selected master does not exist.');
      } else {
        const master = rows[0];
        const allowed = CAN_TRAIN[master.jedi_rank] || [];
        if (allowed.length === 0) {
          // the master is a Youngling or a Padawan
          errors.push(master.jedi_name + ' is a ' + master.jedi_rank +
            ' and cannot be the master of another Jedi. A master must be at least a Knight.');
        } else if (!allowed.includes(v.rank)) {
          // the master is a Knight and this Jedi is a Knight or a Master
          errors.push(master.jedi_name + ' is a ' + master.jedi_rank + ' and cannot be the master of a ' + v.rank +
            '. A Knight can only be the master of a Padawan or a Youngling.');
        }
      }
    }
  }

  // Rule 3: a Jedi has only one master. To change it, the old master
  // has to be removed first ("No master").
  if (ownId && v.masterId !== null) {
    const [rows] = await pool.query(
      'SELECT m.jedi_id, m.jedi_name FROM Jedi j JOIN Jedi m ON j.master_id = m.jedi_id WHERE j.jedi_id = ?',
      [ownId]
    );
    if (rows.length > 0 && rows[0].jedi_id !== v.masterId) {
      errors.push(v.name + ' already has a master (' + rows[0].jedi_name + '). A Jedi can only have one master. ' +
        'Set the current master to "No master" first, then choose the new one.');
    }
  }

  // The new rank must still be allowed to train the apprentices of this Jedi
  if (ownId) {
    const [apprentices] = await pool.query('SELECT jedi_name, jedi_rank FROM Jedi WHERE master_id = ?', [ownId]);
    const notAllowed = apprentices.filter(function (a) {
      return !CAN_TRAIN[v.rank].includes(a.jedi_rank);
    });
    if (notAllowed.length > 0) {
      const names = notAllowed.map(function (a) { return a.jedi_name + ' (' + a.jedi_rank + ')'; }).join(', ');
      errors.push(v.name + ' is the master of ' + names + ', so the rank cannot be changed to ' + v.rank + '.');
    }
  }

  // A Jedi who is on a mission cannot become a Youngling
  if (ownId && v.rank === 'Youngling') {
    const [missions] = await pool.query(
      `SELECT m.mission_name FROM Mission_Assignment ma
       JOIN Mission m ON ma.mission_id = m.mission_id WHERE ma.jedi_id = ?`,
      [ownId]
    );
    if (missions.length > 0) {
      const names = missions.map(function (m) { return m.mission_name; }).join(', ');
      errors.push(v.name + ' is assigned to ' + names + ', so the rank cannot be changed to Youngling. Younglings do not go on missions.');
    }
  }

  // The council rules must still be true after a rank change
  if (ownId) {
    const [seats] = await pool.query(
      `SELECT c.council_name, cm.member_type
       FROM Council_Membership cm JOIN Council c ON cm.council_id = c.council_id
       WHERE cm.jedi_id = ? AND cm.resignation_date IS NULL`,
      [ownId]
    );
    const isJunior = v.rank === 'Youngling' || v.rank === 'Padawan';
    const isMaster = v.rank === 'Master' || v.rank === 'Grand Master';
    seats.forEach(function (s) {
      if (isJunior) {
        errors.push(v.name + ' is an active member of the ' + s.council_name + ', so the rank cannot be changed to ' +
          v.rank + '. A council member must be at least a Knight.');
      } else if (s.council_name === 'Jedi High Council' && s.member_type === 'Full' && !isMaster) {
        errors.push(v.name + ' is a full member of the Jedi High Council, so the rank cannot be changed to ' +
          v.rank + '. Only a Master can be a full member.');
      }
    });
  }

  return errors;
}

// READ - list, search by name, filter by rank
router.get('/', async function (req, res) {
  const q = (req.query.q || '').trim();
  const rank = req.query.rank || '';
  const master = req.query.master || ''; // "yes" = has a master, "no" = has no master
  const training = req.query.training || ''; // "yes" = is training someone, "no" = is not

  // WHERE 1 = 1 is always true, so every filter can be added with " AND ..."
  let sql = `SELECT j.jedi_id, j.jedi_name, j.jedi_rank, j.master_id, j.jedi_title,
                    m.jedi_name AS master_name, m.jedi_rank AS master_rank
             FROM Jedi j
             LEFT JOIN Jedi m ON j.master_id = m.jedi_id
             WHERE 1 = 1`;
  const params = [];
  if (q !== '') {
    sql += ' AND j.jedi_name LIKE ?';
    params.push('%' + q + '%');
  }
  if (rank !== '') {
    sql += ' AND j.jedi_rank = ?';
    params.push(rank);
  }
  // A Jedi has a master when master_id is filled in
  if (master === 'yes') {
    sql += ' AND j.master_id IS NOT NULL';
  } else if (master === 'no') {
    sql += ' AND j.master_id IS NULL';
  }
  // A Jedi is training someone when another Jedi has them as master_id
  if (training === 'yes') {
    sql += ' AND EXISTS (SELECT 1 FROM Jedi a WHERE a.master_id = j.jedi_id)';
  } else if (training === 'no') {
    sql += ' AND NOT EXISTS (SELECT 1 FROM Jedi a WHERE a.master_id = j.jedi_id)';
  }
  // FIELD() gives the position of the rank in this list, so the most senior rank comes first
  sql += " ORDER BY FIELD(j.jedi_rank, 'Grand Master', 'Master', 'Knight', 'Padawan', 'Youngling'), j.jedi_name";

  const page = { title: 'Jedi', active: 'jedi', q, rank, master, training, ranks: RANKS, titles: TITLES, jedi: [], allJedi: [] };
  try {
    const [rows] = await pool.query(sql, params);

    // Every Jedi gets the list of the Jedi they are training
    const [apprentices] = await pool.query(
      'SELECT master_id, jedi_name, jedi_rank FROM Jedi WHERE master_id IS NOT NULL ORDER BY jedi_name'
    );
    rows.forEach(function (j) {
      j.apprentices = apprentices.filter(function (a) { return a.master_id === j.jedi_id; });
      // false for Younglings and Padawans (they cannot train anyone)
      j.can_train = (CAN_TRAIN[j.jedi_rank] || []).length > 0;
    });

    const [all] = await pool.query('SELECT jedi_id, jedi_name, jedi_rank FROM Jedi ORDER BY jedi_name');
    page.jedi = rows;
    page.allJedi = all; // for the "Current Master" dropdown
  } catch (err) {
    page.dbError = mysqlMessage(err, 'Jedi');
  }
  res.render('jedi', page);
});

// CREATE
router.post('/add', async function (req, res) {
  const v = validate(req.body, null);
  if (v.errors.length > 0) {
    return goBack(res, '/jedi', 'error', v.errors);
  }
  try {
    const ruleErrors = await checkRules(v, null);
    if (ruleErrors.length > 0) {
      return goBack(res, '/jedi', 'error', ruleErrors);
    }
    // The schema has no AUTO_INCREMENT, so the next id is MAX + 1
    const [rows] = await pool.query('SELECT COALESCE(MAX(jedi_id), 0) + 1 AS next_id FROM Jedi');
    await pool.query(
      'INSERT INTO Jedi (jedi_id, jedi_name, jedi_rank, master_id, jedi_title) VALUES (?, ?, ?, ?, ?)',
      [rows[0].next_id, v.name, v.rank, v.masterId, v.title]
    );
    goBack(res, '/jedi', 'success', 'Jedi "' + v.name + '" added successfully!');
  } catch (err) {
    goBack(res, '/jedi', 'error', mysqlMessage(err, 'Jedi'));
  }
});

// UPDATE
router.post('/edit/:id', async function (req, res) {
  const id = parseInt(req.params.id);
  const v = validate(req.body, id);
  if (isNaN(id)) {
    v.errors.push('Invalid Jedi id.');
  }
  if (v.errors.length > 0) {
    return goBack(res, '/jedi', 'error', v.errors);
  }
  try {
    const ruleErrors = await checkRules(v, id);
    if (ruleErrors.length > 0) {
      return goBack(res, '/jedi', 'error', ruleErrors);
    }
    const [result] = await pool.query(
      'UPDATE Jedi SET jedi_name = ?, jedi_rank = ?, master_id = ?, jedi_title = ? WHERE jedi_id = ?',
      [v.name, v.rank, v.masterId, v.title, id]
    );
    if (result.affectedRows === 0) {
      return goBack(res, '/jedi', 'error', 'Jedi not found.');
    }
    goBack(res, '/jedi', 'success', 'Jedi "' + v.name + '" updated successfully!');
  } catch (err) {
    goBack(res, '/jedi', 'error', mysqlMessage(err, 'Jedi'));
  }
});

// DELETE
// The MySQL steps run in a transaction on one connection (conn):
// commit() saves all steps, rollback() undoes all steps.
// So a Jedi is deleted completely or not at all.
router.post('/delete/:id', async function (req, res) {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    return goBack(res, '/jedi', 'error', 'Invalid Jedi id.');
  }

  let conn;
  try {
    conn = await pool.getConnection();

    // Step 1: find the Jedi
    const [found] = await conn.query('SELECT jedi_name FROM Jedi WHERE jedi_id = ?', [id]);
    if (found.length === 0) {
      return goBack(res, '/jedi', 'error', 'Jedi not found.');
    }
    const name = found[0].jedi_name;

    await conn.beginTransaction();

    // Step 2: delete the rows that point to this Jedi
    const [sabers] = await conn.query('DELETE FROM Lightsaber WHERE jedi_id = ?', [id]);
    const [memberships] = await conn.query('DELETE FROM Council_Membership WHERE jedi_id = ?', [id]);
    const [assignments] = await conn.query('DELETE FROM Mission_Assignment WHERE jedi_id = ?', [id]);

    // Step 3: their apprentices have no master now
    const [apprentices] = await conn.query('UPDATE Jedi SET master_id = NULL WHERE master_id = ?', [id]);

    // Step 4: delete the Jedi
    await conn.query('DELETE FROM Jedi WHERE jedi_id = ?', [id]);

    // Step 5 (MongoDB): keep their logs, but mark the author as gone.
    // Skipped if another Jedi has the same name.
    let keptLogs = 0;
    const [sameName] = await conn.query('SELECT COUNT(*) AS total FROM Jedi WHERE jedi_name = ?', [name]);
    if (sameName[0].total === 0) {
      try {
        const marked = await logs.updateMany({ author: name }, { $set: { author_left_order: true } });
        keptLogs = marked.matchedCount;
      } catch (mongoError) {
        // MongoDB did not answer: undo steps 2 to 4 and stop
        await conn.rollback();
        return goBack(res, '/jedi', 'error',
          'Could not reach MongoDB to mark the mission logs of ' + name + ', so nothing was deleted. Is the MongoDB server running?');
      }
    }

    // Step 6: save all steps
    await conn.commit();

    const message = deletedMessage(name, sabers.affectedRows, memberships.affectedRows,
      assignments.affectedRows, apprentices.affectedRows, keptLogs);
    goBack(res, '/jedi', 'success', message);
  } catch (err) {
    // A MySQL step failed: undo all steps
    if (conn) {
      await conn.rollback().catch(function () {}); // an error of the rollback itself is ignored
    }
    goBack(res, '/jedi', 'error', mysqlMessage(err, 'Jedi'));
  } finally {
    // Always give the connection back to the pool
    if (conn) {
      conn.release();
    }
  }
});

// The green message after a Jedi was deleted
function deletedMessage(name, sabers, memberships, assignments, apprentices, keptLogs) {
  let message = 'Jedi "' + name + '" deleted. Also deleted: ' + count(sabers, 'lightsaber') + ', ' +
    count(memberships, 'council membership') + ' and ' + count(assignments, 'mission assignment') + '.';
  if (apprentices === 1) {
    message += ' 1 apprentice has no master now.';
  } else if (apprentices > 1) {
    message += ' ' + apprentices + ' apprentices have no master now.';
  }
  if (keptLogs > 0) {
    message += ' ' + count(keptLogs, 'mission log') + ' kept and marked "No longer in the Order".';
  }
  return message;
}

// count(2, 'lightsaber') gives "2 lightsabers"
function count(number, word) {
  if (number === 1) {
    return '1 ' + word;
  }
  return number + ' ' + word + 's';
}

module.exports = router;
