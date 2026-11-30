// Editor window bridge: the page sees window.glDesktop and nothing else from Node.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('glDesktop', {
  isDesktop: true,
  info: () => ipcRenderer.invoke('app-info'),
  openOutput: () => ipcRenderer.invoke('open-output'),
  ndiStart: opts => ipcRenderer.invoke('ndi-start', opts),
  ndiStop: () => ipcRenderer.invoke('ndi-stop'),
  ndiStatus: () => ipcRenderer.invoke('ndi-status'),
  onNdiStatus: fn => {
    ipcRenderer.on('ndi-status', (e, s) => fn(s));
    ipcRenderer.invoke('ndi-status').then(fn);
  },
  onNdiStartRequest: fn => ipcRenderer.on('ndi-start-request', () => fn())
});
