const { app, BrowserWindow, ipcMain, clipboard, Tray, nativeImage, Menu, globalShortcut } = require('electron');
const path = require('path');
const Store = require('electron-store');
const dbManager = require('./src/database');
// Configuration storage
const store = new Store();

let mainWindow;
let tray = null;

function setupDatabaseIPC() {
    
    // Initialize database
    ipcMain.handle('database:init', async (event, useSampleData = true) => {
        return await dbManager.initDatabase(useSampleData);
    });
    
    // Check for updates - There is only one definition
    ipcMain.handle('database:check-updates', async () => {
        return await dbManager.checkForUpdates();
    });
    
    // Update database
    ipcMain.handle('database:update', async (event) => {
        const progressCallback = (message, progress) => {
            mainWindow.webContents.send('database:update-progress', {
                message,
                progress
            });
        };
        
        return await dbManager.updateDatabase(progressCallback);
    });
    
    // Get database information
    ipcMain.handle('database:get-info', async () => {
        const db = await dbManager.getDatabase();
        const count = await dbManager.getEmojiCount(db);
        const categories = await dbManager.getCategoryCount(db);
        db.close();
        
        return { total: count, categories };
    });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    minWidth: 600,
    minHeight: 400,
    frame: true, // Use system borders
    transparent: false, // Turn off transparency
    alwaysOnTop: store.get('alwaysOnTop', false),
    icon: nativeImage.createFromPath(path.join(__dirname, 'icons', 'icon256.png')),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false, // Must be false
      contextIsolation: true, // Must be true
      enableRemoteModule: false,
      sandbox: false, // Temporarily set to false Avoid compatibility issues
      worldSafeExecuteJavaScript: true // add this
    }
  });

  // Load main page
  mainWindow.loadFile('src/index.html');

  // development tools
  // mainWindow.webContents.openDevTools();

  // window events
  /*
  mainWindow.on('blur', () => {
    if (!store.get('keepVisible', false)) {
      mainWindow.hide();
    }
  });
  */
  // Register global shortcut keys
  if (store.get('globalShortcut', true)) {
    globalShortcut.register('CommandOrControl+Shift+E', () => {
      toggleWindow();
    });
  }
}

// Create system tray
function createTray() {
  tray = new Tray(path.join(__dirname, 'icons', 'icon48.png'));
  
  const contextMenu = Menu.buildFromTemplate([
    { 
      label: 'Open Emoji Picker', 
      click: () => showWindow()
    },
    { 
      label: 'Always on top', 
      type: 'checkbox',
      checked: store.get('alwaysOnTop', false),
      click: (item) => {
        store.set('alwaysOnTop', item.checked);
        mainWindow.setAlwaysOnTop(item.checked);
      }
    },
    { 
      label: 'remain visible', 
      type: 'checkbox',
      checked: store.get('keepVisible', false),
      click: (item) => store.set('keepVisible', item.checked)
    },
    { type: 'separator' },
    { 
      label: 'Check for updates...', 
      click: () => checkForUpdates()
    },
    { type: 'separator' },
    { 
      label: 'quit', 
      role: 'quit'
    }
  ]);

  tray.setToolTip('Emoji Picker Pro');
  tray.setContextMenu(contextMenu);
  
  // Click on the tray icon to display/Hide window
  tray.on('click', () => toggleWindow());
}

// window control function
function toggleWindow() {
  if (mainWindow.isVisible()) {
    mainWindow.hide();
  } else {
    showWindow();
  }
}

function showWindow() {
  mainWindow.show();
  mainWindow.focus();
  // Displayed in the center of the screen
  const { screen } = require('electron');
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;
  const winSize = mainWindow.getSize();
  mainWindow.setPosition(
    Math.round((width - winSize[0]) / 2),
    Math.round((height - winSize[1]) / 2)
  );
}

// IPC Communication processing
ipcMain.handle('copy-to-clipboard', (event, emoji) => {
  clipboard.writeText(emoji);
  return true;
});

ipcMain.handle('get-recent-emojis', () => {
  return store.get('recentEmojis', []);
});

ipcMain.handle('add-to-recent', (event, emoji) => {
  const recent = store.get('recentEmojis', []);
  // Remove duplicates
  const filtered = recent.filter(e => e.char !== emoji.char);
  // add to beginning
  filtered.unshift(emoji);
  // keep recent30indivual
  const updated = filtered.slice(0, 30);
  store.set('recentEmojis', updated);
  return updated;
});

ipcMain.handle('get-favorites', () => {
  return store.get('favoriteEmojis', []);
});

ipcMain.handle('toggle-favorite', (event, emoji) => {
  const favorites = store.get('favoriteEmojis', []);
  const index = favorites.findIndex(f => f.char === emoji.char);
  
  if (index > -1) {
    favorites.splice(index, 1);
  } else {
    favorites.push(emoji);
  }
  
  store.set('favoriteEmojis', favorites);
  return favorites;
});

ipcMain.handle('get-categories', async () => {
    try {
        return await dbManager.getCategories();
    } catch (error) {
        console.error('Failed to obtain classification:', error);
        return [];
    }
});

ipcMain.handle('get-all-emojis', async (event, { page = 1, pageSize = 200 }) => {
    try {
        return await dbManager.getAllEmojis(page, pageSize);
    } catch (error) {
        console.error('Get all emoji fail:', error);
        return { emojis: [], total: 0 };
    }
});

ipcMain.handle('get-emojis-by-category', async (event, { category, page = 1, pageSize = 200 }) => {
    try {
        return await dbManager.getEmojisByCategory(category, page, pageSize);
    } catch (error) {
        console.error('Get category emoji fail:', error);
        return { emojis: [], total: 0 };
    }
});

ipcMain.handle('search-emojis', async (event, { query, category = 'all', limit = 200 }) => {
    try {
        return await dbManager.searchEmojis(query, { category, limit });
    } catch (error) {
        console.error('search emoji fail:', error);
        return { emojis: [], total: 0 };
    }
});

ipcMain.handle('get-emoji-count', async () => {
    try {
        return await dbManager.getEmojiCount();
    } catch (error) {
        console.error('Get emoji Total failed:', error);
        return 0;
    }
});

ipcMain.handle('get-database-info', async () => {
    try {
        return await dbManager.getDatabaseInfo();
    } catch (error) {
        console.error('Failed to obtain database information:', error);
        return { version: 'Unknown', total: 0, categories: 0, path: '' };
    }
});

// Application life cycle
app.whenReady().then(async () => {
    try {
        console.log('🔌 Initialize database connection...');
        await dbManager.connect();
        console.log('✅ Database connection ready');
    } catch (error) {
        console.error('❌ Database connection failed:', error);
    }
    
    createWindow();
    createTray();
    setupDatabaseIPC();
    // macOS special handling
    app.on('activate', function () {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

// Disconnect when app exits
app.on('before-quit', async () => {
    console.log('🔌 Close database connection...');
    try {
        await dbManager.disconnect();
        console.log('✅ Database connection closed');
    } catch (error) {
        console.error('Failed to close database connection:', error);
    }
});

// Quit the app when all windows are closed
app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

// Clean up global shortcut keys
app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});