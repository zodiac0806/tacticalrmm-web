# tacticalrmm-web（zodiac0806 fork）

回覆一律用繁體中文。

## 目的
- fork 自 amidaware/tacticalrmm-web，以未合併的上游 PR #65（vue-i18n 9，en-US／pt-BR）為底（保留原作者 commit），加上 zh-TW 繁體中文（台灣）。
- 基準等同 web v0.101.65（Tactical RMM 1.6.1）。部署在公司 Tactical 伺服器的另一個測試網址，與正式前端分開。

## 規則
- **只改前端**：不採用後端 `User.language`；語言只存瀏覽器 localStorage `trmm_locale`（`src/i18n/index.ts`）。後端沒有 `language` 欄位時 `syncUserLocale` 不得洗掉本機選擇。
- **絕不 push 或開 PR 到 amidaware 上游**；PR 一律 `gh pr create --repo zodiac0806/tacticalrmm-web`。
- 翻譯放 `src/i18n/locales/zh-TW/<namespace>.json`；key 與結構不動，術語照 `docs/zh-TW-glossary.md`。placeholder、`|` 複數、`@:` 連結、HTML 標籤原樣保留。
- **介面只提供 en-US／zh-TW**：pt-BR 檔案留在 repo 方便 rebase 上游，但 `src/i18n/index.ts` 不載入、`scripts/check-i18n.mjs` 的 `EXCLUDED` 不檢查；新 key 不必補 pt-BR。
- 不移除或繞過授權／贊助相關功能（`src/ee` 只翻譯不動邏輯）。

## 驗證（`.claude/check.json`）
- fast：`npm run lint -- --max-warnings=0`、`npm run check:i18n`
- full：fast ＋ `npx quasar build`
- `node scripts/check-i18n.mjs --locale zh-TW` 可只檢查單一語系。

## 上游升級流程
- `.github/workflows/upstream-watch.yml` 每天比對上游 `amidaware/tacticalrmm-web` 最新 release 與本 repo 最新 `v<基準>-zhtw.<n>` tag；上游較新就在 runner 上試合併（不 push），開 issue「上游前端 <新版> 已發布，繁中版需要升級」，內附 compare 連結、衝突檔、缺漏 key 與疑似未走 `$t` 的新字串。權限只有 `contents: read`、`issues: write`，用內建 `GITHUB_TOKEN`。
- 收到 issue 後：`git fetch upstream tag <新版>` → merge／rebase 解衝突 → 補 en-US／zh-TW 新字串（`node scripts/check-i18n.mjs --report --diff-base <合併前 sha>` 可列清單）→ full 檢查 → PR 到 `zodiac0806/tacticalrmm-web` → 打 tag `v<新版>-zhtw.1` → 在 .195 執行 `zhtw-site.sh --tag v<新版>-zhtw.1`。
- 邏輯在 `scripts/upstream-watch.mjs`，測試 `npm run test:scripts`。fork 的排程 workflow 在 repo 60 天無活動後會被 GitHub 停用，需到 Actions 頁手動重新啟用。
