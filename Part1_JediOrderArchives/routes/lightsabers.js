// Lightsabers page (MySQL) - Create, Read, Update, Delete on the Lightsaber table.
// Rules: a Jedi has only one main lightsaber and no two identical lightsabers.

const express = require('express');
const router = express.Router();
const { pool } = require('../db');
const { goBack, mysqlMessage } = require('../helpers');

const COLORS = ['Blue', 'Green', 'Purple', 'Yellow', 'White', 'Orange'];

function validate(body) {
  const errors = [];
  const jediId = parseInt(body.jedi_id);
  const color = body.blade_color || '';
  const crystal = (body.crystal_type || '').trim();
  const emitter = (body.emitter_design || '').trim();

  if (isNaN(jediId)) {
    errors.push('Owner is required.');
  }
  // "1" = main, "0" = secondary
  if (body.is_main !== '1' && body.is_main !== '0') {
    errors.push('Please choose if this is a main or a secondary lightsaber.');
  }
  if (!COLORS.includes(color)) {
    errors.push('Please choose a valid blade color.');
  }
  if (crystal === '') {
    errors.push('Crystal type is required.');
  } else if (crystal.length > 50) {
    errors.push('Crystal type cannot be longer than 50 characters.');
  }
  if (emitter.length > 100) {
    errors.push('Emitter design cannot be longer than 100 characters.');
  }
  // An empty emitter is saved as NULL
  return {
    errors, jediId, color, crystal,
    emitter: emitter === '' ? null : emitter,
    isMain: body.is_main === '1' ? 1 : 0
  };
}

// Checks the two rules. Returns the error messages.
// ownId = the lightsaber being edited (null when adding).
async function checkRules(v, ownId) {
  const errors = [];
  const id = ownId || 0;

  const [owner] = await pool.query('SELECT jedi_name FROM Jedi WHERE jedi_id = ?', [v.jediId]);
  if (owner.length === 0) {
    return ['The selected owner does not exist.'];
  }
  const name = owner[0].jedi_name;

  // Rule 1: only one main lightsaber per Jedi
  if (v.isMain === 1) {
    const [mains] = await pool.query(
      'SELECT lightsaber_id FROM Lightsaber WHERE jedi_id = ? AND is_main = 1 AND lightsaber_id <> ?',
      [v.jediId, id]
    );
    if (mains.length > 0) {
      errors.push(name + ' already has a main lightsaber. A Jedi can only have one main lightsaber.');
    }
  }

  // Rule 2: no identical lightsaber for the same Jedi.
  // <=> compares like = but also works when the emitter is NULL.
  const [same] = await pool.query(
    `SELECT lightsaber_id FROM Lightsaber
     WHERE jedi_id = ? AND blade_color = ? AND crystal_type = ? AND emitter_design <=> ?
       AND lightsaber_id <> ?`,
    [v.jediId, v.color, v.crystal, v.emitter, id]
  );
  if (same.length > 0) {
    errors.push(name + ' already has an identical lightsaber (same blade color, crystal type and emitter design).');
  }

  return errors;
}

// READ - list, search by owner/crystal/emitter, filter by blade color and main/secondary
router.get('/', async function (req, res) {
  const q = (req.query.q || '').trim();
  const color = req.query.color || '';
  const type = req.query.type || '';

  // WHERE 1 = 1 is always true, so every filter can be added with " AND ..."
  let sql = `SELECT l.lightsaber_id, l.jedi_id, l.blade_color, l.crystal_type, l.emitter_design,
                    l.is_main, j.jedi_name
             FROM Lightsaber l
             JOIN Jedi j ON l.jedi_id = j.jedi_id
             WHERE 1 = 1`;
  const params = [];
  if (q !== '') {
    sql += ' AND (j.jedi_name LIKE ? OR l.crystal_type LIKE ? OR l.emitter_design LIKE ?)';
    params.push('%' + q + '%', '%' + q + '%', '%' + q + '%');
  }
  if (color !== '') {
    sql += ' AND l.blade_color = ?';
    params.push(color);
  }
  if (type === 'main') {
    sql += ' AND l.is_main = 1';
  } else if (type === 'secondary') {
    sql += ' AND l.is_main = 0';
  }
  sql += ' ORDER BY l.lightsaber_id';

  const page = { title: 'Lightsabers', active: 'lightsabers', q, color, type, colors: COLORS, sabers: [], allJedi: [] };
  try {
    const [rows] = await pool.query(sql, params);
    const [all] = await pool.query('SELECT jedi_id, jedi_name FROM Jedi ORDER BY jedi_name');
    page.sabers = rows;
    page.allJedi = all; // for the "Owner" dropdown
  } catch (err) {
    page.dbError = mysqlMessage(err, 'lightsaber');
  }
  res.render('lightsabers', page);
});

// CREATE
router.post('/add', async function (req, res) {
  const v = validate(req.body);
  if (v.errors.length > 0) {
    return goBack(res, '/lightsabers', 'error', v.errors);
  }
  try {
    const ruleErrors = await checkRules(v, null);
    if (ruleErrors.length > 0) {
      return goBack(res, '/lightsabers', 'error', ruleErrors);
    }
    const [rows] = await pool.query('SELECT COALESCE(MAX(lightsaber_id), 0) + 1 AS next_id FROM Lightsaber');
    await pool.query(
      'INSERT INTO Lightsaber (lightsaber_id, jedi_id, blade_color, crystal_type, emitter_design, is_main) VALUES (?, ?, ?, ?, ?, ?)',
      [rows[0].next_id, v.jediId, v.color, v.crystal, v.emitter, v.isMain]
    );
    goBack(res, '/lightsabers', 'success', 'Lightsaber added successfully!');
  } catch (err) {
    goBack(res, '/lightsabers', 'error', mysqlMessage(err, 'lightsaber'));
  }
});

// UPDATE
router.post('/edit/:id', async function (req, res) {
  const id = parseInt(req.params.id);
  const v = validate(req.body);
  if (isNaN(id)) {
    v.errors.push('Invalid lightsaber id.');
  }
  if (v.errors.length > 0) {
    return goBack(res, '/lightsabers', 'error', v.errors);
  }
  try {
    // The rules are checked on edit too
    const ruleErrors = await checkRules(v, id);
    if (ruleErrors.length > 0) {
      return goBack(res, '/lightsabers', 'error', ruleErrors);
    }
    const [result] = await pool.query(
      'UPDATE Lightsaber SET jedi_id = ?, blade_color = ?, crystal_type = ?, emitter_design = ?, is_main = ? WHERE lightsaber_id = ?',
      [v.jediId, v.color, v.crystal, v.emitter, v.isMain, id]
    );
    if (result.affectedRows === 0) {
      return goBack(res, '/lightsabers', 'error', 'Lightsaber not found.');
    }
    goBack(res, '/lightsabers', 'success', 'Lightsaber updated successfully!');
  } catch (err) {
    goBack(res, '/lightsabers', 'error', mysqlMessage(err, 'lightsaber'));
  }
});

// DELETE
router.post('/delete/:id', async function (req, res) {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    return goBack(res, '/lightsabers', 'error', 'Invalid lightsaber id.');
  }
  try {
    const [result] = await pool.query('DELETE FROM Lightsaber WHERE lightsaber_id = ?', [id]);
    if (result.affectedRows === 0) {
      return goBack(res, '/lightsabers', 'error', 'Lightsaber not found.');
    }
    goBack(res, '/lightsabers', 'success', 'Lightsaber deleted successfully!');
  } catch (err) {
    goBack(res, '/lightsabers', 'error', mysqlMessage(err, 'lightsaber'));
  }
});

module.exports = router;
