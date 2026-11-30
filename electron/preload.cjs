/**
 * Electron Preload Script for Qayd
 * Exposes secure bridge to communicate with local filesystem and Linux OS
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,

  // Folders & Files
  getOfficeRoot: () => ipcRenderer.invoke('get-office-root'),
  openOfficeRoot: () => ipcRenderer.invoke('open-office-root'),
  openCaseFolder: (folderName) => ipcRenderer.invoke('open-case-folder', folderName),
  createCaseFolder: (caseCode, clientName, caseData) =>
    ipcRenderer.invoke('create-case-folder', caseCode, clientName, caseData),
  openLocalFolder: (folderPath) => ipcRenderer.invoke('open-local-folder', folderPath),
  selectDirectory: () => ipcRenderer.invoke('select-directory'),
  selectFile: (options) => ipcRenderer.invoke('select-file', options),
  printToPdf: (name) => ipcRenderer.invoke('print-to-pdf', name),
  getOfficeSettings: () => ipcRenderer.invoke('get-office-settings'),
  chooseOfficeRoot: () => ipcRenderer.invoke('choose-office-root'),
  saveDocument: (payload) => ipcRenderer.invoke('save-document', payload),
  openFile: (filePath) => ipcRenderer.invoke('open-file', filePath),
  writeBackup: (name, json) => ipcRenderer.invoke('write-backup', name, json)
});
