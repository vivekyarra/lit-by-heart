require('@smartspectra/node-sdk/preload');
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('lbh', { key: () => ipcRenderer.invoke('lbh:key') });
