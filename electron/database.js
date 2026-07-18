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

  db.run(`CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    eventDescription TEXT NOT NULL,
    eventStartDate TEXT NOT NULL,
    eventEndDate TEXT NOT NULL,
    dateOfEvent TEXT NOT NULL,
    locationText TEXT NOT NULL,
    locationMapLink TEXT,
    type TEXT NOT NULL DEFAULT '',
    eventLogo TEXT,
    levels TEXT NOT NULL DEFAULT '[1]',
    ptvCourseTimingsJson TEXT NOT NULL DEFAULT '{}',
    phases TEXT NOT NULL
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS eventParticipants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    eventId INTEGER NOT NULL,
    riderId INTEGER NOT NULL,
    riderNumber INTEGER NOT NULL DEFAULT 1,
    horseId INTEGER NOT NULL,
    level INTEGER NOT NULL,
    classification TEXT NOT NULL DEFAULT 'Individual',
    linkedRiderId INTEGER,
    FOREIGN KEY (eventId) REFERENCES events(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS eventPhase3Obstacles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    eventId INTEGER NOT NULL,
    obstacleId INTEGER NOT NULL,
    FOREIGN KEY (eventId) REFERENCES events(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS eventPtvScores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    eventId INTEGER NOT NULL,
    obstacleId INTEGER NOT NULL,
    riderId INTEGER NOT NULL,
    score REAL NOT NULL,
    FOREIGN KEY (eventId) REFERENCES events(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS eventPtvTimings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    eventId INTEGER NOT NULL,
    riderId INTEGER NOT NULL,
    startTime TEXT NOT NULL DEFAULT '',
    endTime TEXT NOT NULL DEFAULT '',
    holdTimesJson TEXT NOT NULL DEFAULT '[]',
    FOREIGN KEY (eventId) REFERENCES events(id)
  )`);

  db.run('CREATE INDEX IF NOT EXISTS idx_eventParticipants_eventId ON eventParticipants(eventId)');
  db.run('CREATE INDEX IF NOT EXISTS idx_eventPhase3Obstacles_eventId ON eventPhase3Obstacles(eventId)');
  db.run('CREATE INDEX IF NOT EXISTS idx_eventPtvScores_eventId ON eventPtvScores(eventId)');
  db.run('CREATE UNIQUE INDEX IF NOT EXISTS idx_eventPtvScores_unique ON eventPtvScores(eventId, obstacleId, riderId)');
  db.run('CREATE INDEX IF NOT EXISTS idx_eventPtvTimings_eventId ON eventPtvTimings(eventId)');
  db.run('CREATE UNIQUE INDEX IF NOT EXISTS idx_eventPtvTimings_unique ON eventPtvTimings(eventId, riderId)');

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

  const eventColumnsResult = db.exec('PRAGMA table_info(events)');
  const eventColumns = eventColumnsResult[0]?.values?.map(column => String(column[1])) || [];
  if (!eventColumns.includes('eventStartDate')) {
    db.run("ALTER TABLE events ADD COLUMN eventStartDate TEXT NOT NULL DEFAULT ''");
  }
  if (!eventColumns.includes('eventEndDate')) {
    db.run("ALTER TABLE events ADD COLUMN eventEndDate TEXT NOT NULL DEFAULT ''");
  }
  if (!eventColumns.includes('levels')) {
    db.run("ALTER TABLE events ADD COLUMN levels TEXT NOT NULL DEFAULT '[1]'");
  }
  if (!eventColumns.includes('ptvCourseTimingsJson')) {
    db.run("ALTER TABLE events ADD COLUMN ptvCourseTimingsJson TEXT NOT NULL DEFAULT '{}'");
  }

  db.run(`UPDATE events
    SET eventStartDate = CASE
      WHEN IFNULL(TRIM(eventStartDate), '') = '' THEN dateOfEvent
      ELSE eventStartDate
    END`);

  db.run(`UPDATE events
    SET eventEndDate = CASE
      WHEN IFNULL(TRIM(eventEndDate), '') = '' THEN eventStartDate
      ELSE eventEndDate
    END`);

  const eventParticipantColumnsResult = db.exec('PRAGMA table_info(eventParticipants)');
  const eventParticipantColumns = eventParticipantColumnsResult[0]?.values?.map(column => String(column[1])) || [];
  if (!eventParticipantColumns.includes('riderNumber')) {
    db.run('ALTER TABLE eventParticipants ADD COLUMN riderNumber INTEGER NOT NULL DEFAULT 1');
  }
  if (!eventParticipantColumns.includes('classification')) {
    db.run("ALTER TABLE eventParticipants ADD COLUMN classification TEXT NOT NULL DEFAULT 'Individual'");
  }
  if (!eventParticipantColumns.includes('linkedRiderId')) {
    db.run('ALTER TABLE eventParticipants ADD COLUMN linkedRiderId INTEGER');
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

  function parsePhases(phases) {
    if (Array.isArray(phases)) {
      return phases.filter(item => item === 'POR' || item === 'MA' || item === 'PTV');
    }

    if (typeof phases === 'string') {
      try {
        const parsed = JSON.parse(phases);
        return Array.isArray(parsed)
          ? parsed.filter(item => item === 'POR' || item === 'MA' || item === 'PTV')
          : [];
      } catch {
        return [];
      }
    }

    return [];
  }

  function parseLevels(levels) {
    if (Array.isArray(levels)) {
      return [...new Set(levels
        .map(item => Number(item))
        .filter(item => Number.isInteger(item) && item >= 1 && item <= 4))].sort((a, b) => a - b);
    }

    if (typeof levels === 'string') {
      try {
        const parsed = JSON.parse(levels);
        return parseLevels(parsed);
      } catch {
        return [];
      }
    }

    return [];
  }

  function parsePtvCourseTimings(ptvCourseTimings) {
    if (!ptvCourseTimings || typeof ptvCourseTimings !== 'object' || Array.isArray(ptvCourseTimings)) {
      if (typeof ptvCourseTimings === 'string') {
        try {
          return parsePtvCourseTimings(JSON.parse(ptvCourseTimings));
        } catch {
          return {};
        }
      }
      return {};
    }

    return Object.entries(ptvCourseTimings).reduce((result, [levelKey, value]) => {
      const level = Number(levelKey);
      if (!Number.isInteger(level) || level < 1 || level > 4) {
        return result;
      }

      result[level] = String(value ?? '').trim();
      return result;
    }, {});
  }

  function isValidPtvCourseTiming(value) {
    return /^\d{1,2}:[0-5]\d$/.test(String(value ?? '').trim());
  }

  function validateEvent(event, requireId = false) {
    const id = Number(event?.id);
    const name = String(event?.name ?? '').trim();
    const eventDescription = String(event?.eventDescription ?? '').trim();
    const eventStartDate = String(event?.eventStartDate ?? event?.dateOfEvent ?? '').trim();
    const eventEndDate = String(event?.eventEndDate ?? eventStartDate).trim();
    const dateOfEvent = eventStartDate;
    const locationText = String(event?.locationText ?? '').trim();
    const locationMapLink = String(event?.locationMapLink ?? '').trim();
    const eventLogo = String(event?.eventLogo ?? '').trim();
    const levels = parseLevels(event?.levels);
    const ptvCourseTimingsRaw = parsePtvCourseTimings(event?.ptvCourseTimings);
    const phases = parsePhases(event?.phases);
    const participants = Array.isArray(event?.participants) ? event.participants : [];
    const phase3ObstacleIdsRaw = Array.isArray(event?.phase3ObstacleIds) ? event.phase3ObstacleIds : [];
    const phase3ObstacleIds = phase3ObstacleIdsRaw
      .map(item => Number(item))
      .filter(item => Number.isInteger(item) && item > 0);

    if (requireId && !Number.isInteger(id)) {
      throw new Error('Missing event id');
    }

    if (!name || !eventDescription || !eventStartDate || !eventEndDate || !locationText) {
      throw new Error('Missing required event fields');
    }

    if (eventStartDate > eventEndDate) {
      throw new Error('Event start date must be before or equal to end date');
    }

    if (!levels.length) {
      throw new Error('Select at least one event level');
    }

    const ptvCourseTimings = levels.reduce((result, level) => {
      result[level] = String(ptvCourseTimingsRaw[level] ?? '').trim();
      return result;
    }, {});

    if (phases.includes('PTV') && levels.some(level => !isValidPtvCourseTiming(ptvCourseTimings[level]))) {
      throw new Error('PTV course timing is required for every selected level');
    }

    const cleanedParticipants = participants.map((item, index) => {
      const riderId = Number(item?.riderId);
      const riderNumber = Number(item?.riderNumber ?? (index + 1));
      const horseId = Number(item?.horseId);
      const level = Number(item?.level ?? 1);
      const classificationRaw = String(item?.classification ?? 'Individual').trim().toLowerCase();
      const classification = classificationRaw === 'pair' ? 'Pair' : 'Individual';
      const linkedParticipantRiderId = item?.linkedParticipantRiderId ? Number(item.linkedParticipantRiderId) : null;

      if (!Number.isInteger(riderId) || riderId < 1 || !Number.isInteger(horseId) || horseId < 1) {
        throw new Error('Invalid event participant rider or horse');
      }

      if (!Number.isInteger(riderNumber) || riderNumber < 1) {
        throw new Error('Invalid event participant rider number');
      }

      if (!Number.isInteger(level) || !levels.includes(level)) {
        throw new Error('Event participant level is invalid');
      }

      return { riderId, riderNumber, horseId, level, classification, linkedParticipantRiderId };
    });

    const riderIdSet = new Set(cleanedParticipants.map(item => item.riderId));
    for (const participant of cleanedParticipants) {
      if (participant.classification === 'Pair') {
        if (!participant.linkedParticipantRiderId || participant.linkedParticipantRiderId === participant.riderId) {
          throw new Error('Pair participant link is invalid');
        }

        if (!riderIdSet.has(participant.linkedParticipantRiderId)) {
          throw new Error('Pair participant link does not exist in event participants');
        }
      }
    }

    return {
      id,
      name,
      eventDescription,
      eventStartDate,
      eventEndDate,
      dateOfEvent,
      locationText,
      locationMapLink,
      eventLogo,
      levels,
      ptvCourseTimings,
      phases,
      participants: cleanedParticipants,
      phase3ObstacleIds
    };
  }

  function getEventParticipants(eventId) {
    const stmt = db.prepare(`
      SELECT riderId, riderNumber, horseId, level, classification, linkedRiderId
      FROM eventParticipants
      WHERE eventId=@eventId
      ORDER BY riderNumber ASC, id ASC
    `);
    stmt.bind({ '@eventId': eventId });
    const participants = [];
    while (stmt.step()) {
      const row = stmt.getAsObject();
      participants.push({
        riderId: Number(row.riderId),
        riderNumber: Number(row.riderNumber ?? 1),
        horseId: Number(row.horseId),
        level: Number(row.level),
        classification: String(row.classification ?? 'Individual') === 'Pair' ? 'Pair' : 'Individual',
        linkedParticipantRiderId: row.linkedRiderId ? Number(row.linkedRiderId) : null
      });
    }
    stmt.free();
    return participants;
  }

  function getEventPhase3ObstacleIds(eventId) {
    const stmt = db.prepare('SELECT obstacleId FROM eventPhase3Obstacles WHERE eventId=@eventId ORDER BY id ASC');
    stmt.bind({ '@eventId': eventId });
    const obstacleIds = [];
    while (stmt.step()) {
      const row = stmt.getAsObject();
      const obstacleId = Number(row.obstacleId);
      if (Number.isInteger(obstacleId) && obstacleId > 0) {
        obstacleIds.push(obstacleId);
      }
    }
    stmt.free();
    return obstacleIds;
  }

  function getEventByIdInternal(eventId) {
    const stmt = db.prepare('SELECT * FROM events WHERE id=@id LIMIT 1');
    stmt.bind({ '@id': eventId });
    let row = null;
    if (stmt.step()) {
      row = stmt.getAsObject();
    }
    stmt.free();

    if (!row) {
      return null;
    }

    return {
      id: Number(row.id),
      name: String(row.name ?? ''),
      eventDescription: String(row.eventDescription ?? ''),
      eventStartDate: String(row.eventStartDate ?? row.dateOfEvent ?? ''),
      eventEndDate: String(row.eventEndDate ?? row.eventStartDate ?? row.dateOfEvent ?? ''),
      dateOfEvent: String(row.dateOfEvent ?? ''),
      locationText: String(row.locationText ?? ''),
      locationMapLink: String(row.locationMapLink ?? ''),
      eventLogo: String(row.eventLogo ?? ''),
      levels: parseLevels(String(row.levels ?? '[]')),
      ptvCourseTimings: parsePtvCourseTimings(String(row.ptvCourseTimingsJson ?? '{}')),
      phases: parsePhases(String(row.phases ?? '[]')),
      participants: getEventParticipants(eventId),
      phase3ObstacleIds: getEventPhase3ObstacleIds(eventId)
    };
  }

  function getEventPtvScoresInternal(eventId) {
    const stmt = db.prepare(`
      SELECT eventId, obstacleId, riderId, score
      FROM eventPtvScores
      WHERE eventId=@eventId
      ORDER BY obstacleId ASC, riderId ASC
    `);
    stmt.bind({ '@eventId': eventId });
    const scores = [];
    while (stmt.step()) {
      const row = stmt.getAsObject();
      const obstacleId = Number(row.obstacleId);
      const riderId = Number(row.riderId);
      const score = Number(row.score);
      if (Number.isInteger(obstacleId) && Number.isInteger(riderId) && Number.isFinite(score)) {
        scores.push({
          eventId: Number(eventId),
          obstacleId,
          riderId,
          score
        });
      }
    }
    stmt.free();
    return scores;
  }

  function saveEventPtvScoresInternal(payload) {
    const eventId = Number(payload?.eventId);
    const obstacleId = Number(payload?.obstacleId);
    const scores = Array.isArray(payload?.scores) ? payload.scores : [];

    if (!Number.isInteger(eventId) || eventId < 1 || !Number.isInteger(obstacleId) || obstacleId < 1) {
      throw new Error('Invalid event or obstacle id for score save');
    }

    const event = getEventByIdInternal(eventId);
    if (!event) {
      throw new Error('Event not found for score save');
    }

    if (!event.phase3ObstacleIds.includes(obstacleId)) {
      throw new Error('Obstacle does not belong to this event PTV setup');
    }

    const participantRiderIds = new Set(event.participants.map(item => item.riderId));
    const normalized = [];

    for (const item of scores) {
      const riderId = Number(item?.riderId);
      const score = Number(item?.score);

      if (!Number.isInteger(riderId) || !participantRiderIds.has(riderId)) {
        throw new Error('Score rider does not belong to event participants');
      }

      if (!Number.isInteger(score) || score < 0 || score > 10) {
        throw new Error('Score value is invalid');
      }

      normalized.push({ riderId, score });
    }

    const deleteStmt = db.prepare('DELETE FROM eventPtvScores WHERE eventId=@eventId AND obstacleId=@obstacleId');
    deleteStmt.run({ '@eventId': eventId, '@obstacleId': obstacleId });
    deleteStmt.free();

    if (normalized.length > 0) {
      const insertStmt = db.prepare(`INSERT INTO eventPtvScores (eventId, obstacleId, riderId, score)
        VALUES (@eventId, @obstacleId, @riderId, @score)`);
      for (const item of normalized) {
        insertStmt.run({
          '@eventId': eventId,
          '@obstacleId': obstacleId,
          '@riderId': item.riderId,
          '@score': item.score
        });
      }
      insertStmt.free();
    }

    save();
    return { eventId, obstacleId };
  }

  function parseTimingValue(value) {
    return String(value ?? '').trim();
  }

  function isValidClockTime(value) {
    return /^([01]\d|2[0-3]):([0-5]\d)$/.test(String(value ?? '').trim());
  }

  function normalizeHoldDuration(value) {
    const normalized = String(value ?? '').trim();
    const match = normalized.match(/^(\d{1,2}):(\d{1,2})$/);
    if (!match) {
      return normalized;
    }

    const minutes = Number(match[1]);
    const seconds = Number(match[2]);
    if (!Number.isInteger(minutes) || !Number.isInteger(seconds) || minutes < 0 || minutes > 59 || seconds < 0 || seconds > 59) {
      return normalized;
    }

    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  function isValidHoldDuration(value) {
    return /^([0-5]\d):([0-5]\d)$/.test(String(value ?? '').trim());
  }

  function parseHoldTimes(value) {
    if (Array.isArray(value)) {
      return value
        .map(item => String(item ?? '').trim())
        .filter(item => item.length > 0);
    }

    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        return parseHoldTimes(parsed);
      } catch {
        return [];
      }
    }

    return [];
  }

  function getEventPtvTimingsInternal(eventId) {
    const stmt = db.prepare(`
      SELECT eventId, riderId, startTime, endTime, holdTimesJson
      FROM eventPtvTimings
      WHERE eventId=@eventId
      ORDER BY riderId ASC
    `);
    stmt.bind({ '@eventId': eventId });
    const timings = [];
    while (stmt.step()) {
      const row = stmt.getAsObject();
      const riderId = Number(row.riderId);
      if (!Number.isInteger(riderId) || riderId < 1) {
        continue;
      }

      timings.push({
        eventId: Number(eventId),
        riderId,
        startTime: parseTimingValue(row.startTime),
        endTime: parseTimingValue(row.endTime),
        holdTimes: parseHoldTimes(String(row.holdTimesJson ?? '[]'))
      });
    }
    stmt.free();
    return timings;
  }

  function saveEventPtvTimingsInternal(payload) {
    const eventId = Number(payload?.eventId);
    const timings = Array.isArray(payload?.timings) ? payload.timings : [];

    if (!Number.isInteger(eventId) || eventId < 1) {
      throw new Error('Invalid event id for timing save');
    }

    const event = getEventByIdInternal(eventId);
    if (!event) {
      throw new Error('Event not found for timing save');
    }

    if (!event.phases.includes('PTV')) {
      throw new Error('PTV timings require PTV phase to be enabled');
    }

    const participantRiderIds = new Set(event.participants.map(item => item.riderId));
    const normalized = [];

    for (const item of timings) {
      const riderId = Number(item?.riderId);
      const startTime = parseTimingValue(item?.startTime);
      const endTime = parseTimingValue(item?.endTime);
      const holdTimes = parseHoldTimes(item?.holdTimes)
        .map(value => normalizeHoldDuration(value));

      if (!Number.isInteger(riderId) || !participantRiderIds.has(riderId)) {
        throw new Error('Timing rider does not belong to event participants');
      }

      if (!isValidClockTime(startTime) || !isValidClockTime(endTime)) {
        throw new Error('PTV timing start/end values are invalid');
      }

      if (holdTimes.some(value => !isValidHoldDuration(value))) {
        throw new Error('PTV timing hold values are invalid');
      }

      normalized.push({
        riderId,
        startTime,
        endTime,
        holdTimes
      });
    }

    const deleteStmt = db.prepare('DELETE FROM eventPtvTimings WHERE eventId=@eventId');
    deleteStmt.run({ '@eventId': eventId });
    deleteStmt.free();

    if (normalized.length > 0) {
      const insertStmt = db.prepare(`INSERT INTO eventPtvTimings (eventId, riderId, startTime, endTime, holdTimesJson)
        VALUES (@eventId, @riderId, @startTime, @endTime, @holdTimesJson)`);
      for (const item of normalized) {
        insertStmt.run({
          '@eventId': eventId,
          '@riderId': item.riderId,
          '@startTime': item.startTime,
          '@endTime': item.endTime,
          '@holdTimesJson': JSON.stringify(item.holdTimes)
        });
      }
      insertStmt.free();
    }

    save();
    return { eventId };
  }

  function replaceEventParticipants(eventId, participants) {
    const deleteStmt = db.prepare('DELETE FROM eventParticipants WHERE eventId=@eventId');
    deleteStmt.run({ '@eventId': eventId });
    deleteStmt.free();

    if (!participants.length) {
      return;
    }

    const insertStmt = db.prepare(`INSERT INTO eventParticipants (eventId, riderId, riderNumber, horseId, level, classification, linkedRiderId)
      VALUES (@eventId, @riderId, @riderNumber, @horseId, @level, @classification, @linkedRiderId)`);
    for (const participant of participants) {
      insertStmt.run({
        '@eventId': eventId,
        '@riderId': participant.riderId,
        '@riderNumber': participant.riderNumber,
        '@horseId': participant.horseId,
        '@level': participant.level,
        '@classification': participant.classification,
        '@linkedRiderId': participant.linkedParticipantRiderId
      });
    }
    insertStmt.free();
  }

  function replaceEventPhase3Obstacles(eventId, obstacleIds) {
    const deleteStmt = db.prepare('DELETE FROM eventPhase3Obstacles WHERE eventId=@eventId');
    deleteStmt.run({ '@eventId': eventId });
    deleteStmt.free();

    if (!obstacleIds.length) {
      return;
    }

    const insertStmt = db.prepare(`INSERT INTO eventPhase3Obstacles (eventId, obstacleId)
      VALUES (@eventId, @obstacleId)`);
    for (const obstacleId of obstacleIds) {
      insertStmt.run({
        '@eventId': eventId,
        '@obstacleId': obstacleId
      });
    }
    insertStmt.free();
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
    },
    getAllEvents: () => {
      const stmt = db.prepare('SELECT * FROM events ORDER BY dateOfEvent DESC, id DESC');
      const events = [];
      while (stmt.step()) {
        const row = stmt.getAsObject();
        const id = Number(row.id);
        events.push({
          id,
          name: String(row.name ?? ''),
          eventDescription: String(row.eventDescription ?? ''),
          eventStartDate: String(row.eventStartDate ?? row.dateOfEvent ?? ''),
          eventEndDate: String(row.eventEndDate ?? row.eventStartDate ?? row.dateOfEvent ?? ''),
          dateOfEvent: String(row.dateOfEvent ?? ''),
          locationText: String(row.locationText ?? ''),
          locationMapLink: String(row.locationMapLink ?? ''),
          eventLogo: String(row.eventLogo ?? ''),
          levels: parseLevels(String(row.levels ?? '[]')),
          phases: parsePhases(String(row.phases ?? '[]')),
          participants: getEventParticipants(id),
          phase3ObstacleIds: getEventPhase3ObstacleIds(id)
        });
      }
      stmt.free();
      return events;
    },
    getEventById: (id) => {
      const eventId = Number(id);
      if (!Number.isInteger(eventId)) {
        return null;
      }
      return getEventByIdInternal(eventId);
    },
    addEvent: (event) => {
      const valid = validateEvent(event, false);

      const insertStmt = db.prepare(`INSERT INTO events (name, eventDescription, eventStartDate, eventEndDate, dateOfEvent, locationText, locationMapLink, type, eventLogo, levels, ptvCourseTimingsJson, phases)
        VALUES (@name, @eventDescription, @eventStartDate, @eventEndDate, @dateOfEvent, @locationText, @locationMapLink, @type, @eventLogo, @levels, @ptvCourseTimingsJson, @phases)`);
      insertStmt.run({
        '@name': valid.name,
        '@eventDescription': valid.eventDescription,
        '@eventStartDate': valid.eventStartDate,
        '@eventEndDate': valid.eventEndDate,
        '@dateOfEvent': valid.dateOfEvent,
        '@locationText': valid.locationText,
        '@locationMapLink': valid.locationMapLink,
        '@type': '',
        '@eventLogo': valid.eventLogo,
        '@levels': JSON.stringify(valid.levels),
        '@ptvCourseTimingsJson': JSON.stringify(valid.ptvCourseTimings),
        '@phases': JSON.stringify(valid.phases)
      });
      insertStmt.free();

      const result = db.exec('SELECT last_insert_rowid() AS id');
      const eventId = Number(result[0]?.values?.[0]?.[0]);

      replaceEventParticipants(eventId, valid.participants);
      replaceEventPhase3Obstacles(eventId, valid.phase3ObstacleIds);
      save();
      return getEventByIdInternal(eventId);
    },
    updateEvent: (event) => {
      const valid = validateEvent(event, true);
      const existing = getEventByIdInternal(valid.id);
      if (!existing) {
        throw new Error('Event not found');
      }

      const updateStmt = db.prepare(`UPDATE events
        SET name=@name, eventDescription=@eventDescription, eventStartDate=@eventStartDate,
            eventEndDate=@eventEndDate, dateOfEvent=@dateOfEvent,
            locationText=@locationText, locationMapLink=@locationMapLink, type=@type,
            eventLogo=@eventLogo, levels=@levels, ptvCourseTimingsJson=@ptvCourseTimingsJson, phases=@phases
        WHERE id=@id`);
      updateStmt.run({
        '@id': valid.id,
        '@name': valid.name,
        '@eventDescription': valid.eventDescription,
        '@eventStartDate': valid.eventStartDate,
        '@eventEndDate': valid.eventEndDate,
        '@dateOfEvent': valid.dateOfEvent,
        '@locationText': valid.locationText,
        '@locationMapLink': valid.locationMapLink,
        '@type': '',
        '@eventLogo': valid.eventLogo,
        '@levels': JSON.stringify(valid.levels),
        '@ptvCourseTimingsJson': JSON.stringify(valid.ptvCourseTimings),
        '@phases': JSON.stringify(valid.phases)
      });
      updateStmt.free();

      replaceEventParticipants(valid.id, valid.participants);
      replaceEventPhase3Obstacles(valid.id, valid.phase3ObstacleIds);
      save();
      return getEventByIdInternal(valid.id);
    },
    deleteEvent: (id) => {
      const eventId = Number(id);
      const childParticipantsStmt = db.prepare('DELETE FROM eventParticipants WHERE eventId=@eventId');
      childParticipantsStmt.run({ '@eventId': eventId });
      childParticipantsStmt.free();

      const childObstaclesStmt = db.prepare('DELETE FROM eventPhase3Obstacles WHERE eventId=@eventId');
      childObstaclesStmt.run({ '@eventId': eventId });
      childObstaclesStmt.free();

      const childScoresStmt = db.prepare('DELETE FROM eventPtvScores WHERE eventId=@eventId');
      childScoresStmt.run({ '@eventId': eventId });
      childScoresStmt.free();

      const childTimingsStmt = db.prepare('DELETE FROM eventPtvTimings WHERE eventId=@eventId');
      childTimingsStmt.run({ '@eventId': eventId });
      childTimingsStmt.free();

      const eventStmt = db.prepare('DELETE FROM events WHERE id=@id');
      eventStmt.run({ '@id': eventId });
      eventStmt.free();

      save();
      return { id: eventId };
    },
    getEventPtvScores: (eventId) => {
      const id = Number(eventId);
      if (!Number.isInteger(id) || id < 1) {
        return [];
      }
      return getEventPtvScoresInternal(id);
    },
    saveEventPtvScores: (payload) => {
      return saveEventPtvScoresInternal(payload);
    },
    getEventPtvTimings: (eventId) => {
      const id = Number(eventId);
      if (!Number.isInteger(id) || id < 1) {
        return [];
      }
      return getEventPtvTimingsInternal(id);
    },
    saveEventPtvTimings: (payload) => {
      return saveEventPtvTimingsInternal(payload);
    }
  };
}

module.exports = { createDatabase };