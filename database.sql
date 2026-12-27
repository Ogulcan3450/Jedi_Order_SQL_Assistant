-- CS 306 Project Part 2 - Jedi Order Database (Group 94)
-- This single file creates the whole jedi_order database and fills it with the data
-- that is used in the testing section of the Part 2 report.
-- Run it in MySQL Workbench as an administrator (File > Open SQL Script, then Execute).
-- It can be run again any time, it drops the old tables first.
--
-- The application does not connect as an administrator. After this file, create the
-- read-only user with create_readonly_user.sql.

CREATE DATABASE IF NOT EXISTS jedi_order;
USE jedi_order;
-- Drop the old tables, so the script can be run again
DROP TABLE IF EXISTS Mission_Assignment;
DROP TABLE IF EXISTS Council_Membership;
DROP TABLE IF EXISTS Lightsaber;
DROP TABLE IF EXISTS Mission;
DROP TABLE IF EXISTS Council;
DROP TABLE IF EXISTS Jedi;

-- ---------- Tables (same as in Part 1) ----------

CREATE TABLE Jedi (
    jedi_id INT PRIMARY KEY,
    jedi_name VARCHAR(100) NOT NULL,
    jedi_rank VARCHAR(50) NOT NULL,
    master_id INT,
    jedi_title VARCHAR(50),   -- added in Part 1: special title, NULL for almost everyone
    FOREIGN KEY (master_id) REFERENCES Jedi(jedi_id)
);

CREATE TABLE Lightsaber (
    lightsaber_id INT PRIMARY KEY,
    jedi_id INT NOT NULL,
    blade_color VARCHAR(30) NOT NULL,
    crystal_type VARCHAR(50) NOT NULL,
    emitter_design VARCHAR(100),
    -- Added in Part 1: 1 = main lightsaber, 0 = secondary
    is_main BOOLEAN NOT NULL DEFAULT FALSE,
    FOREIGN KEY (jedi_id) REFERENCES Jedi(jedi_id)
);

CREATE TABLE Council (
    council_id INT PRIMARY KEY,
    council_name VARCHAR(100) NOT NULL,
    council_task VARCHAR(255) NOT NULL   -- added in Part 1: what the council is responsible for
);

CREATE TABLE Mission (
    mission_id INT PRIMARY KEY,
    mission_name VARCHAR(100) NOT NULL,
    planet VARCHAR(100) NOT NULL,
    threat_level VARCHAR(30) NOT NULL,
    outcome VARCHAR(100)
);

CREATE TABLE Council_Membership (
    council_id INT NOT NULL,
    jedi_id INT NOT NULL,
    appointment_date DATE NOT NULL,
    resignation_date DATE,
    member_type VARCHAR(20) NOT NULL DEFAULT 'Full',   -- added in Part 1: 'Full' or 'Temporary'
    PRIMARY KEY (council_id, jedi_id, appointment_date),
    FOREIGN KEY (council_id) REFERENCES Council(council_id),
    FOREIGN KEY (jedi_id) REFERENCES Jedi(jedi_id)
);

CREATE TABLE Mission_Assignment (
    mission_id INT NOT NULL,
    jedi_id INT NOT NULL,
    assigned_role VARCHAR(50) NOT NULL,
    PRIMARY KEY (mission_id, jedi_id),
    FOREIGN KEY (mission_id) REFERENCES Mission(mission_id),
    FOREIGN KEY (jedi_id) REFERENCES Jedi(jedi_id)
);

-- ---------- Sample data ----------

-- Masters are inserted before their apprentices because of the master_id foreign key
INSERT INTO Jedi (jedi_id, jedi_name, jedi_rank, master_id) VALUES
(1,  'Yoda',             'Grand Master', NULL),
(2,  'Mace Windu',       'Master',       NULL),
(3,  'Qui-Gon Jinn',     'Master',       NULL),
(4,  'Obi-Wan Kenobi',   'Master',       3),
(5,  'Anakin Skywalker', 'Knight',       4),
(6,  'Ahsoka Tano',      'Padawan',      5),
(7,  'Plo Koon',         'Master',       NULL),
(8,  'Kit Fisto',        'Master',       1),
(9,  'Luminara Unduli',  'Master',       NULL),
(10, 'Barriss Offee',    'Padawan',      9),
(11, 'Shaak Ti',         'Master',       NULL),
(12, 'Quinlan Vos',      'Master',       NULL),
(13, 'Aayla Secura',     'Knight',       12),
(14, 'Ki-Adi-Mundi',     'Master',       1),
(15, 'Depa Billaba',     'Master',       2),
(16, 'Caleb Dume',       'Padawan',      15),
(17, 'Jocasta Nu',       'Master',       NULL),
(18, 'Katooni',          'Youngling',    NULL);

-- Anakin Skywalker (jedi 5) is the Chosen One
UPDATE Jedi SET jedi_title = 'The Chosen One' WHERE jedi_id = 5;

-- The last value is is_main (1 = main, 0 = secondary)
INSERT INTO Lightsaber (lightsaber_id, jedi_id, blade_color, crystal_type, emitter_design, is_main) VALUES
(1,  1,  'Green',  'Kyber',         'Short shoto emitter',            1),
(2,  2,  'Purple', 'Hurrikaine',    'Gold-plated shrouded emitter',   1),
(3,  3,  'Green',  'Kyber',         'Ridged handgrip emitter',        1),
(4,  4,  'Blue',   'Kyber',         'Thin-neck emitter',              1),
(5,  5,  'Blue',   'Kyber',         'Angled shroud emitter',          1),
(6,  6,  'Green',  'Kyber',         'Standard emitter',               1),
(7,  6,  'Yellow', 'Kyber',         'Shoto emitter',                  0),
(8,  7,  'Blue',   'Adegan',        NULL,                             1),
(9,  8,  'Green',  'Kyber',         'Waterproof bifurcating emitter', 1),
(10, 9,  'Green',  'Kyber',         NULL,                             1),
(11, 10, 'Blue',   'Kyber',         'Tapered emitter',                1),
(12, 11, 'Blue',   'Adegan',        'Flared emitter',                 1),
(13, 13, 'Blue',   'Kyber',         'Slim emitter',                   1),
(14, 14, 'Blue',   'Dantooine Kyber', NULL,                           1),
(15, 17, 'Blue',   'Kyber',         'Classic archive emitter',        1);

INSERT INTO Council (council_id, council_name, council_task) VALUES
(1, 'Jedi High Council',          'Leads the Jedi Order, decides its policy and approves important missions.'),
(2, 'Council of First Knowledge', 'Looks after the Jedi Archives and the training of Younglings and Padawans.'),
(3, 'Council of Reconciliation',  'Handles diplomacy and peace talks between the Republic and other worlds.'),
(4, 'Council of Reassignment',    'Finds new duties in the Service Corps for Jedi who are not chosen as Padawans.'),
(5, 'Temple Security Council',    'Protects the Jedi Temple and investigates threats against the Order.');

-- outcome is NULL while a mission is still ongoing
INSERT INTO Mission (mission_id, mission_name, planet, threat_level, outcome) VALUES
(1,  'Blockade of Naboo',            'Naboo',        'High',    'Success'),
(2,  'Rescue on Geonosis',           'Geonosis',     'Extreme', 'Success'),
(3,  'Battle of Christophsis',       'Christophsis', 'High',    'Success'),
(4,  'Rescue of the Hutt Heir',      'Teth',         'Medium',  'Success'),
(5,  'Defense of Kamino',            'Kamino',       'High',    'Success'),
(6,  'Second Battle of Geonosis',    'Geonosis',     'Extreme', 'Partial Success'),
(7,  'Siege of Mandalore',           'Mandalore',    'Extreme', NULL),
(8,  'Battle of Felucia',            'Felucia',      'High',    'Failure'),
(9,  'Diplomatic Visit to Alderaan', 'Alderaan',     'Low',     'Success'),
(10, 'Kyber Crystal Gathering',      'Ilum',         'Low',     NULL),
(11, 'Archive Recovery',             'Coruscant',    'Medium',  NULL);

-- Anakin Skywalker (jedi 5) is a Knight, so he was only a temporary member of the High Council
INSERT INTO Council_Membership (council_id, jedi_id, appointment_date, resignation_date, member_type) VALUES
(1, 1,  '1990-03-12', NULL,         'Full'),
(1, 2,  '1998-06-01', NULL,         'Full'),
(1, 7,  '2001-09-20', NULL,         'Full'),
(1, 14, '2003-02-14', NULL,         'Full'),
(1, 11, '2005-11-05', NULL,         'Full'),
(1, 8,  '2008-04-18', NULL,         'Full'),
(1, 4,  '2010-01-09', NULL,         'Full'),
(1, 15, '2002-05-30', '2009-08-22', 'Full'),
(1, 5,  '2012-07-01', '2012-10-15', 'Temporary'),
(2, 17, '1995-01-25', NULL,         'Full'),
(2, 1,  '1992-08-08', '2000-12-31', 'Full'),
(2, 9,  '2006-03-03', NULL,         'Full'),
(3, 3,  '1999-10-10', '2004-05-19', 'Full'),
(3, 12, '2007-06-27', NULL,         'Full'),
(3, 13, '2011-02-02', NULL,         'Full');

INSERT INTO Mission_Assignment (mission_id, jedi_id, assigned_role) VALUES
(1, 3,  'Negotiator'),
(1, 4,  'Support'),
(2, 2,  'Commander'),
(2, 1,  'Reinforcement Leader'),
(2, 4,  'Scout'),
(2, 5,  'Support'),
(2, 8,  'Support'),
(3, 4,  'Commander'),
(3, 5,  'Strike Leader'),
(3, 6,  'Support'),
(4, 5,  'Leader'),
(4, 6,  'Support'),
(5, 11, 'Commander'),
(5, 4,  'Support'),
(5, 5,  'Support'),
(6, 9,  'Commander'),
(6, 10, 'Infiltrator'),
(6, 6,  'Infiltrator'),
(6, 14, 'Support'),
(7, 6,  'Commander'),
(8, 7,  'Commander'),
(8, 13, 'Scout'),
(9, 12, 'Negotiator');
