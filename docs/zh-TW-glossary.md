# Tactical RMM 繁體中文（台灣）術語表

翻譯 `src/i18n/locales/en-US/*.json` → `src/i18n/locales/zh-TW/*.json` 時一律照這份表。表上沒有的詞：用台灣 Windows／Microsoft 繁中介面的慣用譯法；不確定時保留英文並在回報中列出。

## 不翻譯（原樣保留）
Tactical RMM、TRMM、MeshCentral、Mesh、NATS、RustDesk、Windows、Linux、macOS、PowerShell、Python、Bash、Nushell、Deno、WMI、Chocolatey、winget、SSO、OIDC、2FA、TOTP、API、API Key、URL、IP、MAC、DNS、SMTP、SMS、Twilio、Webhook、JSON、CSV、PDF、HTML、Markdown、Jinja、ID、UUID、CPU、RAM、GPU、SID、UAC、BIOS、OS、UTC、N/A、cron。
- 檔名、路徑、程式碼、指令、設定鍵、環境變數一律不譯。

## 核心名詞
| English | 繁中 |
|---|---|
| Agent / Agents | 代理程式 |
| Client / Clients | 用戶端 |
| Site / Sites | 站點 |
| Dashboard | 儀表板 |
| Check / Checks | 檢查 |
| Automated Task / Task | 自動化工作／工作 |
| Automation Policy / Policies | 自動化原則 |
| Automation Manager | 自動化管理員 |
| Alert / Alerts | 警示 |
| Alert Template | 警示範本 |
| Script / Scripts | 指令碼 |
| Script Manager | 指令碼管理員 |
| Script Snippet | 指令碼片段 |
| Patch / Patches | 修補程式 |
| Windows Update(s) | Windows Update |
| Software | 軟體 |
| Service(s) | 服務 |
| Process(es) | 處理程序 |
| Event Log | 事件記錄檔 |
| Audit Log | 稽核記錄 |
| Debug Log | 偵錯記錄 |
| History | 歷程記錄 |
| Notes | 備註 |
| Custom Field(s) | 自訂欄位 |
| Key Store | 金鑰儲存區 |
| Global Settings | 全域設定 |
| User Preferences | 使用者偏好設定 |
| User / Users | 使用者 |
| Role / Roles | 角色 |
| Permission(s) | 權限 |
| Server | 伺服器 |
| Workstation | 工作站 |
| Online / Offline / Overdue | 線上／離線／逾時 |
| Maintenance Mode | 維護模式 |
| Take Control | 遠端控制 |
| Remote Background | 遠端背景作業 |
| Terminal | 終端機 |
| File Browser | 檔案瀏覽器 |
| Run Command / Send Command | 執行命令／傳送命令 |
| Run Script | 執行指令碼 |
| Bulk Action | 批次動作 |
| Deployment(s) | 部署 |
| Installer | 安裝程式 |
| Uninstall | 解除安裝 |
| Reboot / Restart / Shutdown | 重新開機／重新啟動／關機 |
| Recover / Recovery | 復原 |
| Ping | Ping |
| Policy Overview | 原則概觀 |
| Exclusions | 排除項目 |
| Severity: Info / Warning / Error | 資訊／警告／錯誤 |
| Status: Passing / Failing | 正常／失敗 |
| Pending / Completed | 擱置中／已完成 |
| Schedule / Scheduled | 排程／已排程 |
| Interval | 間隔 |
| Timeout | 逾時 |
| Threshold | 閾值 |
| Disk Space | 磁碟空間 |
| Memory | 記憶體 |
| Report / Reporting | 報表 |
| Report Template | 報表範本 |
| Asset(s) | 資產 |
| Tag(s) | 標籤 |
| Webhook | Webhook |
| URL Action | URL 動作 |
| Email | 電子郵件 |
| Token | 權杖 |
| Session(s) | 工作階段 |
| Login / Log in / Log out | 登入／登入／登出 |
| Password | 密碼 |
| Username | 使用者名稱 |
| Version | 版本 |
| Monitoring | 監控 |
| Hostname | 主機名稱 |
| Last Seen / Last Response | 最後上線時間／最後回應 |
| Uptime | 開機時間 |
| Logged in User | 登入的使用者 |

## 常用動詞與按鈕
Add＝新增、Edit＝編輯、Delete＝刪除、Remove＝移除、Save＝儲存、Cancel＝取消、Close＝關閉、Submit＝送出、Apply＝套用、Confirm＝確認、Refresh＝重新整理、Search＝搜尋、Filter＝篩選、Export＝匯出、Import＝匯入、Download＝下載、Upload＝上傳、Copy＝複製、Clone/Duplicate＝複製、Enable/Disable＝啟用／停用、Enabled/Disabled＝已啟用／已停用、Yes/No＝是／否、OK＝確定、Back＝返回、Next＝下一步、Reset＝重設、Run＝執行、Test＝測試、Select＝選取、View＝檢視、Details＝詳細資料、Loading…＝載入中…、Success＝成功、Failed＝失敗、Are you sure…?＝確定要…嗎？

## 格式規則
1. JSON key 與結構完全不動，只改值。
2. `{name}`、`{count}`、`{0}` 等 placeholder 原樣保留（名稱不可改、不可漏）。
3. 複數用 `|` 分隔的訊息：保留同樣數量的段落（中文各段可相同，例 `1 個代理程式 | {n} 個代理程式`）。
4. `@:key`、`@.lower:key` 連結訊息原樣保留。
5. 字面的 `@`、`{`、`}`、`|`、`$` 照 vue-i18n 規則用 `{'@'}` 等方式跳脫（與 en-US 原檔同樣處理）。
6. HTML 標籤與屬性原樣保留。
7. 中文用全形標點（，。：；！？「」（）），與英文／數字之間加半形空格（例：`3 個代理程式`、`Windows 電腦`）。省略號用 `…`。
8. 句尾不加多餘空白；保留原字串前後的空白與換行（`\n`）。
9. 語氣：簡潔的介面用語，不用「您」以外的口語；確認訊息用「確定要…嗎？」。
