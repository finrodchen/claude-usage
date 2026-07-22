# Claude 用量小工具 (Claude Usage Widget)

[![CI](https://github.com/finrodchen/claude-usage/actions/workflows/ci.yml/badge.svg)](https://github.com/finrodchen/claude-usage/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-brightgreen)](https://nodejs.org/)
[![Platform: Windows](https://img.shields.io/badge/platform-Windows-0078D6)](#平台限制)

一個常駐桌面、無邊框、最上層顯示的小工具，即時顯示你的 **Claude Code 用量** — 目前 5 小時計費區間的估算費用、token 燃燒率、今日總費用，資料直接從本機的 Claude Code session 紀錄解析而來。

使用 Electron + [ccusage](https://github.com/ccusage/ccusage) 打造。

## 功能特色

- 無邊框、可拖曳、常駐最上層的小視窗（會記住上次的位置）
- 即時更新目前計費區間：估算費用、燃燒率（$/hr）、token 用量、剩餘時間、進度條
- 今日估算總費用
- 系統匣（tray）圖示：重新整理、顯示/隱藏、結束
- 完全離線運作，只讀取本機 `~/.claude` 的 session 資料，不會上傳任何東西

## 畫面截圖

![Claude 用量小工具截圖](screenshot.png)

## 事前準備

- 已安裝 [Node.js](https://nodejs.org/)（v18 以上）並加入系統 `PATH`
- Windows 系統（主要開發/測試平台，macOS/Linux 請見下方[平台限制](#平台限制)）
- 本機已經有 Claude Code 的使用紀錄（`~/.claude`，也就是你至少用過一次 Claude Code）

## 安裝與執行

```bash
git clone https://github.com/finrodchen/claude-usage.git
cd claude-usage
npm install
npm start
```

啟動後小工具會出現在主螢幕右上角附近，拖曳標題列可以移動位置，位置會自動記住。

## 設定開機自動啟動（Windows）

在「啟動」資料夾建立一個指向 `start.vbs` 的捷徑（靜默啟動，不會跳出黑色終端機視窗）：

```powershell
$startupFolder = [Environment]::GetFolderPath('Startup')
$shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut("$startupFolder\Claude 用量.lnk")
$shortcut.TargetPath = "<這個專案的完整路徑>\start.vbs"
$shortcut.WorkingDirectory = "<這個專案的完整路徑>"
$shortcut.Save()
```

要取消開機自動啟動，直接刪除「啟動」資料夾（在檔案總管網址列輸入 `shell:startup`）裡的這個 `.lnk` 檔即可。

## 運作原理

- Electron 主行程（[main.js](main.js)）每 30 秒會產生子行程執行 `node ccusage blocks --active --json` 與 `node ccusage daily --json`。
- `ccusage` 會解析你本機 `~/.claude/projects/**` 底下的 Claude Code JSONL 對話紀錄，用 Anthropic 官方公開的 API 定價換算出 token 數與估算費用。
- 結果透過 IPC 傳給 renderer（`preload.js` 只透過 context isolation 暴露最小必要的 API，renderer 端沒有 Node 存取權限）。
- 視窗位置等偏好設定透過 `electron-store` 存在你的作業系統使用者資料夾，不會進到這個 repo 裡。

## 重要：這是估算值，不是你官方帳戶的真實額度

這裡顯示的數字，**跟 Claude 官方 App 裡「Plan usage limits」顯示的百分比是不同的東西**。官方百分比來自 Anthropic 伺服器端針對你訂閱方案（5 小時 / 每週額度）的內部帳戶追蹤，沒有對外公開的 API 可以查詢。

這個小工具做的是：從你本機的對話紀錄反推 token 數，再套用「公開 API 定價表」換算出一個估算金額 — 適合拿來看「現在燒錢/燒 token 的速度」、「今天大概花了多少」這種相對趨勢指標，但**不會**、也不打算跟官方額度百分比一致。

## 疑難排解

- **小工具一直消失 / 一直當機**：檢查同層目錄下執行時產生的 `widget.log`（跟 `main.js` 同一層），看有沒有 `render-process-gone`、`child-process-gone` 或未捕捉的例外。如果你的防毒/EDR 軟體比較敏感，這裡特別說明：這個程式刻意用「系統本身的 `node`」去執行 `ccusage`，而不是讓 Electron 用隱藏參數重啟自己 — 後者這種模式很容易被防毒軟體的行為偵測誤判成惡意行為。
- **顯示「目前沒有作用中的 session」**：代表目前 5 小時區間內沒有 Claude Code 活動，這是正常現象。
- **數字跟官方 App 對不起來**：請見[上一節](#重要這是估算值不是你官方帳戶的真實額度)，這是預期中的，因為資料來源完全不同。

## 平台限制

這個專案主要在 Windows 上開發與測試。核心 Electron 程式（`main.js`、`index.html` 等）本身是跨平台的，但：

- `start.vbs`（靜默啟動器）僅限 Windows。macOS/Linux 請直接用 `npm start`，或自行包成 `.desktop` 檔 / `launchd` plist 來做開機啟動。
- 系統匣圖示行為與視窗最上層層級（always-on-top level）在不同平台可能需要微調。

歡迎協助改善 macOS/Linux 的相容性。

## 隱私

所有用量資料都留在本機 — `ccusage` 只會讀取你自己電腦上的 `~/.claude` session 紀錄。這個小工具本身不會把任何用量資料送到任何伺服器。（`ccusage` 本身在非 `--offline` 模式下可能會連網抓取公開的模型定價表，但這個請求不包含任何個人資料，詳情請參考 `ccusage` 自己的文件。）

## 授權

[MIT](LICENSE)
