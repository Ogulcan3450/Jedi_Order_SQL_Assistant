// Missions page (MySQL) - Create, Read, Update, Delete on the Mission table.
// The table only has an "outcome" column:
//   outcome IS NULL      = the mission is still ongoing
//   outcome has a value  = the mission is completed
// The second half of the file is the Mission Jedi page.

const express = require('express');
const router = express.Router();
const { pool, logs } = require('../db'); // logs = the MongoDB mission_logs collection
const { goBack, mysqlMessage } = require('../helpers');

const THREATS = ['Low', 'Medium', 'High', 'Extreme'];
const STATUSES = ['Ongoing', 'Completed'];
const OUTCOMES = ['Success', 'Partial Success', 'Failure'];

function validate(body) {
  const errors = [];
  const name = (body.mission_name || '').trim();
  const planet = (body.planet || '').trim();
  const threat = body.threat_level || '';
  const status = body.status || '';
  const outcome = body.outcome || '';

  if (name === '') {
    errors.push('Mission name is required.');
  } else if (name.length < 3 || name.length > 100) {
    errors.push('Mission name must be between 3 and 100 characters.');
  }
  if (planet === '') {
    errors.push('Planet is required.');
  } else if (planet.length > 100) {
    errors.push('Planet cannot be longer than 100 characters.');
  }
  if (!THREATS.includes(threat)) {
    errors.push('Please choose a valid threat level.');
  }
  if (!STATUSES.includes(status)) {
    errors.push('Please choose a valid status.');
  }
  if (status === 'Completed') {
    if (outcome === '') {
      errors.push('Outcome is required for a completed mission.');
    } else if (!OUTCOMES.includes(outcome)) {
      errors.push('Please choose a valid outcome.');
    }
  }
  // An ongoing mission has no outcome yet, so NULL is saved
  return { errors, name, planet, threat, outcome: status === 'Completed' ? outcome : null };
}

// READ - list, search by name/planet, filter by threat level and status
router.get('/', async function (req, res) {
  const q = (req.query.q || '').trim();
  const threat = req.query.threat || '';
  const status = req.query.status || '';

  // WHERE 1 = 1 is always true, so every filter can be added with " AND ..."
  let sql = `SELECT m.mission_id, m.mission_name, m.planet, m.threat_level, m.outcome,
                    CASE WHEN m.outcome IS NULL THEN 'Ongoing' ELSE 'Completed' END AS status,
                    COUNT(ma.jedi_id) AS jedi_count
             FROM Mission m
             LEFT JOIN Mission_Assignment ma ON m.mission_id = ma.mission_id
             WHERE 1 = 1`;
  const params = [];
  if (q !== '') {
    sql += ' AND (m.mission_name LIKE ? OR m.planet LIKE ?)';
    params.push('%' + q + '%', '%' + q + '%');
  }
  if (threat !== '') {
    sql += ' AND m.threat_level = ?';
    params.push(threat);
  }
  if (status === 'Ongoing') {
    sql += ' AND m.outcome IS NULL';
  } else if (status === 'Completed') {
    sql += ' AND m.outcome IS NOT NULL';
  }
  sql += ' GROUP BY m.mission_id, m.mission_name, m.planet, m.threat_level, m.outcome ORDER BY m.mission_id';

  const page = {
    title: 'Missions', active: 'missions', q, threat, status,
    threats: THREATS, statuses: STATUSES, outcomes: OUTCOMES, missions: [], logsError: false
  };
  try {
    const [rows] = await pool.query(sql, params);

    // For the pop-up: the Jedi of every mission, most senior rank first
    const [team] = await pool.query(
      `SELECT ma.mission_id, ma.assigned_role, j.jedi_name, j.jedi_rank
       FROM Mission_Assignment ma
       JOIN Jedi j ON ma.jedi_id = j.jedi_id
       ORDER BY FIELD(j.jedi_rank, 'Grand Master', 'Master', 'Knight', 'Padawan', 'Youngling'), j.jedi_name`
    );
    rows.forEach(function (m) {
      m.team = team.filter(function (t) { return t.mission_id === m.mission_id; });
      m.logs = [];
    });
    page.missions = rows;
  } catch (err) {
    page.dbError = mysqlMessage(err, 'mission');
  }

  // For the pop-up: the logs of every mission, from MongoDB.
  // If MongoDB is not running, the page still works without the logs.
  try {
    // projection = read only these fields
    const allLogs = await logs
      .find({}, { projection: { mission_id: 1, title: 1, author: 1, log_type: 1 } })
      .sort({ created_at: -1 })
      .toArray();
    page.missions.forEach(function (m) {
      m.logs = allLogs.filter(function (log) { return log.mission_id === m.mission_id; });
    });
  } catch (err) {
    page.logsError = true;
  }
  res.render('missions', page);
});

// CREATE
router.post('/add', async function (req, res) {
  const v = validate(req.body);
  if (v.errors.length > 0) {
    return goBack(res, '/missions', 'error', v.errors);
  }
  try {
    const [rows] = await pool.query('SELECT COALESCE(MAX(mission_id), 0) + 1 AS next_id FROM Mission');
    await pool.query(
      'INSERT INTO Mission (mission_id, mission_name, planet, threat_level, outcome) VALUES (?, ?, ?, ?, ?)',
      [rows[0].next_id, v.name, v.planet, v.threat, v.outcome]
    );
    goBack(res, '/missions', 'success', 'Mission "' + v.name + '" added successfully!');
  } catch (err) {
    goBack(res, '/missions', 'error', mysqlMessage(err, 'mission'));
  }
});

// UPDATE
router.post('/edit/:id', async function (req, res) {
  const id = parseInt(req.params.id);
  const v = validate(req.body);
  if (isNaN(id)) {
    v.errors.push('Invalid mission id.');
  }
  if (v.errors.length > 0) {
    return goBack(res, '/missions', 'error', v.errors);
  }
  try {
    const [result] = await pool.query(
      'UPDATE Mission SET mission_name = ?, planet = ?, threat_level = ?, outcome = ? WHERE mission_id = ?',
      [v.name, v.planet, v.threat, v.outcome, id]
    );
    if (result.affectedRows === 0) {
      return goBack(res, '/missions', 'error', 'Mission not found.');
    }
    goBack(res, '/missions', 'success', 'Mission "' + v.name + '" updated successfully!');
  } catch (err) {
    goBack(res, '/missions', 'error', mysqlMessage(err, 'mission'));
  }
});

// DELETE
router.post('/delete/:id', async function (req, res) {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    return goBack(res, '/missions', 'error', 'Invalid mission id.');
  }
  try {
    const [result] = await pool.query('DELETE FROM Mission WHERE mission_id = ?', [id]);
    if (result.affectedRows === 0) {
      return goBack(res, '/missions', 'error', 'Mission not found.');
    }
    goBack(res, '/missions', 'success', 'Mission deleted successfully!');
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return goBack(res, '/missions', 'error',
        'Cannot delete this mission because Jedi are still assigned to it.');
    }
    goBack(res, '/missions', 'error', mysqlMessage(err, 'mission'));
  }
});

// =====================================================================
// Mission Jedi page - CRUD on the Mission_Assignment table.
// One row = one Jedi on one mission with a role.
// =====================================================================

const RANKS = ['Youngling', 'Padawan', 'Knight', 'Master', 'Grand Master'];
// Suggestions for the role field
const ROLES = ['Commander', 'Strike Leader', 'Negotiator', 'Scout', 'Support', 'Healer', 'Pilot', 'Guard'];

async function findMission(id) {
  if (isNaN(id)) {
    return null;
  }
  const [rows] = await pool.query(
    `SELECT mission_id, mission_name, planet, threat_level, outcome,
            CASE WHEN outcome IS NULL THEN 'Ongoing' ELSE 'Completed' END AS status
     FROM Mission WHERE mission_id = ?`,
    [id]
  );
  return rows.length > 0 ? rows[0] : null;
}

// Returns an error message when the mission is completed (its Jedi are locked), else null.
function lockedMessage(mission) {
  if (mission.status === 'Completed') {
    return '"' + mission.mission_name + '" is completed, so its Jedi cannot be changed any more.';
  }
  return null;
}

// Checks the assignment form. ownJediId = the Jedi of the row being edited (null when adding).
async function validateAssignment(missionId, body, ownJediId) {
  const errors = [];
  const jediId = parseInt(body.jedi_id);
  const role = (body.assigned_role || '').trim();

  if (isNaN(jediId)) {
    errors.push('Jedi is required.');
  }
  if (role === '') {
    errors.push('Role is required.');
  } else if (role.length < 2 || role.length > 50) {
    errors.push('Role must be between 2 and 50 characters.');
  }
  if (errors.length > 0) {
    return { errors };
  }

  const [jedi] = await pool.query('SELECT jedi_name, jedi_rank FROM Jedi WHERE jedi_id = ?', [jediId]);
  if (jedi.length === 0) {
    return { errors: ['The selected Jedi does not exist.'] };
  }
  const name = jedi[0].jedi_name;

  // Rule 1: a Youngling cannot go on a mission
  if (jedi[0].jedi_rank === 'Youngling') {
    errors.push(name + ' is a Youngling and cannot be assigned to a mission. Younglings do not go on missions.');
  }

  // Rule 2: a Jedi can be on the same mission only once
  if (jediId !== ownJediId) {
    const [rows] = await pool.query(
      'SELECT jedi_id FROM Mission_Assignment WHERE mission_id = ? AND jedi_id = ?',
      [missionId, jediId]
    );
    if (rows.length > 0) {
      errors.push(name + ' is already assigned to this mission.');
    }
  }
  return { errors, jediId, name, role };
}

// READ - Jedi of one mission, search by name or role, filter by rank
router.get('/:id/team', async function (req, res) {
  const id = parseInt(req.params.id);
  const q = (req.query.q || '').trim();
  const rank = req.query.rank || '';

  try {
    const mission = await findMission(id);
    if (!mission) {
      return goBack(res, '/missions', 'error', 'Mission not found.');
    }
    let sql = `SELECT ma.jedi_id, ma.assigned_role, j.jedi_name, j.jedi_rank
               FROM Mission_Assignment ma
               JOIN Jedi j ON ma.jedi_id = j.jedi_id
               WHERE ma.mission_id = ?`;
    const params = [id];
    if (q !== '') {
      sql += ' AND (j.jedi_name LIKE ? OR ma.assigned_role LIKE ?)';
      params.push('%' + q + '%', '%' + q + '%');
    }
    if (rank !== '') {
      sql += ' AND j.jedi_rank = ?';
      params.push(rank);
    }
    sql += " ORDER BY FIELD(j.jedi_rank, 'Grand Master', 'Master', 'Knight', 'Padawan', 'Youngling'), j.jedi_name";

    const [rows] = await pool.query(sql, params);
    const [jedi] = await pool.query('SELECT jedi_id, jedi_name, jedi_rank FROM Jedi ORDER BY jedi_name');
    res.render('mission_team', {
      title: 'Jedi of ' + mission.mission_name, active: 'missions',
      q, rank, ranks: RANKS, roles: ROLES, mission, team: rows, allJedi: jedi
    });
  } catch (err) {
    goBack(res, '/missions', 'error', mysqlMessage(err, 'mission'));
  }
});

// CREATE - assign a Jedi to the mission
router.post('/:id/team/add', async function (req, res) {
  const id = parseInt(req.params.id);
  const back = '/missions/' + id + '/team';
  try {
    const mission = await findMission(id);
    if (!mission) {
      return goBack(res, '/missions', 'error', 'Mission not found.');
    }
    if (lockedMessage(mission)) {
      return goBack(res, back, 'error', lockedMessage(mission));
    }
    const v = await validateAssignment(id, req.body, null);
    if (v.errors.length > 0) {
      return goBack(res, back, 'error', v.errors);
    }
    await pool.query(
      'INSERT INTO Mission_Assignment (mission_id, jedi_id, assigned_role) VALUES (?, ?, ?)',
      [id, v.jediId, v.role]
    );
    goBack(res, back, 'success', v.name + ' was assigned to "' + mission.mission_name + '" as ' + v.role + '.');
  } catch (err) {
    goBack(res, back, 'error', mysqlMessage(err, 'assignment'));
  }
});

// UPDATE - the old Jedi id in the address says which row is edited
router.post('/:id/team/edit/:jediId', async function (req, res) {
  const id = parseInt(req.params.id);
  const oldJediId = parseInt(req.params.jediId);
  const back = '/missions/' + id + '/team';
  if (isNaN(id) || isNaN(oldJediId)) {
    return goBack(res, '/missions', 'error', 'Invalid assignment.');
  }
  try {
    const mission = await findMission(id);
    if (!mission) {
      return goBack(res, '/missions', 'error', 'Mission not found.');
    }
    if (lockedMessage(mission)) {
      return goBack(res, back, 'error', lockedMessage(mission));
    }
    const v = await validateAssignment(id, req.body, oldJediId);
    if (v.errors.length > 0) {
      return goBack(res, back, 'error', v.errors);
    }
    const [result] = await pool.query(
      'UPDATE Mission_Assignment SET jedi_id = ?, assigned_role = ? WHERE mission_id = ? AND jedi_id = ?',
      [v.jediId, v.role, id, oldJediId]
    );
    if (result.affectedRows === 0) {
      return goBack(res, back, 'error', 'Assignment not found.');
    }
    goBack(res, back, 'success', 'Assignment of ' + v.name + ' updated successfully!');
  } catch (err) {
    goBack(res, back, 'error', mysqlMessage(err, 'assignment'));
  }
});

// DELETE - remove a Jedi from the mission
router.post('/:id/team/delete/:jediId', async function (req, res) {
  const id = parseInt(req.params.id);
  const jediId = parseInt(req.params.jediId);
  const back = '/missions/' + id + '/team';
  if (isNaN(id) || isNaN(jediId)) {
    return goBack(res, '/missions', 'error', 'Invalid assignment.');
  }
  try {
    const mission = await findMission(id);
    if (!mission) {
      return goBack(res, '/missions', 'error', 'Mission not found.');
    }
    if (lockedMessage(mission)) {
      return goBack(res, back, 'error', lockedMessage(mission));
    }
    const [result] = await pool.query(
      'DELETE FROM Mission_Assignment WHERE mission_id = ? AND jedi_id = ?',
      [id, jediId]
    );
    if (result.affectedRows === 0) {
      return goBack(res, back, 'error', 'Assignment not found.');
    }
    goBack(res, back, 'success', 'Jedi removed from the mission successfully!');
  } catch (err) {
    goBack(res, back, 'error', mysqlMessage(err, 'assignment'));
  }
});

module.exports = router;
