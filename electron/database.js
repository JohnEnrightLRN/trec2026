const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

function loadSeedData(fileName) {
  try {
    const seedPath = path.join(__dirname, 'data', fileName);
    if (!fs.existsSync(seedPath)) {
      return [];
    }

    const raw = fs.readFileSync(seedPath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error(`Failed to load seed data from ${fileName}`, error);
    return [];
  }
}

function loadObstacleSeedData() {
  return loadSeedData('obstacles.json');
}

function loadHorseSeedData() {
  return loadSeedData('horses.json');
}

function loadRiderSeedData() {
  return loadSeedData('riders.json');
}

async function createDatabase(dbPath) {
  const SQL = await initSqlJs({
    locateFile: file => path.join(path.dirname(require.resolve('sql.js')), file)
  });

  const fileBuffer = fs.existsSync(dbPath) ? fs.readFileSync(dbPath) : null;
  const db = fileBuffer ? new SQL.Database(fileBuffer) : new SQL.Database();

  db.run(`CREATE TABLE IF NOT EXISTS horses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    seedKey TEXT,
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
    seedKey TEXT,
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

  db.run(`CREATE TABLE IF NOT EXISTS obstacles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    obstacleNo INTEGER,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    scoreSheet TEXT NOT NULL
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
  if (!horseColumns.includes('seedKey')) {
    db.run('ALTER TABLE horses ADD COLUMN seedKey TEXT');
  }

  if (!riderColumns.includes('seedKey')) {
    db.run('ALTER TABLE riders ADD COLUMN seedKey TEXT');
  }

  const obstacleColumnsResult = db.exec('PRAGMA table_info(obstacles)');
  const obstacleColumns = obstacleColumnsResult[0]?.values?.map(column => String(column[1])) || [];
  if (!obstacleColumns.includes('obstacleNo')) {
    db.run('ALTER TABLE obstacles ADD COLUMN obstacleNo INTEGER');
  }

  db.run('CREATE UNIQUE INDEX IF NOT EXISTS idx_obstacles_obstacleNo ON obstacles(obstacleNo) WHERE obstacleNo IS NOT NULL');
  db.run('CREATE UNIQUE INDEX IF NOT EXISTS idx_horses_seedKey ON horses(seedKey) WHERE seedKey IS NOT NULL');
  db.run('CREATE UNIQUE INDEX IF NOT EXISTS idx_riders_seedKey ON riders(seedKey) WHERE seedKey IS NOT NULL');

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

  function seedHorses() {
    const seedData = loadHorseSeedData();
    if (!seedData.length) {
      return;
    }

    const beforeCount = db.exec('SELECT COUNT(*) FROM horses')[0]?.values?.[0]?.[0] || 0;
    const stmt = db.prepare(`INSERT OR IGNORE INTO horses (seedKey, name, legalName, dob, height, image, color, medicalConditions)
      VALUES (@seedKey, @name, @legalName, @dob, @height, @image, @color, @medicalConditions)`);

    for (const item of seedData) {
      const seedKey = String(item?.seed_key ?? '').trim();
      const name = String(item?.name ?? '').trim();
      const legalName = String(item?.legal_name ?? '').trim();
      const dob = String(item?.dob ?? '').trim();
      const height = String(item?.height ?? '').trim();

      if (!seedKey || !name || !legalName || !dob || !height) {
        continue;
      }

      stmt.run({
        '@seedKey': seedKey,
        '@name': name,
        '@legalName': legalName,
        '@dob': dob,
        '@height': height,
        '@image': String(item?.image ?? '').trim(),
        '@color': String(item?.color ?? '').trim(),
        '@medicalConditions': String(item?.medical_conditions ?? '').trim()
      });
    }

    stmt.free();
    const afterCount = db.exec('SELECT COUNT(*) FROM horses')[0]?.values?.[0]?.[0] || 0;
    if (afterCount > beforeCount) {
      save();
    }
  }

  function seedRiders() {
    const seedData = loadRiderSeedData();
    if (!seedData.length) {
      return;
    }

    const beforeCount = db.exec('SELECT COUNT(*) FROM riders')[0]?.values?.[0]?.[0] || 0;
    const horseLookupStmt = db.prepare('SELECT id FROM horses WHERE seedKey=@seedKey LIMIT 1');
    const insertStmt = db.prepare(`INSERT OR IGNORE INTO riders (seedKey, name, dob, riderType, level, contactPhone, emergencyPhone, medicalConditions, image, horseId)
      VALUES (@seedKey, @name, @dob, @riderType, @level, @contactPhone, @emergencyPhone, @medicalConditions, @image, @horseId)`);

    for (const item of seedData) {
      const seedKey = String(item?.seed_key ?? '').trim();
      const name = String(item?.name ?? '').trim();
      const dob = String(item?.dob ?? '').trim();
      const level = Number(item?.level ?? 1);
      const contactPhone = String(item?.contact_phone ?? '').trim();
      const emergencyPhone = String(item?.emergency_phone ?? '').trim();

      if (!seedKey || !name || !dob || !contactPhone || !emergencyPhone || level < 1 || level > 4) {
        continue;
      }

      let horseId = null;
      const horseSeedKey = String(item?.horse_seed_key ?? '').trim();
      if (horseSeedKey) {
        horseLookupStmt.bind({ '@seedKey': horseSeedKey });
        if (horseLookupStmt.step()) {
          const row = horseLookupStmt.getAsObject();
          horseId = Number(row.id) || null;
        }
        horseLookupStmt.reset();
      }

      insertStmt.run({
        '@seedKey': seedKey,
        '@name': name,
        '@dob': dob,
        '@riderType': normalizeRiderType(item?.rider_type, dob),
        '@level': level,
        '@contactPhone': contactPhone,
        '@emergencyPhone': emergencyPhone,
        '@medicalConditions': String(item?.medical_conditions ?? '').trim(),
        '@image': String(item?.image ?? '').trim(),
        '@horseId': horseId
      });
    }

    horseLookupStmt.free();
    insertStmt.free();
    const afterCount = db.exec('SELECT COUNT(*) FROM riders')[0]?.values?.[0]?.[0] || 0;
    if (afterCount > beforeCount) {
      save();
    }
  }

  function seedObstacles() {
    const seedData = loadObstacleSeedData();
    if (!seedData.length) {
      return;
    }

    const validSheets = new Set(['S/Sheet 1', 'S/Sheet 2', 'S/Sheet 3', 'S/Sheet 4', 'S/Sheet 5', 'S/Sheet 6']);
    const beforeCount = db.exec('SELECT COUNT(*) FROM obstacles')[0]?.values?.[0]?.[0] || 0;
    const stmt = db.prepare(`INSERT OR IGNORE INTO obstacles (obstacleNo, name, description, scoreSheet)
      VALUES (@obstacleNo, @name, @description, @scoreSheet)`);

    for (const item of seedData) {
      const obstacleNo = Number(item?.obstacle_no);
      const name = String(item?.obstacle_name ?? '').trim();
      const description = String(item?.objective ?? '').trim();
      const scoreSheet = String(item?.relevant_score_sheet ?? '').trim();

      if (!obstacleNo || !name || !description || !validSheets.has(scoreSheet)) {
        continue;
      }

      stmt.run({
        '@obstacleNo': obstacleNo,
        '@name': name,
        '@description': description,
        '@scoreSheet': scoreSheet
      });
    }

    stmt.free();
    const afterCount = db.exec('SELECT COUNT(*) FROM obstacles')[0]?.values?.[0]?.[0] || 0;
    if (afterCount > beforeCount) {
      save();
    }
  }

  seedHorses();
  seedRiders();
  seedObstacles();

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
    },
    getAllObstacles: () => {
      const stmt = db.prepare(`
        SELECT * FROM obstacles
        ORDER BY CASE WHEN obstacleNo IS NULL THEN 1 ELSE 0 END, obstacleNo ASC, id DESC
      `);
      const obstacles = [];
      while (stmt.step()) {
        obstacles.push(stmt.getAsObject());
      }
      stmt.free();
      return obstacles;
    },
    addObstacle: (obstacle) => {
      const name = String(obstacle?.name ?? '').trim();
      const description = String(obstacle?.description ?? '').trim();
      const scoreSheet = String(obstacle?.scoreSheet ?? '').trim();
      const validSheets = new Set(['S/Sheet 1', 'S/Sheet 2', 'S/Sheet 3', 'S/Sheet 4', 'S/Sheet 5', 'S/Sheet 6']);

      if (!name || !description || !validSheets.has(scoreSheet)) {
        console.error('Invalid obstacle data in addObstacle', obstacle);
        throw new Error('Missing required obstacle fields');
      }

      const stmt = db.prepare(`INSERT INTO obstacles (obstacleNo, name, description, scoreSheet)
        VALUES (@obstacleNo, @name, @description, @scoreSheet)`);
      stmt.run({
        '@obstacleNo': null,
        '@name': name,
        '@description': description,
        '@scoreSheet': scoreSheet
      });
      stmt.free();

      const result = db.exec('SELECT last_insert_rowid() AS id');
      const id = result[0]?.values?.[0]?.[0] || null;
      save();
      return { id, ...obstacle };
    },
    updateObstacle: (obstacle) => {
      const id = obstacle?.id;
      const name = String(obstacle?.name ?? '').trim();
      const description = String(obstacle?.description ?? '').trim();
      const scoreSheet = String(obstacle?.scoreSheet ?? '').trim();
      const validSheets = new Set(['S/Sheet 1', 'S/Sheet 2', 'S/Sheet 3', 'S/Sheet 4', 'S/Sheet 5', 'S/Sheet 6']);

      if (!id || !name || !description || !validSheets.has(scoreSheet)) {
        console.error('Invalid obstacle data in updateObstacle', obstacle);
        throw new Error('Missing required obstacle fields');
      }

      const stmt = db.prepare(`UPDATE obstacles
        SET name=@name, description=@description, scoreSheet=@scoreSheet
        WHERE id=@id`);
      stmt.run({
        '@id': id,
        '@name': name,
        '@description': description,
        '@scoreSheet': scoreSheet
      });
      stmt.free();
      save();
      return obstacle;
    },
    deleteObstacle: (id) => {
      const stmt = db.prepare('DELETE FROM obstacles WHERE id=@id');
      stmt.run({ '@id': id });
      stmt.free();
      save();
      return { id };
    }
  };
}

module.exports = { createDatabase };