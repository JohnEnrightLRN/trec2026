const initSqlJs = require('sql.js');
const path = require('path');
(async () => {
  const SQL = await initSqlJs({
    locateFile: file => path.join(path.dirname(require.resolve('sql.js')), file)
  });
  const db = new SQL.Database();
  db.run('CREATE TABLE horses (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL)');
  const stmt = db.prepare('INSERT INTO horses (name) VALUES (@name)');
  stmt.run({ name: 'Bob' });
  stmt.free();
  console.log(JSON.stringify(db.exec('SELECT * FROM horses')));
})();
