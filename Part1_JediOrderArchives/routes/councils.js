// Councils page (MySQL) - Create, Read, Update, Delete on the Council table.
// The second half of the file is the Council Members page.

const express = require('express');
const router = express.Router();
const { pool } = require('../db');
const { goBack, mysqlMessage } = require('../helpers');

function validate(body) {
  const errors = [];
  const name = (body.council_name || '').trim();

  if (name === '') {
    errors.push('Council name is required.');
  } else if (name.length < 3 || name.length > 100) {
    errors.push('Council name must be between 3 and 100 characters.');
  }
  const task = (body.council_task || '').trim();
  if (task === '') {
    errors.push('Task is required.');
  } else if (task.length < 5 || task.length > 255) {
    errors.push('Task must be between 5 and 255 characters.');
  }
  return { errors, name, task };
}

// READ - list, search by name, filter by "has active members"
router.get('/', async function (req, res) {
  const q = (req.query.q || '').trim();
  const members = req.query.members || '';

  // A member is "active" when the resignation date is NULL.
  // active_members counts them, active_names joins their names into one text.
  // WHERE 1 = 1 is always true, so every filter can be added with " AND ...".
  let sql = `SELECT c.council_id, c.council_name, c.council_task,
                    COUNT(cm.jedi_id) AS total_members,
                    COUNT(CASE WHEN cm.jedi_id IS NOT NULL AND cm.resignation_date IS NULL THEN 1 END) AS active_members,
                    GROUP_CONCAT(CASE WHEN cm.resignation_date IS NULL
                                      THEN CONCAT(j.jedi_name, IF(cm.member_type = 'Temporary', ' (temporary)', '')) END
                                 ORDER BY j.jedi_name SEPARATOR ', ') AS active_names
             FROM Council c
             LEFT JOIN Council_Membership cm ON c.council_id = cm.council_id
             LEFT JOIN Jedi j ON cm.jedi_id = j.jedi_id
             WHERE 1 = 1`;
  const params = [];
  if (q !== '') {
    // the search looks in the name and in the task
    sql += ' AND (c.council_name LIKE ? OR c.council_task LIKE ?)';
    params.push('%' + q + '%', '%' + q + '%');
  }
  sql += ' GROUP BY c.council_id, c.council_name, c.council_task';
  if (members === 'active') {
    sql += ' HAVING active_members > 0';
  } else if (members === 'empty') {
    sql += ' HAVING active_members = 0';
  }
  sql += ' ORDER BY c.council_id';

  const page = { title: 'Councils', active: 'councils', q, members, councils: [] };
  try {
    const [rows] = await pool.query(sql, params);
    page.councils = rows;
  } catch (err) {
    page.dbError = mysqlMessage(err, 'council');
  }
  res.render('councils', page);
});

// CREATE
router.post('/add', async function (req, res) {
  const v = validate(req.body);
  if (v.errors.length > 0) {
    return goBack(res, '/councils', 'error', v.errors);
  }
  try {
    const [rows] = await pool.query('SELECT COALESCE(MAX(council_id), 0) + 1 AS next_id FROM Council');
    await pool.query(
      'INSERT INTO Council (council_id, council_name, council_task) VALUES (?, ?, ?)',
      [rows[0].next_id, v.name, v.task]
    );
    goBack(res, '/councils', 'success', 'Council "' + v.name + '" added successfully!');
  } catch (err) {
    goBack(res, '/councils', 'error', mysqlMessage(err, 'council'));
  }
});

// UPDATE
router.post('/edit/:id', async function (req, res) {
  const id = parseInt(req.params.id);
  const v = validate(req.body);
  if (isNaN(id)) {
    v.errors.push('Invalid council id.');
  }
  if (v.errors.length > 0) {
    return goBack(res, '/councils', 'error', v.errors);
  }
  try {
    const [result] = await pool.query(
      'UPDATE Council SET council_name = ?, council_task = ? WHERE council_id = ?',
      [v.name, v.task, id]
    );
    if (result.affectedRows === 0) {
      return goBack(res, '/councils', 'error', 'Council not found.');
    }
    goBack(res, '/councils', 'success', 'Council "' + v.name + '" updated successfully!');
  } catch (err) {
    goBack(res, '/councils', 'error', mysqlMessage(err, 'council'));
  }
});

// DELETE
router.post('/delete/:id', async function (req, res) {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    return goBack(res, '/councils', 'error', 'Invalid council id.');
  }
  try {
    const [result] = await pool.query('DELETE FROM Council WHERE council_id = ?', [id]);
    if (result.affectedRows === 0) {
      return goBack(res, '/councils', 'error', 'Council not found.');
    }
    goBack(res, '/councils', 'success', 'Council deleted successfully!');
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return goBack(res, '/councils', 'error',
        'Cannot delete this council because it still has membership records.');
    }
    goBack(res, '/councils', 'error', mysqlMessage(err, 'council'));
  }
});

// =====================================================================
// Council Members page - CRUD on the Council_Membership table.
// One row = one Jedi in one council from appointment_date to resignation_date.
// =====================================================================

// true for a real date written as YYYY-MM-DD (2026-02-31 is not a real date)
function isDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return false;
  }
  const date = new Date(text);
  return !isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

async function findCouncil(id) {
  if (isNaN(id)) {
    return null;
  }
  const [rows] = await pool.query('SELECT council_id, council_name, council_task FROM Council WHERE council_id = ?', [id]);
  return rows.length > 0 ? rows[0] : null;
}

// Council rules: a member must be at least a Knight.
// In the Jedi High Council only a Master can be a full member.
const MEMBER_TYPES = ['Full', 'Temporary'];
const HIGH_COUNCIL = 'Jedi High Council';
const TOO_JUNIOR = ['Youngling', 'Padawan'];
const MASTER_RANKS = ['Master', 'Grand Master'];

// Checks the membership form. own = the row being edited (null when adding).
async function validateMembership(council, body, own) {
  const errors = [];
  const councilId = council.council_id;
  const type = body.member_type || '';
  const jediId = parseInt(body.jedi_id);
  const appointed = (body.appointment_date || '').trim();
  const resigned = (body.resignation_date || '').trim() || null; // empty = still a member

  if (isNaN(jediId)) {
    errors.push('Jedi is required.');
  }
  if (!MEMBER_TYPES.includes(type)) {
    errors.push('Please choose if this is a full or a temporary member.');
  }
  if (appointed === '') {
    errors.push('Appointment date is required.');
  } else if (!isDate(appointed)) {
    errors.push('Appointment date is not a valid date.');
  }
  if (resigned !== null && !isDate(resigned)) {
    errors.push('Resignation date is not a valid date.');
  } else if (resigned !== null && isDate(appointed) && resigned < appointed) {
    errors.push('Resignation date cannot be before the appointment date.');
  }
  if (errors.length > 0) {
    return { errors };
  }

  const [jedi] = await pool.query('SELECT jedi_name, jedi_rank FROM Jedi WHERE jedi_id = ?', [jediId]);
  if (jedi.length === 0) {
    return { errors: ['The selected Jedi does not exist.'] };
  }
  const name = jedi[0].jedi_name;
  const rank = jedi[0].jedi_rank;

  // Rank rule 1: Younglings and Padawans cannot be on any council
  if (TOO_JUNIOR.includes(rank)) {
    errors.push(name + ' is a ' + rank + ' and cannot be a council member. A council member must be at least a Knight.');
  } else if (council.council_name === HIGH_COUNCIL && type === 'Full' && !MASTER_RANKS.includes(rank)) {
    // Rank rule 2: the Jedi High Council only takes Masters as full members
    errors.push(name + ' is a ' + rank + '. Only a Master can be a full member of the ' + HIGH_COUNCIL +
      '. A ' + rank + ' can only be added as a temporary member.');
  }

  // All records this Jedi already has in this council (without the one being edited)
  const [records] = await pool.query(
    `SELECT DATE_FORMAT(appointment_date, '%Y-%m-%d') AS appointed, resignation_date
     FROM Council_Membership WHERE council_id = ? AND jedi_id = ?`,
    [councilId, jediId]
  );
  const others = records.filter(function (r) {
    return !(own && own.jediId === jediId && own.date === r.appointed);
  });

  // A Jedi cannot be an active member of the same council twice
  const alreadyActive = others.some(function (r) { return r.resignation_date === null; });
  if (resigned === null && alreadyActive) {
    errors.push(name + ' is already an active member of this council.');
  }
  // The same Jedi cannot have two records that start on the same day (primary key)
  if (others.some(function (r) { return r.appointed === appointed; })) {
    errors.push(name + ' already has a membership record in this council that starts on ' + appointed + '.');
  }
  return { errors, jediId, name, appointed, resigned, type };
}

// READ - members of one council, search by Jedi name, filter by active / former
router.get('/:id/members', async function (req, res) {
  const id = parseInt(req.params.id);
  const q = (req.query.q || '').trim();
  const status = req.query.status || '';
  const type = req.query.type || '';

  try {
    const council = await findCouncil(id);
    if (!council) {
      return goBack(res, '/councils', 'error', 'Council not found.');
    }
    // DATE_FORMAT gives the dates as text (YYYY-MM-DD)
    let sql = `SELECT cm.jedi_id, j.jedi_name, j.jedi_rank, cm.member_type,
                      DATE_FORMAT(cm.appointment_date, '%Y-%m-%d') AS appointment_date,
                      DATE_FORMAT(cm.resignation_date, '%Y-%m-%d') AS resignation_date
               FROM Council_Membership cm
               JOIN Jedi j ON cm.jedi_id = j.jedi_id
               WHERE cm.council_id = ?`;
    const params = [id];
    if (q !== '') {
      sql += ' AND j.jedi_name LIKE ?';
      params.push('%' + q + '%');
    }
    if (status === 'active') {
      sql += ' AND cm.resignation_date IS NULL';
    } else if (status === 'former') {
      sql += ' AND cm.resignation_date IS NOT NULL';
    }
    if (MEMBER_TYPES.includes(type)) {
      sql += ' AND cm.member_type = ?';
      params.push(type);
    }
    // Active members first, then by the date they joined
    sql += ' ORDER BY (cm.resignation_date IS NOT NULL), cm.appointment_date';

    const [rows] = await pool.query(sql, params);
    const [jedi] = await pool.query('SELECT jedi_id, jedi_name, jedi_rank FROM Jedi ORDER BY jedi_name');
    res.render('council_members', {
      title: 'Members of ' + council.council_name, active: 'councils',
      q, status, type, council, memberList: rows, allJedi: jedi,
      isHighCouncil: council.council_name === HIGH_COUNCIL
    });
  } catch (err) {
    goBack(res, '/councils', 'error', mysqlMessage(err, 'council'));
  }
});

// CREATE - appoint a Jedi to the council
router.post('/:id/members/add', async function (req, res) {
  const id = parseInt(req.params.id);
  const back = '/councils/' + id + '/members';
  try {
    const council = await findCouncil(id);
    if (!council) {
      return goBack(res, '/councils', 'error', 'Council not found.');
    }
    const v = await validateMembership(council, req.body, null);
    if (v.errors.length > 0) {
      return goBack(res, back, 'error', v.errors);
    }
    await pool.query(
      `INSERT INTO Council_Membership (council_id, jedi_id, appointment_date, resignation_date, member_type)
       VALUES (?, ?, ?, ?, ?)`,
      [id, v.jediId, v.appointed, v.resigned, v.type]
    );
    goBack(res, back, 'success', v.name + ' was added to the ' + council.council_name +
      ' as a ' + v.type.toLowerCase() + ' member.');
  } catch (err) {
    goBack(res, back, 'error', mysqlMessage(err, 'membership'));
  }
});

// UPDATE - the old Jedi id and date in the address say which row is edited
router.post('/:id/members/edit/:jediId/:date', async function (req, res) {
  const id = parseInt(req.params.id);
  const oldJediId = parseInt(req.params.jediId);
  const oldDate = req.params.date;
  const back = '/councils/' + id + '/members';
  if (isNaN(id) || isNaN(oldJediId) || !isDate(oldDate)) {
    return goBack(res, '/councils', 'error', 'Invalid membership.');
  }
  try {
    const council = await findCouncil(id);
    if (!council) {
      return goBack(res, '/councils', 'error', 'Council not found.');
    }
    const v = await validateMembership(council, req.body, { jediId: oldJediId, date: oldDate });
    if (v.errors.length > 0) {
      return goBack(res, back, 'error', v.errors);
    }
    const [result] = await pool.query(
      `UPDATE Council_Membership SET jedi_id = ?, appointment_date = ?, resignation_date = ?, member_type = ?
       WHERE council_id = ? AND jedi_id = ? AND appointment_date = ?`,
      [v.jediId, v.appointed, v.resigned, v.type, id, oldJediId, oldDate]
    );
    if (result.affectedRows === 0) {
      return goBack(res, back, 'error', 'Membership not found.');
    }
    goBack(res, back, 'success', 'Membership of ' + v.name + ' updated successfully!');
  } catch (err) {
    goBack(res, back, 'error', mysqlMessage(err, 'membership'));
  }
});

// DELETE - remove one membership record
router.post('/:id/members/delete/:jediId/:date', async function (req, res) {
  const id = parseInt(req.params.id);
  const jediId = parseInt(req.params.jediId);
  const date = req.params.date;
  const back = '/councils/' + id + '/members';
  if (isNaN(id) || isNaN(jediId) || !isDate(date)) {
    return goBack(res, '/councils', 'error', 'Invalid membership.');
  }
  try {
    const [result] = await pool.query(
      'DELETE FROM Council_Membership WHERE council_id = ? AND jedi_id = ? AND appointment_date = ?',
      [id, jediId, date]
    );
    if (result.affectedRows === 0) {
      return goBack(res, back, 'error', 'Membership not found.');
    }
    goBack(res, back, 'success', 'Membership deleted successfully!');
  } catch (err) {
    goBack(res, back, 'error', mysqlMessage(err, 'membership'));
  }
});

module.exports = router;
