# Quz 刷題系統深度 Review、商業化改造藍圖與 10 萬用戶推廣計劃（v1.1）

> **更新紀錄（2026-12-25）**
> - 確認首波考科鎖定 **HKSI LE 8 大核心試卷：Paper 1 / 2 / 5 / 6 / 7 / 8 / 11 / 12**（完整涵蓋 Type 1/4 證券、Type 6 機構融資、Type 9 資產管理掛牌路徑）。
> - 新增「**無香港公司主體之個人身份收款合規三步走**」（Lemon Squeezy / Stripe HK 個人帳戶 ＋ FPS/PayMe 兌換碼 → 獨資 BR → 有限公司）。
> - 確認採行「依官方考綱與公開法例 AI 輔助原創生成 ＋ 自動化品質 CI ＋ 持牌人抽檢審校」的題庫生產線。

---

## 目標概述（Goal Description）

本計劃書針對現有測試版刷題工具 **HKSI Paper 5 Quiz**（`hksi_paper5_quiz_supabase.html`、`supabase/schema.sql`、`scripts/build-question-bank.mjs` 與 `database/` 下 1,000 題題庫）進行全方位體檢，並提出一套**「首波攻佔 HKSI 8 大核心卷 → 延伸至香港全金融/保險與跨境證照達 10 萬用戶」**的技術改造與商業推廣執行藍圖。

### 10 萬用戶的兩階段市場版圖（官方真實數據）
- **首波陣地（HKSI LE 8 大卷，高客單價＋高毛利先贏現金流）**：
  - 根據香港證監會（SFC）2024–25 年報，全港 SFC 持牌總人數約 **48,825 人**（持牌法團 3,356 間）；HKSI LE 2024/25 全科總報考人次約 **29,858 人次**。
  - 首波上齊 **Paper 1/2/5/6/7/8/11/12**，涵蓋 **Type 1/4（證券）、Type 6（機構融資）、Type 9（資產管理）** 三大香港最高薪金融牌照；官方重考費高達 HK\$1,800–2,000/次，考生付費意願極強，首 12 個月可先建立 15,000–25,000 精準高價值用戶與穩定現金流。
- **破 10 萬用戶必經延伸（第二波擴張）**：
  - 單靠 HKSI 單年報考人次上限約 3 萬，在 HKSI 8 科跑通商業模式後，用同一套多考科引擎橫向複用到 **IIQE 保險卷 1/2/3/5（IA 持牌中介 118,406 人）＋ MPF ＋ 新加坡 CMFAS ＋ CFA L1/ESG** 與 B2B 機構培訓，即可將潛在客群（TAM）擴大至 50 萬–100 萬人，順暢衝刺 **100,000 用戶**。

### 首波 HKSI LE 8 大考科官方規格與組合路徑

| 考卷代碼 | 官方名稱 | 類別 | 正式題數 | 時限 | 及格線 | 對應牌照組合 |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **Paper 1** | 證券及期貨規例基礎（Fundamentals of Securities and Futures Regulation） | 法規（必考） | 60 題 | 90 分鐘 | 70% | 所有牌照核心必考（最大流量入口） |
| **Paper 2** | 證券規例（Regulation of Securities） | 法規 | 40 題 | 60 分鐘 | 70% | Type 1/4 負責人員（RO）必考 |
| **Paper 5** | 機構融資規例（Regulation of Corporate Finance） | 法規 | 40 題 | 60 分鐘 | 70% | Type 6 機構融資 RO 必考（現已有 1,000 題） |
| **Paper 6** | 資產管理規例（Regulation of Asset Management） | 法規 | 40 題 | 60 分鐘 | 70% | Type 9 資產管理 RO 必考 |
| **Paper 7** | 金融市場（Financial Markets） | 實務 | 60 題 | 90 分鐘 | 70% | Type 1/4/6/9 代表基礎必考 |
| **Paper 8** | 證券（Securities） | 實務 | 40 題 | 60 分鐘 | 70% | Type 1/4 代表（1+7+8 經典套餐） |
| **Paper 11** | 機構融資（Corporate Finance） | 實務 | 40 題 | 90 分鐘 | 70% | Type 6 投行代表（1+7+11 / 5+11 套餐） |
| **Paper 12** | 資產管理（Asset Management） | 實務 | 40 題 | 60 分鐘 | 70% | Type 9 基金代表（1+7+12 / 6+12 套餐） |

---

## 第一部分：現有系統深度 Review（體檢報告）

### 1. 現有 MVP 優勢（保留）
- **零門檻體驗**：免登入即可立即刷題，首訪流失率低。
- **基礎學習閉環完整**：隨機抽題、錯題本、標記題目、暫停續做、即時解析與出處引用。
- **簡繁雙語切入點極佳**：同時服務香港本地考生與高才通（TTPS）/ IANG / 港漂金融從業者。
- **基本資安意識**：Supabase 表已啟用 RLS，前端未暴露 `service_role` key。

### 2. 致命問題清單（初始實測結果）

#### 🔴 致命級 A：Paper 5 原始 1,000 題存在嚴重 LLM 生成偏差
- **84.1% 正確答案是 B**：`B: 841 (84.1%)`、`A: 113 (11.3%)`、`C: 39 (3.9%)`、`D: 7 (0.7%)`，加上前端固定 A/B/C/D 不洗牌，考生盲猜 B 就能拿 **84.1 分**（遠超 70 分及格線）。
- **96.1% 正確答案是最長選項**：961/1,000 題正解字數明顯長於干擾項，且部分錯誤選項過於荒謬。即使洗牌選項，考生看字數也能猜中 96%，必須透過系統化批次重寫干擾項消除。
- **150 題缺少 `difficulty` 與 `reference`**：位於 `gemini-code-1791196470248.json`、`1791248960233.json`、`1791248983617.json`。
- **850 個零散 `subtopic`**：無法生成按官方考綱章節統計的弱點雷達圖。
- **缺英文版**：香港大量投行、外資券商與基金從業者以英文應考 HKSI，商業版必須支援繁/簡/英三語。

#### 🔴 致命級 B：商業化與防盜版死穴
- 整份 1,000 題（含答案與詳解）硬編碼在 1.15MB HTML 內，且 `.github/workflows/pages.yml` 將包含 `database/*.json` 的整個 repo 直接部署到公開的 GitHub Pages，任何人 1 秒即可搬空全題庫。
- 純前端判題（`sel.value === q.answer`），無任何伺服器端權益驗證（Entitlement Check），無法實施付費牆。

#### 🔴 致命級 C：現有程式碼與擴展性 Bug
1. **略過題目導致雲端寫入整批崩潰**：`supabase/schema.sql` 中 `quiz_answers.is_correct boolean not null` 與前端略過題傳 `null` 衝突。
2. **恢復作答後「重新放回再抽」失效**：`saveResume()` 未保存 `questionPool`。
3. **跨裝置與多帳戶資料錯亂**：`DONE_KEY` 未上雲；`logout()` 未清理本機快取；`ensureProfile()` 會用本機名稱覆蓋雲端名稱。
4. **資料庫缺少索引**：`quiz_attempts`、`quiz_answers` 無 `user_id`/`attempt_id`/`completed_at` 索引，10 萬用戶時會全表掃描拖垮 Postgres。
5. **前端效能瓶頸**：1.15MB HTML + 2MB OpenCC 字典；每次點擊都用 `TreeWalker` 全頁重掃轉繁簡；`renderLibrary()` 無分頁，刷滿 800 題手機直接卡死。
6. **基礎設施天花板**：Supabase Auth 內建 SMTP 僅限測試用途（每小時僅極少額度），上線當天登入就會失效；GitHub Pages 有 100GB/月軟性流量上限且不適合商業 SaaS。

---

## 第二部分：10 萬用戶商業級架構方案

### 1. 系統架構圖

```mermaid
flowchart TB
    subgraph Client["前端應用（Next.js App Router / PWA）"]
        Web["網頁版 + 手機 PWA<br/>(預編譯 繁 / 簡 / 英 三語)"]
        SEO["公開 SEO 考點百科與試刷頁"]
    end

    subgraph Edge["邊緣網路與後端 API（Vercel / Cloudflare）"]
        CDN["Global CDN + WAF + Rate Limit"]
        API["Next.js Route Handlers / Edge API<br/>(動態洗牌發題 / 後端判題 / 權益驗證 / AI助教)"]
    end

    subgraph Core["核心資料與認證（Supabase Pro）"]
        Auth["Supabase Auth<br/>(Google / Apple / Email OTP)"]
        DB[("PostgreSQL + RLS<br/>(8大考科 / 答案隔離表 / SRS / 訂單權益)")]
        SMTP["Resend SMTP<br/>(高送達率驗證碼郵件)"]
    end

    subgraph Commerce["金流（個人起步 → 商業升級）"]
        MoR["Phase A 個人起步：<br/>Lemon Squeezy / Stripe HK 個人 + FPS/PayMe 兌換碼"]
        Corp["Phase B 獨資 BR / 有限公司：<br/>Stripe HK 商業 + Airwallex (AlipayHK/WeChat/FPS)"]
    end

    Web --> CDN --> API
    SEO --> CDN
    API --> Auth
    Auth --> SMTP
    API --> DB
    API --> MoR
    API --> Corp
    MoR -.->|"Webhook 冪等寫入 Entitlements"| API
    Corp -.->|"Webhook 冪等寫入 Entitlements"| API
```

### 2. 防盜題與多考科資料模型
- **題幹與正解嚴格分離**：`questions` 存題目與選項，`question_secrets` 存正確答案、詳解與法規出處；`question_secrets` 開啟 RLS 且**不建立任何前端讀取策略**，只能由伺服器端 `service_role` 讀取。
- **每次測驗動態發題 + 伺服器判題**：
  - `POST /api/quiz/start`：驗證用戶權益（免費版僅限 `is_free_sample = true` 的每科 60 題，付費版開放全庫），動態洗牌題目與 A/B/C/D 選項順序，寫入 `quiz_sessions`，僅回傳題幹與選項（**絕不下發答案與解析**）。
  - `POST /api/quiz/answer`：將作答選項送交後端比對，更新 SRS 間隔重複記憶狀態（`user_question_states`），僅在作答後回傳該題正解、詳解與法條出處。
- **預編譯三語（移除前端 2MB OpenCC）**：在題庫建置/匯入階段透過 OpenCC 自動產生繁體（HK）與簡體（CN）版本並同步支援英文欄位，首屏體積減少 85% 以上。

---

## 第三部分：無香港公司主體——個人身份收款與商業化方案

### 1. 香港個人身份收款三步走

| 階段 | 適用時機 | 推薦收款方案 | 所需文件與費用 | 優缺點與實務建議 |
| :--- | :--- | :--- | :--- | :--- |
| **Step 0：零公司快速驗證期** | 上線首 1–3 個月（驗證前 100 筆付費單） | **主力：Lemon Squeezy（個人帳戶 MoR）**<br>或 **Stripe HK（個人 / Individual 帳戶）**<br>＋ **輔助：PayMe / FPS 轉數快兌換碼** | 僅需 **香港身份證（HKID）＋ 個人銀行戶口**；零註冊費。<br>Lemon Squeezy 手續費約 `5% + US$0.50`；Stripe HK 約 `3.4% + HK$2.30`。 | **強烈推薦「Lemon Squeezy ＋ FPS 兌換碼」雙軌**：<br>1. Lemon Squeezy 作為 Merchant of Record 代收全球稅務、自動開發票並出金港幣/美金至香港銀行戶口。<br>2. 結帳頁並排提供「**FPS 轉數快 / PayMe 付款（免手續費）**」，轉帳後發放一次性兌換碼（`POST /api/billing/redeem`）自動解鎖權限，初期可救回 **25%–35% 無卡學生/港漂訂單**。 |
| **Step 1：正式合規獨資期** | 開始持續對外銷售或月收入達 **HK\$5,000–10,000+** | 申請 **香港獨資無限公司商業登記證（Sole Proprietorship BR）** ＋ 升級 **Stripe HK（開通 AlipayHK / WeChat Pay）** 或 **PayMe for Business** | **1 年期 BR 費約 HK\$2,200**（GovHK 網上幾天即批；**免核數審計**，併入個人報稅表申報，首 HK\$200 萬利潤利得稅率 7.5%）。 | 香港《商業登記條例》規定營利業務須於開業後 **1 個月內** 申領 BR。取得獨資 BR 後即可合法報稅並一次打通 **AlipayHK、WeChat Pay、PayMe for Business**。 |
| **Step 2：規模化與 B2B 簽約期** | 年營收突破 HK\$30 萬＋，或簽券商/保險團隊 B2B 企業大單 | 成立 **香港私人有限公司（Limited Company）** ＋ 開立 Airwallex / 銀行商業戶口 | 開公司＋首年秘書與審計約 HK\$8,000–15,000/年 | 隔離個人法律責任、方便向企業開具正式 Invoice 收銀行轉帳，利於 B2B 簽約與融資。 |

### 2. HKSI 8 大考科定價策略（以官方 HK\$1,800–2,000 補考費為錨點）

| 方案 | 建議售價（HKD） | 核心賣點 |
| :--- | :---: | :--- |
| **Free 免費體驗** | **HK\$0** | 每科精選 60 題高頻題 ＋ 1 次全真計時模擬考 ＋ 弱點章節診斷 |
| **單科 30 天衝刺 Pass** | **HK\$188** | 單科全題庫（1,000 題）＋ 無限仿真機考 ＋ 錯題本 ＋ 繁/簡/英三語 |
| **單科 90 天安心 Pass（主推）** | **HK\$298** | 含 30 天全功能 ＋ AI 助教單題追問 ＋ 錯題 PDF 急救筆記 ＋ **「未過免費續期 90 天」保障** |
| **牌照組合套餐（高客單價主力）** | **HK\$498（任選 3 科，90 天）**<br>• 證券 Type 1/4：`P1 + P7 + P8`<br>• 投行 Type 6：`P1 + P5 + P11` 或 `P1 + P7 + P11`<br>• 資管 Type 9：`P1 + P6 + P12` 或 `P1 + P7 + P12` | 一次解決整個 SFC 牌照所需試卷，比單科分開買省 45%，大幅拉升 ARPU |
| **全站 8 科年費 Pro** | **HK\$788 / 年** | 全站 8 科（及未來新增考科）無限存取 ＋ AI 助教 ＋ 優先更新法規題庫 |
| **B2B 企業 / 金融團隊團購** | **HK\$2,400 / 20 席起** | 券商/投行/資管/保險團隊批次兌換碼 ＋ 主管進度追蹤後台 |

---

## 第四部分：10 萬用戶完整推廣與增長計劃（四階段）

### 階段一（第 1–2 個月｜0 → 1,500 人）：HKSI 核心三卷冷啟動
- **上線順序**：完成 **Paper 5（修完 1,000 題品質偏差）** ＋ 立即量產流量最大的 **Paper 1（全港必考）** 與 **Paper 7 / Paper 8**。
- **冷啟動動作**：
  - 免費誘餌：《2026–27 HKSI Paper 1/5 高頻數字、天數、罰則與 SFO 條文一頁速查表》＋ 60 題高頻陷阱自測。
  - 深耕種子社區：**小紅書**（高才通/港漂考 HKSI 剛需）、**LIHKG 財經/上班台 & Threads**、**中環金融/投行/券商考牌社群**。

### 階段二（第 3–6 個月｜1,500 → 15,000 人）：HKSI 8 科齊發 ＋ SEO 與裂變飛輪
- **上線順序**：補齊 **Paper 2、6、11、12**，主打「全港最全 HKSI Type 1/4/6/9 一站式考牌平台」套餐。
- **三大免費增長引擎**：
  1. **Programmatic SEO 考點百科**：為 8 科 400+ 核心法條與考點生成公開網頁（含 3 題互動試做＋全真模考 CTA），收割 Google 香港中英文長尾搜尋。
  2. **小紅書＋Threads 日更陷阱題矩陣**：每日 1 篇「90% 人會錯的 HKSI 法規坑題」，以專業解析建立口碑導流。
  3. **MGM 裂變與口碑返現**：邀請 1 位考友註冊各送「3 天全題庫解鎖」或「HK\$30 折扣碼」；模考結束一鍵生成戰績海報打卡；**「考過曬分返現 HK\$40 / 送下一科半價券」**放大真實 UGC。

### 階段三（第 7–12 個月｜15,000 → 50,000 人）：B2B 機構批發 ＋ 切入 IIQE 保險大池
- **B2B 金融與校園合作**：
  - 對接香港中小型券商（3,356 間持牌法團）、資管公司、家辦合規/HR 部門推新員工考牌團購包。
  - 贊助 HKU / CUHK / HKUST / PolyU / CityU / HKBU 商學院與金融學會迎新。
  - 開放 **25%–35% 分潤聯盟（Affiliate Program）**給考牌博主、高才通與求職顧問。
- **第二曲線破圈**：複用同一引擎快速擴展 **IIQE 保險卷 1/2/3/5** 與 **MPF**（對接全港 **118,406 名持牌保險中介**），對接 AIA / 保誠 / 宏利 / 富衛團隊長提供團隊考牌後台＋團購包，單一團隊導入 500–2,000 名考生。

### 階段四（第 13–18 個月｜50,000 → 100,000+ 人）：跨境擴張與正 ROI 廣告放量
- **跨境證照複製**：延伸至新加坡 **CMFAS**、**CFA Level 1 / ESG**、香港地產代理（EAA）與 **AI 自訂講義生成刷題**。
- **精準廣告放量**：以 LTV/CAC > 3x 為紀律，投放 Google Search 高意圖關鍵字、小紅書聚光投放與「模考未達 70 分訪客 7 天再行銷廣告」。

---

## 第五部分：技術實作清單（Phase 1 + Phase 2）

### Phase 1：題庫品質止血與測試版 Bug 修復
- `scripts/audit-question-bank.mjs`：自動化檢測答案分布、最長選項偏差、缺失欄位、解析洩漏字母與重複題，輸出 `docs/question-bank-audit-report.md` 與 `docs/distractor-rewrite-queue.json`。
- `scripts/normalize-paper5-bank.mjs`：修正 Paper 5 現有 1,000 題答案分布（由 84.1% B 校正為 A/B/C/D 各 25%）、補齊 150 題 `difficulty` / `reference`、修復解析引用選項字母問題。
- `scripts/rewrite-distractors.mjs`：可接 Gemini API 的批次干擾項重寫與自動驗證管線，用來系統性將「最長選項即正解」比例從 96.1% 降至 < 35%。
- `supabase/schema.sql`：修復 `quiz_answers.is_correct` 允許 `null`，補齊高併發索引。
- `hksi_paper5_quiz_supabase.html`：執行期動態選項洗牌、修復 `resumeQuiz()` / `logout()` / `ensureProfile()` Bug、為題目資料庫加入分頁避免手機卡死。

### Phase 2：商業級多考科平台（`web/` Next.js + Supabase 防盜題 + 個人收款整合）
- `supabase/migrations/20261225_001_multi_exam_commercial.sql`：完整多考科 Schema（預載 **HKSI Paper 1/2/5/6/7/8/11/12** 全部 8 科官方規格、`question_secrets` 答案隔離表、SRS 記憶狀態、訂單、權益、兌換碼、分銷邀請碼與效能索引）。
- `scripts/seed-supabase.mjs`：多考科自動預編譯（含簡繁轉換）與 Supabase 入庫腳本。
- `web/`（Next.js App Router + TypeScript + Tailwind）：
  - 8 科 HKSI 考科總覽與牌照套餐定價頁（支援 Lemon Squeezy / Stripe / FPS 兌換碼）。
  - 伺服器端防盜題 API（`POST /api/quiz/start`、`POST /api/quiz/answer`、`POST /api/quiz/finish`、`POST /api/billing/checkout`、`POST /api/billing/redeem`、`POST /api/webhooks/lemonsqueezy`、`POST /api/webhooks/stripe`）。
  - 1:1 仿真機考模式（倒數計時、題號導覽格、標記覆核、70% 及格線與章節弱點診斷）＋ 練習模式 ＋ 繁/簡/英三語切換。
