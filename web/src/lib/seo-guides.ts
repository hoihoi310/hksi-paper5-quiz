export interface SeoGuide {
  slug: string;
  examId: string;
  examCode: string;
  title: string;
  description: string;
  keywords: string[];
  updatedAt: string;
  summaryPoints: string[];
  cheatTable: { item: string; rule: string; trap: string }[];
  faqs: { q: string; a: string }[];
}

export const SEO_GUIDES: SeoGuide[] = [
  {
    slug: 'hksi-paper-1-must-know-numbers',
    examId: 'hksi-p1',
    examCode: 'Paper 1',
    title: '2026–27 HKSI Paper 1 必背高頻數字、天數與門檻總表（附免費模擬題）',
    description:
      '整理香港證監會 HKSI 卷一（證券及期貨規例基礎）最常考的 15 組關鍵數字：客戶款項 1 營業日、常設授權 12 個月、成交單據 T+2、AMLO 5 年保存期、PI 800 萬門檻與 ICF 50 萬上限。',
    keywords: ['HKSI Paper 1', 'HKSI 卷一 必背', '香港證監會考牌', 'HKSI Paper 1 mock exam'],
    updatedAt: '2026-12-26',
    summaryPoints: [
      'HKSI Paper 1 正式考試為 60 題四選一 MC、限時 90 分鐘、及格分數為 70%（即至少答對 42 題）。',
      '約 35% 以上的試題直接圍繞「法定天數、金額門檻、持股百分比與監管分工」設下混淆選項。',
      '熟記下表核心數字並配合 1:1 仿真計時模考，可大幅降低一次重考損失 HK$1,800 的風險。',
    ],
    cheatTable: [
      { item: '客戶款項存入獨立帳戶', rule: '收取後 1 個營業日內（Client Money Rules s.4）', trap: '常與 T+2 交收日或 3 個營業日混淆' },
      { item: '零售客戶常設授權有效期', rule: '最長 12 個月（屆滿前至少 14 日書面通知續期）', trap: '專業投資者（PI）不受 12 個月上限限制' },
      { item: '發出成交單據（Contract Note）', rule: '訂立合約後第 2 個營業日結束前（T+2）', trap: '月結單為會計月份結束後 7 個營業日內' },
      { item: '個人專業投資者（Individual PI）門檻', rule: '不少於 HK$800 萬投資組合（不含自住物業）', trap: '法團 PI 為 HK$800 萬投資組合或 HK$4,000 萬總資產' },
      { item: 'AMLO 客戶盡職審查紀錄保存期', rule: '業務關係終止後至少 5 年', trap: '電話落盤錄音依《操守準則》為保存至少 6 個月' },
      { item: '持牌法團大股東（Substantial Shareholder）', rule: '超過 10% 股份面值或投票權須事先獲證監會批准', trap: '切勿與上市公司披露權益 5% 門檻混淆' },
      { item: '投資者賠償基金（ICF）上限', rule: '每名投資者每宗違責最高 HK$50 萬（證券/期貨分開計）', trap: '舊版講義為 HK$15 萬，2020 年起已調高至 HK$50 萬' },
    ],
    faqs: [
      {
        q: 'HKSI Paper 1 考試幾分才算及格？需要準備多久？',
        a: 'HKSI Paper 1 共 60 題 MC，限時 90 分鐘，及格線為 70%（答對 42 題）。全職上班族配合重點速查表與高頻刷題，一般 7–14 天即可建立穩定 80%+ 把握度。',
      },
      {
        q: '可以用簡體中文應考 HKSI 嗎？',
        a: 'HKSI 官方電腦機考（CBE）提供英文與繁體中文版本，但不設簡體中文考卷。Quz 平台提供繁/簡/英即時切換，協助港漂與高才通考生先用簡體快速理解法理，考前再切回繁體或英文做 1:1 仿真模考。',
      },
    ],
  },
  {
    slug: 'hksi-paper-5-takeovers-code-thresholds',
    examId: 'hksi-p5',
    examCode: 'Paper 5',
    title: 'HKSI Paper 5《收購守則》與 SFO 必考持股門檻全攻略（5% / 30% / 2% / 90%）',
    description:
      '專為 Type 6 機構融資考生整理的 HKSI Paper 5 核心考點：SFO 第 XV 部 5% 權益披露、30% 強制全面要約、2% 自由增購率（Creeper Rule）、清洗豁免（Whitewash）與 90% 強制收購。',
    keywords: ['HKSI Paper 5', 'HKSI 卷五', '香港收購守則', 'Type 6 機構融資考牌'],
    updatedAt: '2026-12-26',
    summaryPoints: [
      'HKSI Paper 5（機構融資規例）共 40 題 MC、限時 60 分鐘、及格分數 70%（至少答對 28 題），為 Type 6 RO 必考卷。',
      '官方報考費達 HK$2,000，涵蓋 SFO、主板/GEM《上市規則》、《收購守則》與《股份回購守則》，條文細節極易混淆。',
    ],
    cheatTable: [
      { item: 'SFO 第 XV 部大股東權益披露', rule: '跨越 5% 門檻於 3 個營業日內申報；其後跨越整數百分點始須再報', trap: '由 5.3% 增至 5.8% 未跨整數百分點，無須申報' },
      { item: '強制性全面要約觸發線（Rule 26.1）', rule: '持股由 30% 以下增至 30% 或以上', trap: '須合計一致行動人士（Concert Parties）總持股' },
      { item: '自由增購率（Creeper Rule）', rule: '原持股 30%–50% 者，於任何 12 個月內增持超過 2%', trap: '計算基準為過去 12 個月內的最低持股百分比' },
      { item: '聯交所雙重存檔（SMLR）證監會反對期', rule: '接獲上市申請文件後 10 個營業日內', trap: '不服證監會 SMLR s.6(2) 反對可向 SFAT 上訴' },
      { item: '一般性授權（General Mandate）折讓上限', rule: '發行價或換股基準價折讓不得超過 20%（MBLR 13.36(5)）', trap: '基準價取簽約當日與前 5 交易日平均收市價之較高者' },
      { item: '第十七章股份計劃授權上限', rule: '所有新股資助計劃合計上限為批准日已發行股份 10%', trap: '須將購股權計劃與股份獎勵計劃合併計算' },
    ],
    faqs: [
      {
        q: 'HKSI Paper 5 與 Paper 11 有什麼分別？',
        a: 'Paper 5 為「法規卷」（機構融資規例，40 題 / 60 分鐘），重點考 SFO、上市規則與收購守則；Paper 11 為「實務卷」（機構融資，40 題 / 90 分鐘），重點考企業估值、DCF、WACC、IPO 定價與併購財務計算。',
      },
      {
        q: 'Quz 的 Paper 5 題庫有多少題？可以免費試做嗎？',
        a: 'Quz 目前已完整上線 1,000 題 HKSI Paper 5 模擬題，涵蓋 Topic 1 至 Topic 4，註冊前即可免費試刷 60 題精選高頻題並體驗 1:1 仿真機考。',
      },
    ],
  },
  {
    slug: 'hksi-type14-type6-type9-exam-path',
    examId: 'hksi-p1',
    examCode: 'Paper 1/2/5/6/7/8/11/12',
    title: '香港 SFC 牌照考哪幾卷？Type 1/4、Type 6、Type 9 完整 HKSI 考試組合懶人包',
    description:
      '一文看懂香港證監會 SFC 持牌代表（RR）與負責人員（RO）應考 HKSI LE 組合：1+7+8 證券、1+5+11 投行機構融資、1+6+12 資產管理基金全解析。',
    keywords: ['SFC 牌照 考試', 'HKSI 1 7 8', 'Type 9 牌照 考試', 'Type 6 RO Paper 5'],
    updatedAt: '2026-12-26',
    summaryPoints: [
      '剛入行申請持牌代表（Licensed Representative）通常需考「Paper 1（法規核心）＋ 對應實務卷（Paper 7 + 8 / 11 / 12）」。',
      '晉升負責人員（Responsible Officer, RO）則須加考對應牌照的高階法規卷（Type 1/4 考 Paper 2、Type 6 考 Paper 5、Type 9 考 Paper 6）。',
    ],
    cheatTable: [
      { item: 'Type 1 / Type 4（證券交易與意見）代表', rule: 'Paper 1 + Paper 7 + Paper 8', trap: '晉升 RO 須額外加考 Paper 2（證券規例）' },
      { item: 'Type 6（機構融資 / 投行）代表', rule: 'Paper 1 + Paper 7 + Paper 11', trap: '晉升 RO 須考 Paper 5；保薦人主管另須 Paper 15' },
      { item: 'Type 9（資產管理 / 基金）代表', rule: 'Paper 1 + Paper 7 + Paper 12', trap: '晉升 RO 須額外加考 Paper 6（資產管理規例）' },
    ],
    faqs: [
      {
        q: '商科或金融本科畢業可以豁免 HKSI 實務卷（Paper 7/8/11/12）嗎？',
        a: '部分認可學位或專業資格（如 CFA、HKICPA）可向 SFC 申請豁免實務卷（Paper 7/8/11/12），但「法規卷」（如 Paper 1、Paper 2、Paper 5、Paper 6）幾乎不可豁免，必須應考通過。',
      },
    ],
  },
];

export function getSeoGuide(slug: string): SeoGuide | undefined {
  return SEO_GUIDES.find(g => g.slug === slug);
}
