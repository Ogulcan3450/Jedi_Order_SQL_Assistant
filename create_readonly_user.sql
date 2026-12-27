-- CS 306 Project Part 2 (Group 94) - read-only user for the application
-- Run this in MySQL Workbench as an administrator, after database.sql.
-- Write your own password instead of REPLACE_WITH_YOUR_PASSWORD, and write the same
-- password in the settings section of main.py (or in the .env file).

CREATE USER IF NOT EXISTS 'jedi_reader'@'localhost'
IDENTIFIED BY 'REPLACE_WITH_YOUR_PASSWORD';

-- The user can only read the jedi_order database. No INSERT, UPDATE, DELETE, DROP...
GRANT SELECT ON jedi_order.* TO 'jedi_reader'@'localhost';

-- Shows the permissions of the user. The result should be only:
--   GRANT USAGE ON *.* TO `jedi_reader`@`localhost`
--   GRANT SELECT ON `jedi_order`.* TO `jedi_reader`@`localhost`
SHOW GRANTS FOR 'jedi_reader'@'localhost';
