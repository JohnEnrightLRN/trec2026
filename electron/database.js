const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

async function createDatabase(dbPath) {
  const SQL = await initSqlJs({
    locateFile: file => path.join(path.dirname(require.resolve('sql.js')), file)
  });

  const fileBuffer = fs.existsSync(dbPath) ? fs.readFileSync(dbPath) : null;
  const db = fileBuffer ? new SQL.Database(fileBuffer) : new SQL.Database();

  db.run(`CREATE TABLE IF NOT EXISTS horses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    legalName TEXT NOT NULL,
    dob TEXT NOT NULL,
    height TEXT NOT NULL,
    color TEXT,
    medicalConditions TEXT
  )`);

  function save() {
    const data = db.export();
    fs.writeFileSync(dbPath, Buffer.from(data));
  }

  return {
    getAllHorses: () => {
      const stmt = db.prepare('SELECT * FROM horses ORDER BY id DESC');
      const horses = [];
      while (stmt.step()) {
        horses.push(stmt.getAsObject());
      }
      stmt.free();
      return horses;
    },
    addHorse: (horse) => {
      const name = String(horse?.name ?? '').trim();
      const legalName = String(horse?.legalName ?? '').trim();
      const dob = String(horse?.dob ?? '').trim();
      const height = String(horse?.height ?? '').trim();

      if (!name || !legalName || !dob || !height) {
        console.error('Invalid horse data in addHorse', horse);
        throw new Error('Missing required horse fields');
      }

      const stmt = db.prepare(`INSERT INTO horses (name, legalName, dob, height, color, medicalConditions)
        VALUES (@name, @legalName, @dob, @height, @color, @medicalConditions)`);
      stmt.run({
        '@name': name,
        '@legalName': legalName,
        '@dob': dob,
        '@height': height,
        '@color': String(horse?.color ?? '').trim(),
        '@medicalConditions': String(horse?.medicalConditions ?? '').trim()
      });
      stmt.free();

      const result = db.exec('SELECT last_insert_rowid() AS id');
      const id = result[0]?.values?.[0]?.[0] || null;
      save();

      return { id, ...horse };
    },
    updateHorse: (horse) => {
      const id = horse?.id;
      const name = String(horse?.name ?? '').trim();
      const legalName = String(horse?.legalName ?? '').trim();
      const dob = String(horse?.dob ?? '').trim();
      const height = String(horse?.height ?? '').trim();

      if (!id || !name || !legalName || !dob || !height) {
        console.error('Invalid horse data in updateHorse', horse);
        throw new Error('Missing required horse fields');
      }

      const stmt = db.prepare(`UPDATE horses
        SET name=@name, legalName=@legalName, dob=@dob, height=@height, color=@color, medicalConditions=@medicalConditions
        WHERE id=@id`);
      stmt.run({
        '@id': id,
        '@name': name,
        '@legalName': legalName,
        '@dob': dob,
        '@height': height,
        '@color': String(horse?.color ?? '').trim(),
        '@medicalConditions': String(horse?.medicalConditions ?? '').trim()
      });
      stmt.free();
      save();
      return horse;
    },
    deleteHorse: (id) => {
      const stmt = db.prepare('DELETE FROM horses WHERE id=@id');
      stmt.run({ id });
      stmt.free();
      save();
      return { id };
    }
  };
}

module.exports = { createDatabase };