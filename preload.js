const { contextBridge, ipcRenderer } = require('electron');

// Safely expose API to rendering process
contextBridge.exposeInMainWorld('electronAPI', {
  // Clipboard operations
  copyToClipboard: (emoji) => ipcRenderer.invoke('copy-to-clipboard', emoji),
  
  // Recently used
  getRecentEmojis: () => ipcRenderer.invoke('get-recent-emojis'),
  addToRecent: (emoji) => ipcRenderer.invoke('add-to-recent', emoji),
  
  // Collect
  getFavorites: () => ipcRenderer.invoke('get-favorites'),
  toggleFavorite: (emoji) => ipcRenderer.invoke('toggle-favorite', emoji),
  
  // Window control
  closeWindow: () => ipcRenderer.send('close-window'),
  minimizeWindow: () => ipcRenderer.send('minimize-window'),
  
  // Database operations（Use unified interface）
  searchEmojis: (query, category, limit) => 
    ipcRenderer.invoke('search-emojis', { query, category, limit }),
    
  getCategories: () => ipcRenderer.invoke('get-categories'),
  getEmojiCount: () => ipcRenderer.invoke('get-emoji-count'),
  getEmojisByCategory: (category, page, pageSize) => 
    ipcRenderer.invoke('get-emojis-by-category', { category, page, pageSize }),
  getAllEmojis: (page, pageSize) => 
    ipcRenderer.invoke('get-all-emojis', { page, pageSize }),
  getDatabaseInfo: () => ipcRenderer.invoke('get-database-info'),
  
  // Database management（New）
  databaseInit: (useSampleData) => ipcRenderer.invoke('database:init', useSampleData),
  databaseUpdate: () => ipcRenderer.invoke('database:update'),
  databaseCheckUpdates: () => ipcRenderer.invoke('database:check-updates'),
  databaseGetInfo: () => ipcRenderer.invoke('database:get-info'),
  
  // Update event listener
  onUpdateProgress: (callback) => {
    ipcRenderer.on('database:update-progress', callback);
    return () => ipcRenderer.removeListener('database:update-progress', callback);
  },
  
  // Settings
  getSettings: () => ipcRenderer.invoke('get-settings'),
  updateSettings: (settings) => ipcRenderer.invoke('update-settings', settings)
});