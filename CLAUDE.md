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
- fast：`npm run lint -- --max-warnings=0`、`npm run check:i18n`、`npm test`（Node ≥23.6）
- full：fast ＋ `npx quasar build`
- `node scripts/check-i18n.mjs --locale zh-TW` 可只檢查單一語系。
