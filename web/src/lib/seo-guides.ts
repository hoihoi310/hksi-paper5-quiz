export interface SeoGuide {
  slug: string;
  examId: string;
  examCode: string;
  freeTrialCount: number;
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
    freeTrialCount: 30,
    title: '2026–27 HKSI Paper 1（第 3.6 版）最新必背數字、營業日限期、持股門檻與罰則一頁速查表',
    description:
      '對齊 2027 年 2 月 15 日生效最新考綱：完整收錄客戶款項 1 營業日、常設授權 12 個月、成交單據 T+2、AMLO 5 年紀錄、無紙證券市場 USM / ASR、場外衍生工具 UTI/UPI、互聯互通 ETF 擴容、第 18C 章特專科技及代幣化／穩定幣新規，附免登入 30 題高頻陷阱自測。',
    keywords: [
      'HKSI Paper 1',
      'HKSI 卷一 3.6 必背',
      '香港證監會考牌 2027',
      'HKSI Paper 1 速查表',
      'HKSI Paper 1 mock exam',
    ],
    updatedAt: '2026-12-26',
    summaryPoints: [
      'HKSI Paper 1 正式電腦機考（CBE）共 60 題四選一多項選擇題（含 I/II/III/IV 組合題）、限時 90 分鐘、及格分數 70%（須答對至少 42 題）。',
      '2026 年 12 月第 3.6 版（2027 年 2 月 15 日起考試生效）新增「無紙證券市場（USM）與核准證券登記機構（ASR）」、「會財局（AFRC）」、「場外衍生工具 UTI/UPI 強制編碼」、「港股通 ETF 日均 AUM 5.5 億港元門檻」、「庫存股份與第 18C 章市值下調」及「代幣化認可產品／相關穩定幣」六大高頻考區。',
      '先背熟下表 22 組法定數字與期限陷阱，再立即挑戰免登入 30 題高頻陷阱自測，可大幅避開重考損失 HK$1,800+ 的風險。',
    ],
    cheatTable: [
      {
        item: '客戶款項存入香港獨立信託帳戶',
        rule: '收取後 1 個營業日內（Cap. 571I s.4）；發現非客戶款項亦須於知悉後 1 個營業日內轉出',
        trap: '常與 T+2 交收日、3 個營業日或「留待月底對帳一併處理」混淆',
      },
      {
        item: '零售客戶常設授權（Standing Authority）',
        rule: '單次有效期最長 12 個月；屆滿前至少 14 日發出書面通知可按期續期（Cap. 571H s.4）',
        trap: '專業投資者（PI）簽署之常設授權不受 12 個月有效期上限限制',
      },
      {
        item: '保證金證券抵押品再質押上限',
        rule: '不得超過所有保證金客戶貸款總額的 140%（Cap. 571H）',
        trap: '僅適用於第 1 類及第 8 類持牌法團，常誤設 100% 或 120% 干擾項',
      },
      {
        item: '發出成交單據與戶口月結單',
        rule: '成交單據：訂立合約後第 2 個營業日（T+2）內；月結單：會計月結後 7 個營業日內（Cap. 571Q）',
        trap: '切勿將月結單 7 個「營業日」誤記為 7 個公曆日或 10 日',
      },
      {
        item: '財政資源規則（FRR）速動資金申報觸發線',
        rule: '跌破規定速動資金（RLC）之 120%、跌破 RLC，或較上次申報跌逾 50% 須即時書面通知證監會',
        trap: '不持有客戶資產的純顧問（第 4/5/6/9/10 類）只須每半年申報，毋須每月申報',
      },
      {
        item: '負責人員（RO）與主管人員（EO）最低人數',
        rule: '每類受規管活動至少 2 名 RO（至少 1 名為常務董事且至少 1 名常駐香港監督）；註冊機構每類至少 2 名 EO',
        trap: '持牌法團「所有」個別常務董事（Executive Directors）均必須獲核准為 RO（SFO s.125）',
      },
      {
        item: '持牌法團大股東事先核准門檻',
        rule: '單獨或聯同聯繫人持有逾 10% 已發行股份或投票權（或控制另一法團 35%+ 而該法團持逾 10%）（SFO s.131）',
        trap: '切勿與 SFO 第 XV 部上市公司大股東權益披露 5%（3 個營業日內申報）混淆',
      },
      {
        item: '持牌代表離職通知與牌照轉隸期',
        rule: '主事人須於離職後 7 個營業日內通知證監會；代表須於 180 日內轉隸新主事人，否則視為撤銷',
        trap: '短期牌照（單次最長 3 個月、24 個月內不逾 6 個月）不適用於第 3 及第 7 至 9 類活動',
      },
      {
        item: '持續專業培訓（CPT）法定時數',
        rule: '代表每年至少 10 小時、RO/EO 每年至少 12 小時（含至少 5 小時直接相關及 2 小時道德／合規）',
        trap: '首次入行須於 12 個月內完成一次性 2 小時道德 CPT；純閱讀財經報章期刊不計入 CPT',
      },
      {
        item: '個人與法團專業投資者（PI）資產門檻',
        rule: '個人 PI：不少於 HK$800 萬投資組合；法團 PI：HK$800 萬投資組合或 HK$4,000 萬總資產；信託公司：HK$4,000 萬總資產',
        trap: '個人 PI 投資組合僅計證券、存款證及現金存款，嚴禁計入自住或投資物業市值',
      },
      {
        item: '法定備存紀錄與錄音保存年限',
        rule: '一般會計交易紀錄 7 年；落盤指示 2 年；電話落盤錄音至少 6 個月；AMLO CDD/交易及 OTCD 紀錄至少 5 年；OFC 紀錄至少 7 年',
        trap: 'AMLO 5 年由「業務關係結束日」或「交易完成日」起計，常與電話錄音 6 個月交叉設題',
      },
      {
        item: '金錢回佣與非金錢利益（Soft Dollars）披露',
        rule: '非金錢利益須每年至少披露 1 次；金錢回佣須獲客戶書面同意並每年至少披露 2 次或載於每張成交單據',
        trap: '第 3.6 版已刪除舊有一般年度披露條文；非金錢利益嚴禁涵蓋差旅住宿、辦公室設備及現金',
      },
      {
        item: '研究分析員交易限制與 IPO 靜默期',
        rule: '研究報告發出前 30 日（公曆日）至發出後 3 個營業日禁買賣；IPO 定價後 40 日、二級配售後 10 日為靜默期',
        trap: '若分析員於報告發出前 30 日內曾買賣該股，必須暫緩發表該研究報告',
      },
      {
        item: '無紙證券市場（USM）與核准證券登記機構（ASR）',
        rule: '透過 UNSRT 系統無轉讓文書之電子轉讓免收 HK$5 轉讓契據印花稅；ASR 轉讓登記費按證券價值計，從香港結算代理人（CCASS）提取不得收費',
        trap: 'ASR 停止擔任訂明證券登記機構前，必須獲發行人同意（並移交紀錄）或獲證監會許可',
      },
      {
        item: '場外衍生工具（OTCD）匯報與強制結算',
        rule: 'T+2 營業日內經 HKTR 向金管局匯報（強制使用 LEI、UTI、UPI 及 CDE；<=USD 3,000 萬豁免，超標永久喪失並享 3 個月寬限期）；指定 IRS 交易後 1 個營業日內經指定 CCP（如 OTC Clear）結算（門檻 USD 200 億）',
        trap: '違反匯報或結算規則最高可由原訟法庭判處罰款 HK$500 萬；第 13 類 CIS 受託人豁免匯報',
      },
      {
        item: '開放式基金型公司（OFC）治理與年報',
        rule: '須委任第 9 類投資經理及至少 1 名獨立於保管人之獨立董事；財年結束後 4 個月內披露經審計年報；罷免董事／核數師須至少 28 日特別通知及普通決議',
        trap: 'OFC 獨立董事不得為保管人董事或僱員，但無須獨立於投資經理；私募 OFC 銷售文件修訂後 7 日內存檔',
      },
      {
        item: '聯交所現貨交易雙邊成本（第 3.6 版）',
        rule: '股票印花稅 0.1%（進位至元；ETF、衍生權證及牛熊證豁免）、證監會徵費 0.0027%、會財局（AFRC）徵費 0.00015%、聯交所交易費 0.00565%',
        trap: '投資者賠償徵費（0.002%）自 2005 年底起暫停徵收；莊家交易豁免證監會及會財局徵費',
      },
      {
        item: '滬深港通每日額度與合資格 ETF 擴容',
        rule: '北向每日淨買盤額度各 RMB 520 億（ETF 日均 AUM >= RMB 5 億）；南向每日各 RMB 420 億（港股 ETF 日均 AUM 下調至 >= HK$5.5 億）',
        trap: '北向嚴禁即日鮮（Day Trading）、禁內地投資者主動買入、禁賣空 ETF；外資持股上限單一 10%／合計 30%',
      },
      {
        item: '主板上市市值門檻、第 18C 章、WVR 與庫存股份',
        rule: '主板最低市值 HK$5 億（盈利測試最近一年 HK$3,500 萬＋前兩年 HK$4,500 萬）；18A 生科 HK$15 億；18C 特專科技已商業化 HK$40 億／未商業化 HK$80 億；WVR HK$200 億或 HK$60 億＋收益 HK$6 億',
        trap: '計算 INED 1%、控股股東 30%、股份計劃 10% 及認股權證 20% 上限時，分母一律「不包括庫存股份」',
      },
      {
        item: '上市結構性產品（15A 章）vs 認可非上市 SIP',
        rule: '聯交所第 15A 章非抵押結構性產品發行人股東權益 >= HK$50 億；證監會《SIP 守則》非上市 SIP 發行人／保證人資產淨值 >= HK$20 億',
        trap: '兩者金額極易顛倒；短暫停牌（Trading Halt）最長不逾 2 個交易日，主板連續停牌滿 18 個月可除牌',
      },
      {
        item: '代幣化證券、認可 VA 基金與相關穩定幣',
        rule: '代幣化證券採「穿透式方法」判定是否屬複雜產品；認可基金投資 VA 逾 10% NAV 須事先諮詢並獲證監會批准',
        trap: '基金持有獲金管局依《穩定幣條例》發牌的「相關穩定幣（Relevant Stablecoins）」及代幣化存款不受 10% VA 門檻限制',
      },
      {
        item: '市場失當行為罰則、ICF 賠償上限與上訴期',
        rule: 'SFO 第 XIV 部刑事最高罰款 HK$1,000 萬及監禁 10 年（證監會紀律罰款上限 HK$1,000 萬或利潤／避免損失 3 倍）；ICF 每宗違責每名投資者上限 HK$50 萬；SFAT 上訴限期 21 日',
        trap: 'MMT（市場失當行為審裁處）屬民事研訊不判處監禁，且同一行為不得同時經 MMT 制裁及刑事檢控（免雙重追訴）',
      },
    ],
    faqs: [
      {
        q: '2027 年 2 月 15 日起生效的 HKSI Paper 1 第 3.6 版有哪些最容易中伏的新考點？',
        a: '第 3.6 版重點新增無紙證券市場（USM）與核准證券登記機構（ASR）、會財局（AFRC）職能與 0.00015% 徵費、場外衍生工具強制使用 UTI/UPI/CDE、港股通南向 ETF 資產規模門檻下調至 5.5 億港元、第 18C 章特專科技（40 億／80 億）與第 15A 章結構性產品（50 億）門檻、庫存股份計算排除規則，以及代幣化證券穿透式原則與相關穩定幣豁免。',
      },
      {
        q: 'HKSI Paper 1 考試幾分及格？免登入可以試做多少題？',
        a: 'HKSI Paper 1 正式考試為 60 題、90 分鐘，及格線 70%（至少答對 42 題）。Quz 提供免登入 30 題 Paper 1 高頻陷阱自測（涵蓋全部 9 章節與 I/II/III/IV 組合題），作答即顯示三段式法理與考場陷阱詳解。',
      },
      {
        q: '可以用簡體中文或中英對照準備 HKSI Paper 1 嗎？',
        a: 'HKSI 官方機考（CBE）提供繁體中文與英文介面。Quz 支援「繁 / 簡 / EN / 中英並排對照」一鍵即時切換，方便港漂與高才通考生快速釐清香港法定專有名詞，考前無縫切回繁體或英文進行 1:1 仿真計時模考。',
      },
    ],
  },
  {
    slug: 'hksi-paper-5-takeovers-code-thresholds',
    examId: 'hksi-p5',
    examCode: 'Paper 5',
    freeTrialCount: 60,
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
      { item: '第十七章股份計劃授權上限', rule: '所有新股資助計劃合計上限為批准日已發行股份（不含庫存股份）10%', trap: '須將購股權計劃與股份獎勵計劃合併計算' },
    ],
    faqs: [
      {
        q: 'HKSI Paper 5 與 Paper 11 有什麼分別？',
        a: 'Paper 5 為「法規卷」（機構融資規例，40 題 / 60 分鐘），重點考 SFO、上市規則與收購守則；Paper 11 為「實務卷」（機構融資，40 題 / 90 分鐘），重點考企業估值、DCF、WACC、IPO 定價與併購財務計算。',
      },
      {
        q: 'Quz 的 Paper 5 題庫何時開放試做？',
        a: 'Quz 正依據 2027 年 2 月 15 日生效之 HKSI Paper 5 第 3.5 版進行全新雙語法源核對與獨立盲審（籌備中），上線後將提供免費試刷與 1:1 仿真機考；目前可先免登入試刷已上線的 Paper 1 核心法規卷。',
      },
    ],
  },
  {
    slug: 'hksi-type14-type6-type9-exam-path',
    examId: 'hksi-p1',
    examCode: 'Paper 1/2/5/6/7/8/11/12',
    freeTrialCount: 30,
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
