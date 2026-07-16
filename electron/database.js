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
    image TEXT,
    color TEXT,
    medicalConditions TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS riders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    dob TEXT NOT NULL,
    riderType TEXT NOT NULL DEFAULT 'senior',
    level INTEGER NOT NULL DEFAULT 1,
    contactPhone TEXT NOT NULL,
    emergencyPhone TEXT NOT NULL,
    medicalConditions TEXT,
    image TEXT,
    horseId INTEGER,
    FOREIGN KEY (horseId) REFERENCES horses(id)
  )`);

  const riderColumnsResult = db.exec('PRAGMA table_info(riders)');
  const riderColumns = riderColumnsResult[0]?.values?.map(column => String(column[1])) || [];
  if (!riderColumns.includes('riderType')) {
    db.run("ALTER TABLE riders ADD COLUMN riderType TEXT NOT NULL DEFAULT 'senior'");
  }

  const horseColumnsResult = db.exec('PRAGMA table_info(horses)');
  const horseColumns = horseColumnsResult[0]?.values?.map(column => String(column[1])) || [];
  if (!horseColumns.includes('image')) {
    db.run('ALTER TABLE horses ADD COLUMN image TEXT');
  }

  function save() {
    const data = db.export();
    fs.writeFileSync(dbPath, Buffer.from(data));
  }

  function riderTypeFromDob(dob) {
    const birthDate = new Date(String(dob || ''));
    if (Number.isNaN(birthDate.getTime())) {
      return 'senior';
    }

    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    const beforeBirthday = monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate());
    if (beforeBirthday) {
      age -= 1;
    }

    return age < 18 ? 'junior' : 'senior';
  }

  function normalizeRiderType(riderType, dob) {
    const normalized = String(riderType ?? '').trim().toLowerCase();
    if (normalized === 'junior' || normalized === 'senior') {
      return normalized;
    }
    return riderTypeFromDob(dob);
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

      const stmt = db.prepare(`INSERT INTO horses (name, legalName, dob, height, image, color, medicalConditions)
        VALUES (@name, @legalName, @dob, @height, @image, @color, @medicalConditions)`);
      stmt.run({
        '@name': name,
        '@legalName': legalName,
        '@dob': dob,
        '@height': height,
        '@image': String(horse?.image ?? '').trim(),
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
        SET name=@name, legalName=@legalName, dob=@dob, height=@height, image=@image, color=@color, medicalConditions=@medicalConditions
        WHERE id=@id`);
      stmt.run({
        '@id': id,
        '@name': name,
        '@legalName': legalName,
        '@dob': dob,
        '@height': height,
        '@image': String(horse?.image ?? '').trim(),
        '@color': String(horse?.color ?? '').trim(),
        '@medicalConditions': String(horse?.medicalConditions ?? '').trim()
      });
      stmt.free();
      save();
      return horse;
    },
    deleteHorse: (id) => {
      const stmt = db.prepare('DELETE FROM horses WHERE id=@id');
      stmt.run({ '@id': id });
      stmt.free();
      save();
      return { id };
    },
    getAllRiders: () => {
      const stmt = db.prepare('SELECT * FROM riders ORDER BY id DESC');
      const riders = [];
      while (stmt.step()) {
        const rider = stmt.getAsObject();
        rider.riderType = normalizeRiderType(rider.riderType, rider.dob);
        riders.push(rider);
      }
      stmt.free();
      return riders;
    },
    addRider: (rider) => {
      const name = String(rider?.name ?? '').trim();
      const dob = String(rider?.dob ?? '').trim();
      const level = Number(rider?.level ?? 1);
      const riderType = normalizeRiderType(rider?.riderType, dob);
      const contactPhone = String(rider?.contactPhone ?? '').trim();
      const emergencyPhone = String(rider?.emergencyPhone ?? '').trim();

      if (!name || !dob || !contactPhone || !emergencyPhone || level < 1 || level > 4) {
        console.error('Invalid rider data in addRider', rider);
        throw new Error('Missing required rider fields');
      }

      const horseId = rider?.horseId ? Number(rider.horseId) : null;
      const stmt = db.prepare(`INSERT INTO riders (name, dob, riderType, level, contactPhone, emergencyPhone, medicalConditions, image, horseId)
        VALUES (@name, @dob, @riderType, @level, @contactPhone, @emergencyPhone, @medicalConditions, @image, @horseId)`);
      stmt.run({
        '@name': name,
        '@dob': dob,
        '@riderType': riderType,
        '@level': level,
        '@contactPhone': contactPhone,
        '@emergencyPhone': emergencyPhone,
        '@medicalConditions': String(rider?.medicalConditions ?? '').trim(),
        '@image': String(rider?.image ?? '').trim(),
        '@horseId': horseId
      });
      stmt.free();

      const result = db.exec('SELECT last_insert_rowid() AS id');
      const id = result[0]?.values?.[0]?.[0] || null;
      save();
      return { id, ...rider };
    },
    updateRider: (rider) => {
      const id = rider?.id;
      const name = String(rider?.name ?? '').trim();
      const dob = String(rider?.dob ?? '').trim();
      const riderType = normalizeRiderType(rider?.riderType, dob);
      const level = Number(rider?.level ?? 1);
      const contactPhone = String(rider?.contactPhone ?? '').trim();
      const emergencyPhone = String(rider?.emergencyPhone ?? '').trim();

      if (!id || !name || !dob || !contactPhone || !emergencyPhone || level < 1 || level > 4) {
        console.error('Invalid rider data in updateRider', rider);
        throw new Error('Missing required rider fields');
      }

      const horseId = rider?.horseId ? Number(rider.horseId) : null;
      const stmt = db.prepare(`UPDATE riders
        SET name=@name, dob=@dob, riderType=@riderType, level=@level, contactPhone=@contactPhone, emergencyPhone=@emergencyPhone,
            medicalConditions=@medicalConditions, image=@image, horseId=@horseId
        WHERE id=@id`);
      stmt.run({
        '@id': id,
        '@name': name,
        '@dob': dob,
        '@riderType': riderType,
        '@level': level,
        '@contactPhone': contactPhone,
        '@emergencyPhone': emergencyPhone,
        '@medicalConditions': String(rider?.medicalConditions ?? '').trim(),
        '@image': String(rider?.image ?? '').trim(),
        '@horseId': horseId
      });
      stmt.free();
      save();
      return rider;
    },
    deleteRider: (id) => {
      const stmt = db.prepare('DELETE FROM riders WHERE id=@id');
      stmt.run({ '@id': id });
      stmt.free();
      save();
      return { id };
    }
  };
}

module.exports = { createDatabase };