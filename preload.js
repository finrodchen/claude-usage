const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
	onUsageUpdate: (callback) => {
		ipcRenderer.on('usage-update', (_event, data) => callback(data));
	},
	closeApp: () => ipcRenderer.send('close-app'),
	hideWindow: () => ipcRenderer.send('hide-window'),
	refresh: () => ipcRenderer.send('refresh-request'),
});
