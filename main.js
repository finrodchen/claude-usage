const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const Store = require('electron-store');

app.disableHardwareAcceleration();

const store = new Store();
const CCUSAGE_CLI = path.join(__dirname, 'node_modules', 'ccusage', 'src', 'cli.js');
const NODE_BIN = process.platform === 'win32' ? 'node.exe' : 'node';
const POLL_INTERVAL_MS = 30000;
const WINDOW_WIDTH = 300;
const WINDOW_HEIGHT = 230;
const LOG_FILE = path.join(__dirname, 'widget.log');

function log(...args) {
	const line = `[${new Date().toISOString()}] ${args.map((a) => (a instanceof Error ? a.stack : typeof a === 'object' ? JSON.stringify(a) : a)).join(' ')}\n`;
	try {
		fs.appendFileSync(LOG_FILE, line);
	} catch (_) {
		// ignore logging failures
	}
}

process.on('uncaughtException', (err) => {
	log('uncaughtException', err);
});
process.on('unhandledRejection', (reason) => {
	log('unhandledRejection', reason);
});

let win = null;
let tray = null;
let pollTimer = null;
let isPolling = false;

function runCcusage(args) {
	return new Promise((resolve, reject) => {
		execFile(
			NODE_BIN,
			[CCUSAGE_CLI, ...args],
			{
				maxBuffer: 10 * 1024 * 1024,
				timeout: 20000,
				windowsHide: true,
			},
			(err, stdout, stderr) => {
				if (err) {
					reject(new Error(stderr || err.message));
					return;
				}
				try {
					resolve(JSON.parse(stdout));
				} catch (parseErr) {
					reject(parseErr);
				}
			},
		);
	});
}

function todayDateStamp() {
	const now = new Date();
	const y = now.getFullYear();
	const m = String(now.getMonth() + 1).padStart(2, '0');
	const d = String(now.getDate()).padStart(2, '0');
	return `${y}${m}${d}`;
}

async function fetchUsage() {
	const result = { block: null, daily: null, error: null, fetchedAt: Date.now() };

	try {
		const blocksData = await runCcusage(['blocks', '--active', '--json']);
		result.block = blocksData.blocks && blocksData.blocks.length > 0 ? blocksData.blocks[0] : null;
	} catch (err) {
		result.error = err.message;
	}

	try {
		const dailyData = await runCcusage(['daily', '--json', '--since', todayDateStamp()]);
		result.daily = dailyData.totals || null;
	} catch (err) {
		if (!result.error) result.error = err.message;
	}

	return result;
}

async function poll() {
	if (!win || win.isDestroyed()) return;
	if (isPolling) {
		log('poll skipped: previous poll still running');
		return;
	}
	isPolling = true;
	try {
		const data = await fetchUsage();
		if (data.error) log('poll error', data.error);
		if (win && !win.isDestroyed()) win.webContents.send('usage-update', data);
	} catch (err) {
		log('poll threw', err);
	} finally {
		isPolling = false;
	}
}

function makeTrayIcon() {
	const size = 16;
	const buf = Buffer.alloc(size * size * 4);
	for (let i = 0; i < size * size; i++) {
		buf[i * 4] = 0xd9;
		buf[i * 4 + 1] = 0x77;
		buf[i * 4 + 2] = 0x57;
		buf[i * 4 + 3] = 0xff;
	}
	return nativeImage.createFromBuffer(buf, { width: size, height: size });
}

function createWindow() {
	const savedBounds = store.get('bounds');
	const { width: screenWidth } = screen.getPrimaryDisplay().workAreaSize;

	win = new BrowserWindow({
		width: WINDOW_WIDTH,
		height: WINDOW_HEIGHT,
		x: savedBounds ? savedBounds.x : screenWidth - WINDOW_WIDTH - 20,
		y: savedBounds ? savedBounds.y : 40,
		frame: false,
		transparent: true,
		resizable: false,
		alwaysOnTop: true,
		skipTaskbar: true,
		maximizable: false,
		minimizable: false,
		fullscreenable: false,
		show: false,
		webPreferences: {
			preload: path.join(__dirname, 'preload.js'),
			contextIsolation: true,
			nodeIntegration: false,
		},
	});

	win.setAlwaysOnTop(true, 'screen-saver');
	win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
	win.loadFile('index.html');

	win.once('ready-to-show', () => {
		win.show();
	});

	win.on('moved', () => {
		if (win) store.set('bounds', win.getBounds());
	});

	win.on('closed', () => {
		log('window closed');
		win = null;
	});

	win.on('unresponsive', () => log('window unresponsive'));
	win.on('responsive', () => log('window responsive again'));
	win.webContents.on('did-fail-load', (_e, errorCode, errorDescription) => {
		log('did-fail-load', errorCode, errorDescription);
	});
	win.webContents.on('render-process-gone', (_e, details) => {
		log('webContents render-process-gone', details);
	});
}

function createTray() {
	tray = new Tray(makeTrayIcon());
	const menu = Menu.buildFromTemplate([
		{ label: '立即重新整理', click: () => poll() },
		{
			label: '顯示 / 隱藏',
			click: () => {
				if (!win) return;
				if (win.isVisible()) win.hide();
				else win.show();
			},
		},
		{ type: 'separator' },
		{ label: '結束', click: () => app.quit() },
	]);
	tray.setToolTip('Claude 用量小工具');
	tray.setContextMenu(menu);
	tray.on('click', () => {
		if (!win) return;
		if (win.isVisible()) win.hide();
		else win.show();
	});
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
	app.quit();
} else {
	app.on('second-instance', () => {
		if (win) {
			if (!win.isVisible()) win.show();
			win.focus();
		}
	});

	app.whenReady().then(() => {
		log('app ready, creating window');
		createWindow();
		createTray();
		poll();
		pollTimer = setInterval(poll, POLL_INTERVAL_MS);
	});
}

app.on('window-all-closed', () => {
	// keep running in tray even if window is closed
});

app.on('before-quit', () => {
	log('before-quit');
	if (pollTimer) clearInterval(pollTimer);
});

app.on('render-process-gone', (_event, webContents, details) => {
	log('render-process-gone', details);
});

app.on('child-process-gone', (_event, details) => {
	log('child-process-gone', details);
});

app.on('gpu-process-crashed', (_event, killed) => {
	log('gpu-process-crashed killed=' + killed);
});

ipcMain.on('close-app', () => app.quit());
ipcMain.on('hide-window', () => {
	if (win) win.hide();
});
ipcMain.on('refresh-request', () => poll());
