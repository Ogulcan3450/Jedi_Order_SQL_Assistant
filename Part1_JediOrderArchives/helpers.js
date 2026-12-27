// Small functions shared by the route files.

// Goes back to a page with a message in the URL.
// type is "success" or "error". messages is one text or a list of texts.
function goBack(res, page, type, messages) {
  const text = Array.isArray(messages) ? messages.join('|') : messages;
  res.redirect(page + '?' + type + '=' + encodeURIComponent(text));
}

// Turns a MySQL error into a message the user can understand.
function mysqlMessage(err, what) {
  if (err.code === 'ER_ROW_IS_REFERENCED_2') {
    return 'Cannot delete this ' + what + ' because other records still use it. Remove those records first.';
  }
  if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    return 'The selected related record does not exist anymore.';
  }
  if (err.code === 'ER_ACCESS_DENIED_ERROR') {
    return 'MySQL refused the connection. Check the username and password in the .env file.';
  }
  if (err.code === 'ECONNREFUSED') {
    return 'Could not connect to MySQL. Is the MySQL server running?';
  }
  if (err.code === 'ER_BAD_DB_ERROR' || err.code === 'ER_NO_SUCH_TABLE') {
    return 'The jedi_order database is not set up yet. Run "npm run init-db" first.';
  }
  return 'Database error: ' + err.message;
}

// The MongoDB search uses a pattern, and in a pattern these characters are special.
// This puts a \ in front of them, so they are searched as normal text: "a(b" -> "a\(b"
function escapeRegex(text) {
  const special = '.*+?^${}()|[]\\';
  let result = '';
  for (const letter of text) {
    if (special.includes(letter)) {
      result += '\\';
    }
    result += letter;
  }
  return result;
}

// Words that stay small inside a title
const SMALL_WORDS = ['a', 'an', 'the', 'of', 'in', 'on', 'at', 'to', 'for', 'by', 'and', 'or'];

// "quiet trip to the temple" -> "Quiet Trip to the Temple"
function titleCase(text) {
  const words = text.split(' ');
  for (let i = 0; i < words.length; i++) {
    const isSmall = SMALL_WORDS.includes(words[i].toLowerCase());
    if (i === 0 || !isSmall) {
      words[i] = words[i].charAt(0).toUpperCase() + words[i].slice(1);
    }
  }
  return words.join(' ');
}

module.exports = { goBack, mysqlMessage, escapeRegex, titleCase };
