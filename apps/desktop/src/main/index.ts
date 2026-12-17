import { app, BrowserWindow, ipcMain } from 'electron';
import { join } from 'path';
import { detectInstalledGames } from './detect';

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.webContents.openDevTools({ mode: 'detach' });
  void win.loadFile(join(__dirname, '../renderer/index.html'));
}

ipcMain.handle('games:detect', () => detectInstalledGames());

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
