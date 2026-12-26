# HKSI Paper 5 Quiz

HKSI Paper 5 練習網站，使用 GitHub Pages 發布。題目在瀏覽器直接載入，朋友打開網站連結即可作答；目前題庫包含 1,000 題。

## 本機模式

下載或 clone 此 repo，然後直接用瀏覽器開啟 `hksi_paper5_quiz_supabase.html`。完成紀錄和錯題會保存在該瀏覽器的 local storage，不需要登入或 Supabase。

## 前端簡繁顯示

頁面右上角及答題頁的「顯示語言」可以切換繁體中文及簡體中文。轉換只發生在瀏覽器顯示層，使用 OpenCC 將題目、選項、解析、題庫清單及介面文字即時轉換；`database/` 原始 JSON、題目 ID、答案及 Supabase 紀錄格式都不需要重建或修改。選擇會保存在目前瀏覽器；登入後會按帳戶分開保存偏好，下次開啟或切換帳戶會沿用最後設定。

## 發布到 GitHub Pages

1. 將此專案推送到 GitHub 上的 repo。
2. 在 repo 的 **Settings → Pages → Build and deployment**，將來源設為 **GitHub Actions**。
3. 到 **Actions** 頁面確認 `Deploy to GitHub Pages` 工作流程成功。
4. GitHub 會在 Pages 設定頁顯示可分享的網站網址。

每次推送到 `main` 分支都會重新發布。也可以在 Actions 頁面手動執行部署。

## 跨裝置同步（可選）

不設定 Supabase 時，刷題仍可使用；登入按鈕不會生效，資料只保存在目前瀏覽器。要啟用 Email 登入、雲端成績及錯題同步：

1. 建立 Supabase 專案，並在 SQL Editor 執行 `supabase/schema.sql`。
2. 編輯 `supabase/config.js`，填入 Project URL 和 anon/publishable key。此 key 是前端公開 key，資料安全依賴 SQL 中的 Row Level Security 政策；不可放入 service role key。
3. 在 Supabase Authentication 的 URL 設定中加入 GitHub Pages 網址作為 Site URL 和 Redirect URL。
4. 在 Authentication → Providers → Email，關閉 **Confirm email**。否則新帳戶會套用 `Confirm signup` 模板，寄出「Confirm your email address」連結，而不是 OTP。
5. 在 Authentication → Emails → Magic link or OTP，將郵件模板設定為只寄送一次性驗證碼。保留 `{{ .Token }}`，移除包含 `{{ .ConfirmationURL }}` 的 `<a href=...>` 段落；否則同一封郵件會同時出現驗證碼和登入連結。

網站也能處理誤收到的登入連結：點擊連結回到網站後會直接建立登入狀態。不過若要使用頁面上的「輸入驗證碼」流程，模板必須移除 `{{ .ConfirmationURL }}`。

請勿將任何 Supabase service role key 或其他伺服器密鑰放進此 repo。

## 題庫

`database/` 內保存原始 JSON 題庫，網站直接內嵌合併後的題目，以便 GitHub Pages 靜態發布。

題庫格式化及嵌入 HTML 的指令：

```text
node scripts/build-question-bank.mjs
```

腳本會讀取 `database/*.json`，支援舊有陣列格式及帶有 `questions`、選項物件的新格式，檢查題目 ID、答案及 A-D 選項，然後更新 `hksi_paper5_quiz_supabase.html`。新增或修改題目後重新執行一次即可。

## 題庫品質稽核與優化工具（Phase 1）

- **題庫品質稽核**（輸出 `docs/question-bank-audit-report.md` 與 `docs/distractor-rewrite-queue.json`）：
  ```text
  node scripts/audit-question-bank.mjs
  ```
- **標準化與均衡 A/B/C/D 答案分布**：
  ```text
  node scripts/normalize-paper5-bank.mjs
  ```
- **批次重寫干擾項（消除最長選項洩題偏差，需設定 `GEMINI_API_KEY`）**：
  ```text
  $env:GEMINI_API_KEY="YOUR_KEY"; node scripts/rewrite-distractors.mjs --limit=20
  ```

## 商業級多考科平台（Phase 2：`web/`）

`web/` 為針對 HKSI LE 8 大核心考卷（Paper 1 / 2 / 5 / 6 / 7 / 8 / 11 / 12）打造的 Next.js（App Router + TypeScript + Tailwind）商業化平台骨架，解決單頁 HTML 的盜題與收費限制：

1. **伺服器端防盜題判卷**：`/api/quiz/start` 動態洗牌題序與選項，絕不下發正解與解析至前端；提交答案經由 `/api/quiz/answer` 在伺服器判題；非付費用戶僅能存取每科 60 題免費樣本。
2. **1:1 仿真機考（CBE）**：依各科官方題數、時間與 70% 及格線計時模擬，交卷後自動產出各章節掌握度診斷。
3. **個人身份收款就緒**：內建 Lemon Squeezy Webhook（`/api/webhooks/lemonsqueezy`）、Stripe Webhook（`/api/webhooks/stripe`）及香港 0% 手續費 FPS 轉數快 / B2B 兌換碼通道（`/api/billing/redeem`，本機測試碼：`FPS-DEMO-HKSI`）。
4. **Supabase 商業 Migration 與多考科入庫**：
   - 在 Supabase SQL Editor 執行 `supabase/migrations/20261225_001_multi_exam_commercial.sql`。
   - 執行 `node scripts/seed-supabase.mjs --exam=hksi-p5 --dry-run` 檢查入庫資料，填入 `SUPABASE_URL` 與 `SUPABASE_SERVICE_ROLE_KEY` 後移除 `--dry-run` 即正式入庫。
5. **本機啟動商業版平台**：
   ```text
   cd web
   npm run dev
   ```
   完整系統 Review、10 萬用戶架構改造與推廣計劃請見 `docs/implementation_plan.md`。
