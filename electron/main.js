const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { createDatabase } = require('./database');

app.disableHardwareAcceleration();

let mainWindow;
let db;
let isDev = false;

// Check if running in dev mode
if (process.env.NODE_ENV === 'development' || process.argv.includes('--dev')) {
  isDev = true;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false
    }
  });

  const startUrl = isDev
    ? 'http://localhost:4200'
    : `file://${path.join(__dirname, '../dist/trec-scoring-2026/index.html')}`;

  mainWindow.loadURL(startUrl);

  const isDebug = process.argv.includes('--debug') || process.env.DEBUG === 'true';
  if (isDev && isDebug) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on('closed', function () {
    mainWindow = null;
  });
}

function wrapHandler(fn) {
  return async (...args) => {
    try {
      return await fn(...args);
    } catch (err) {
      console.error('IPC handler error', err);
      throw err;
    }
  };
}

app.on('ready', async () => {
  const dbPath = path.join(app.getPath('userData'), 'horses.db');
  db = await createDatabase(dbPath);
  createWindow();
});

ipcMain.handle('horse:getAll', wrapHandler(() => db.getAllHorses()));
ipcMain.handle('horse:add', wrapHandler((_, horse) => db.addHorse(horse)));
ipcMain.handle('horse:update', wrapHandler((_, horse) => db.updateHorse(horse)));
ipcMain.handle('horse:delete', wrapHandler((_, id) => db.deleteHorse(id)));
ipcMain.handle('rider:getAll', wrapHandler(() => db.getAllRiders()));
ipcMain.handle('rider:add', wrapHandler((_, rider) => db.addRider(rider)));
ipcMain.handle('rider:update', wrapHandler((_, rider) => db.updateRider(rider)));
ipcMain.handle('rider:delete', wrapHandler((_, id) => db.deleteRider(id)));
ipcMain.handle('obstacle:getAll', wrapHandler(() => db.getAllObstacles()));
ipcMain.handle('obstacle:add', wrapHandler((_, obstacle) => db.addObstacle(obstacle)));
ipcMain.handle('obstacle:update', wrapHandler((_, obstacle) => db.updateObstacle(obstacle)));
ipcMain.handle('obstacle:delete', wrapHandler((_, id) => db.deleteObstacle(id)));
ipcMain.handle('event:getAll', wrapHandler(() => db.getAllEvents()));
ipcMain.handle('event:getById', wrapHandler((_, id) => db.getEventById(id)));
ipcMain.handle('event:add', wrapHandler((_, event) => db.addEvent(event)));
ipcMain.handle('event:update', wrapHandler((_, event) => db.updateEvent(event)));
ipcMain.handle('event:delete', wrapHandler((_, id) => db.deleteEvent(id)));
ipcMain.handle('eventScore:getPtv', wrapHandler((_, eventId) => db.getEventPtvScores(eventId)));
ipcMain.handle('eventScore:savePtv', wrapHandler((_, payload) => db.saveEventPtvScores(payload)));
ipcMain.handle('eventTiming:getPtv', wrapHandler((_, eventId) => db.getEventPtvTimings(eventId)));
ipcMain.handle('eventTiming:savePtv', wrapHandler((_, payload) => db.saveEventPtvTimings(payload)));

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', function () {
  if (mainWindow === null) {
    createWindow();
  }
});
