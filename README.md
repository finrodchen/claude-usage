# Claude Usage Widget

A small, always-on-top desktop widget for Windows that shows your **real-time Claude Code usage** — current 5-hour billing block cost, token burn rate, and today's total — parsed directly from your local Claude Code session logs.

Built with Electron + [ccusage](https://github.com/ccusage/ccusage).

## Features

- Frameless, draggable, always-on-top mini window (remembers position between launches)
- Live-updating current billing block: estimated cost, burn rate ($/hr), tokens used, time remaining, progress bar
- Today's total estimated cost
- System tray icon (refresh, show/hide, quit)
- Runs entirely offline against your local `~/.claude` session data — nothing is uploaded anywhere

## Screenshot

![Claude Usage Widget screenshot](screenshot.png)

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+) installed and available on your `PATH`
- Windows (primary target — see [Platform notes](#platform-notes) below for macOS/Linux)
- An existing Claude Code usage history at `~/.claude` (i.e. you've used Claude Code at least once)

## Install & Run

```bash
git clone https://github.com/finrodchen/claude-usage.git
cd claude-usage
npm install
npm start
```

The widget will appear near the top-right corner of your primary display. Drag the title bar to reposition it — the position is saved automatically.

## Auto-start on login (Windows)

Create a shortcut to `start.vbs` (a silent launcher, no console window) inside your Startup folder:

```powershell
$startupFolder = [Environment]::GetFolderPath('Startup')
$shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut("$startupFolder\Claude Usage.lnk")
$shortcut.TargetPath = "<full path to this project>\start.vbs"
$shortcut.WorkingDirectory = "<full path to this project>"
$shortcut.Save()
```

To remove auto-start, delete that `.lnk` file from the Startup folder (`shell:startup`).

## How it works

- The Electron main process ([main.js](main.js)) polls every 30 seconds by spawning `node ccusage blocks --active --json` and `node ccusage daily --json` as child processes.
- `ccusage` parses your local Claude Code JSONL transcripts under `~/.claude/projects/**` and computes token counts and estimated cost using published Anthropic API pricing.
- Results are pushed to the renderer over IPC (`preload.js` exposes a minimal, context-isolated API — no Node integration in the renderer).
- Window position and preferences persist via `electron-store` (stored in your OS user-data folder, never in the repo).

## Important: this is an estimate, not your official plan quota

The numbers shown here are **not** the same as the percentage shown in Claude's official app under "Plan usage limits." That percentage comes from Anthropic's server-side account quota tracking (specific to your subscription plan's 5-hour/weekly limits), which isn't exposed through any public API.

This widget instead reconstructs an approximate dollar cost from your local logs using public per-token API pricing — useful as a relative/trend indicator (how much you're burning right now, today's total), but it will **not** match the official quota percentage, and isn't intended to.

## Troubleshooting

- **Widget disappears / "keeps crashing"**: check [`widget.log`](main.js) (created next to `main.js` at runtime) for `render-process-gone`, `child-process-gone`, or uncaught exceptions. If you have aggressive antivirus/EDR software, note that this app deliberately spawns the *system* `node` binary (not Electron re-launching itself with a hidden flag) to run `ccusage`, specifically because the latter pattern can trip heuristic malware detection.
- **"No active session"**: shown when there's no Claude Code activity within the current 5-hour block — this is expected when you're not actively using Claude Code.
- **Numbers look off vs. the official app**: see [above](#important-this-is-an-estimate-not-your-official-plan-quota) — expected, different data sources.

## Platform notes

Developed and tested on Windows. The core Electron app (`main.js`, `index.html`, etc.) is cross-platform, but:
- `start.vbs` (silent launcher) is Windows-only. On macOS/Linux, just use `npm start`, or wrap it in a `.desktop` file / `launchd` plist for auto-start.
- Tray icon behavior and always-on-top window levels may need tweaking per platform.

Contributions to improve macOS/Linux support are welcome.

## Privacy

All usage data stays local — `ccusage` reads only your own `~/.claude` session logs on disk. No usage data is sent to any server by this widget. (`ccusage` itself may fetch public model pricing tables over the network unless run with `--offline`; no personal data is included in that request. See `ccusage`'s own documentation for details.)

## License

[MIT](LICENSE)
