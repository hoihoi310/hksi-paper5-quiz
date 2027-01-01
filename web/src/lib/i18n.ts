import type { Lang } from './catalog';

export const LANG_STORAGE_KEY = 'quz_ui_lang';

export function isValidLang(value: string | null | undefined): value is Lang {
  return value === 'zh-Hant' || value === 'zh-Hans' || value === 'en';
}

export function getStoredLang(fallback: Lang = 'zh-Hant'): Lang {
  if (typeof window === 'undefined') return fallback;
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (isValidLang(saved)) return saved;
  } catch {
    // Ignore storage errors
  }
  return fallback;
}

export function syncDocumentLang(lang: Lang): void {
  if (typeof window === 'undefined') return;
  document.documentElement.lang = lang;
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors
  }
}

export interface UiCopy {
  common: {
    langLabel: string;
    close: string;
    cancel: string;
    loading: string;
    networkError: string;
    freePlan: string;
    allAccessUnlocked: string;
  };
  catalog: {
    subtitle: string;
    navGuides: string;
    navAccount: string;
    navRedeem: string;
    signInSync: string;
    menuOpenAria: string;
    menuCloseAria: string;
    heroBadge: string;
    heroTitlePrefix: string;
    heroTitleHighlight: string;
    heroDesc: string;
    heroPrimaryCta: string;
    heroSecondaryCta: string;
    sample: string;
    peek: string;
    previewNote: string;
    p1Source: string;
    p5Source: string;
    p1Date: string;
    checkDate: string;
    freeCount: string;
    methodTitle: string;
    distinguish: string;
    distinguishText: string;
    sources: string;
    sourcesText: string;
    bilingual: string;
    bilingualText: string;
    continueStudy: string;
    myPapers: string;
    studyLog: string;
    position: string;
    validTo: string;
    latest: string;
    weakest: string;
    emptyHistory: string;
    resume: string;
    mockHome: string;
    openPaper: string;
    liveSectionTitle: string;
    liveSectionDesc: string;
    trackAll: string;
    track14: string;
    track6: string;
    track9: string;
    liveEmptyForTrack: string;
    examTypeRegulatory: string;
    examTypePractical: string;
    statOfficialFormat: string;
    statOfficialFormatVal: (q: number, pct: number) => string;
    statDuration: string;
    statDurationVal: (min: number) => string;
    statBankStatus: string;
    statBankUnlocked: (total: number) => string;
    statBankFree: (total: number, free: number) => string;
    ctaEnterFull: string;
    ctaStartTrial: string;
    roadmapTitle: string;
    roadmapDesc: string;
    roadmapBadge: string;
    roadmapMeta: (q: number, min: number) => string;
    pricingTitle: string;
    pricingDesc: string;
    recommendedBadge: string;
    comingSoonBundleBadge: string;
    selectExamLabel: string;
    selectExamOption: (code: string, total: number) => string;
    allAccessActive: string;
    viewAccountReceipts: string;
    payCardCta: string;
    payFpsCta: string;
    bundleGatedNote: string;
    bundleGatedCta: string;
    legalPrefix: string;
    legalTerms: string;
    legalAnd: string;
    legalPrivacy: string;
    legalSuffix: string;
    disclaimer: string;
    fpsModalTitlePlan: (plan: string) => string;
    fpsModalTitleRedeem: string;
    fpsModalDesc: string;
    fpsTargetExam: string;
    fpsAmountLabel: string;
    fpsIdLabel: (receiver: string) => string;
    fpsIdFallback: string;
    fpsRefLabel: string;
    copied: string;
    fpsWhatsappCta: string;
    fpsWhatsappMsg: (amount: number, ref: string) => string;
    redeemInputLabel: string;
    redeemInputPlaceholder: string;
    redeemBusy: string;
    redeemSubmit: string;
    redeemFailed: string;
    redeemSuccess: (plan: string) => string;
    redeemStartPractice: string;
    redeemDownloadReceipt: string;
    checkoutFallbackNotice: string;
  };
  auth: {
    title: string;
    desc: string;
    guestNotice: string;
    googleBtn: string;
    divider: string;
    emailPlaceholder: string;
    sendOtpBusy: string;
    sendOtpBtn: string;
    otpPlaceholder: string;
    changeEmailBtn: string;
    verifyBusy: string;
    verifyBtn: string;
    otpSentOk: string;
    sendFailed: (msg: string) => string;
    verifyFailed: (msg: string) => string;
    guestUnavailable: string;
  };
  account: {
    backHome: string;
    pageTitle: string;
    goPaper1: string;
    statusLabel: string;
    validUntil: (date: string) => string;
    upgradeCta: string;
    examDateLabel: string;
    examDatePacing: (days: number, quota: number) => string;
    saveDateBtn: string;
    dateSaved: string;
    dateCleared: string;
    dateSaveError: string;
    receiptTitle: string;
    receiptDesc: string;
    printPdfBtn: string;
    companyLabel: string;
    companyPlaceholder: string;
    candidateLabel: string;
    candidatePlaceholder: string;
    receiptIssuedHint: (num: string, remaining: number) => string;
    receiptLockedHint: string;
    receiptUpdateBtn: string;
    receiptCreateBtn: string;
    receiptUpdatedOk: string;
    receiptCreatedOk: string;
    receiptFailed: string;
    refundTitle: string;
    refundDesc: string;
    refundAnsweredBadge: (n: number) => string;
    refundMocksBadge: (n: number) => string;
    refundEmailPlaceholder: string;
    refundReasonPlaceholder: string;
    refundGuardNote: string;
    refundSubmitting: string;
    refundSubmitBtn: string;
    refundSentDefault: string;
    accountLoadError: string;
    retryBtn: string;
    extensionTitle: string;
    extensionDesc: string;
    extensionPdpoNote: string;
    extensionExamLabel: string;
    extensionDateLabel: string;
    extensionEmailLabel: string;
    extensionRefLabel: string;
    extensionRefPlaceholder: string;
    extensionSubmitting: string;
    extensionSubmitBtn: string;
    extensionSentDefault: string;
  };
  workspace: {
    backCatalog: string;
    offlineBadge: (pending: number) => string;
    syncing: string;
    synced: string;
    signInSync: string;
    bilingualToggle: string;
    resumeTitle: (isMock: boolean, answered: number, total: number) => string;
    resumeDesc: string;
    resumeBtn: string;
    discardBtn: string;
    entitledBanner: (total: number) => string;
    freeBanner: (free: number, total: number) => string;
    receiptShortcut: string;
    viewPlans: string;
    hideRedeem: string;
    openRedeem: string;
    redeemPlaceholder: string;
    redeemConfirm: string;
    statAnsweredTitle: string;
    statAnsweredUnit: string;
    statCloudConnected: string;
    statLocalOnly: string;
    statMistakesTitle: string;
    statMistakesAction: string;
    statMistakesUnit: string;
    statMistakesHint: string;
    statHistoryTitle: string;
    statHistoryAction: string;
    statHistoryUnit: string;
    statHistoryLatest: (pct: number, date: string) => string;
    statHistoryEmptyHint: string;
    tabNavAria: string;
    tabPractice: string;
    tabExamSim: string;
    tabMistakes: string;
    tabHistory: string;
    practiceKicker: string;
    practiceHeading: string;
    practiceDesc: string;
    topicLabel: string;
    allTopics: string;
    topicCountOption: (name: string, count: number) => string;
    difficultyLabel: string;
    allDifficulties: string;
    countLabel: (freeLimited: boolean) => string;
    countOption: (n: number) => string;
    practiceFooterNote: string;
    startingQuiz: string;
    startPracticeBtn: string;
    mockKicker: string;
    mockHeading: (q: number, min: number, pct: number) => string;
    mockDesc: string;
    mockPoolLabel: string;
    mockPoolOption: (index: number, code: string) => string;
    mockFooterNote: string;
    startMockBtn: string;
    mistakesKicker: string;
    mistakesHeading: (count: number) => string;
    mistakesDescPrefix: string;
    mistakesDescStrong: string;
    mistakesDescSuffix: string;
    mistakesLoading: string;
    mistakesDrillAll: (count: number) => string;
    mistakesDrillTopic: (topic: string, count: number) => string;
    mistakesEmptyTitle: string;
    mistakesEmptyDesc: string;
    mistakesEmptyCta: string;
    allTopicsCount: (count: number) => string;
    wrongTimes: (count: number) => string;
    streakProgress: (streak: number) => string;
    historyKicker: string;
    historyHeading: (count: number) => string;
    historyDesc: string;
    historyLocalBanner: string;
    historyEmptyTitle: string;
    historyEmptyDesc: string;
    historyEmptyCta: string;
    subModeExamSim: string;
    subModeMistake: string;
    subModePractice: string;
    historyScore: (pct: number, passed: boolean) => string;
    historyCorrect: (n: number) => string;
    historyWrong: (n: number) => string;
    historySkipped: (n: number) => string;
    historyTotal: (n: number) => string;
    viewReportBtn: string;
    posterBtn: string;
    posterAria: string;
    deleteHistoryAria: string;
    questionIndex: (current: number, total: number) => string;
    flagged: string;
    flagForReview: string;
    reported: string;
    reportIssue: string;
    strikeAria: (key: string) => string;
    strikeTitle: string;
    strikeShortLabel: string;
    shortcutHintDesktop: string;
    timerWarn5Min: string;
    timerWarn1Min: string;
    timeRemaining: string;
    timeElapsed: string;
    calculator: string;
    calcBasic: string;
    calcScientific: string;
    calcDigitGrouping: string;
    calcCopy: string;
    calcCopied: string;
    calcClose: string;
    mobileNavBtn: string;
    exitConfirmTitle: string;
    exitConfirmDescMock: string;
    exitConfirmDescPractice: string;
    exitConfirmLeave: string;
    discardConfirmMsg: string;
    deleteHistoryConfirmMsg: string;
    correctBanner: string;
    wrongBanner: string;
    correctAnswerLabel: (key: string) => string;
    statutoryRefLabel: string;
    breakdownTitle: string;
    breakdownLoading: string;
    breakdownExpandBtn: string;
    prevQuestion: string;
    nextQuestion: string;
    gradingBusy: string;
    submitAndViewReport: string;
    navigatorTitle: (answered: number, total: number) => string;
    navigatorJumpAria: (n: number) => string;
    submitEarlyBtn: string;
    // Submit confirmation dialog (F5)
    submitConfirmTitle: string;
    submitConfirmDescMock: string;
    submitConfirmDescPractice: string;
    submitConfirmAnswered: string;
    submitConfirmUnanswered: string;
    submitConfirmFlagged: string;
    submitConfirmJumpUnanswered: string;
    submitConfirmJumpFlagged: string;
    submitConfirmKeepWorking: string;
    submitConfirmSubmitNow: string;
    // Result stage
    resultFromHistory: (label: string, date: string) => string;
    resultSaved: (label: string, synced: boolean) => string;
    goHistoryList: string;
    resultPassed: (pct: number) => string;
    resultFailed: (pct: number) => string;
    resultAnsweredOf: (answered: number, total: number) => string;
    resultCorrectPill: (n: number) => string;
    resultWrongPill: (n: number) => string;
    resultSkippedPill: (n: number) => string;
    resultDisclaimer: (ver: string) => string;
    downloadPosterBtn: string;
    retakeWrongBtn: (n: number) => string;
    backLobbyBtn: string;
    topicBreakdownTitle: (count: number) => string;
    wrongTabLabel: (n: number) => string;
    skippedTabLabel: (n: number) => string;
    redoSkippedBtn: (n: number) => string;
    wrongEmptyNoneAnswered: string;
    wrongEmptyAllCorrect: string;
    wrongEmptyHasSkipped: (n: number) => string;
    reviewPos: (pos: number, topic: string, id: string) => string;
    yourAnswer: string;
    correctAnswerPrefix: string;
    skippedNoticePrefix: string;
    skippedNoticeStrong: string;
    skippedNoticeSuffix: string;
    unansweredTag: string;
    hideAnswer: string;
    revealAnswer: string;
    // Report modal
    reportModalTitle: string;
    reportModalSubtitle: (id: string) => string;
    reportReasonLabel: string;
    reportReasons: Record<'wrong_answer' | 'outdated_law' | 'ambiguous' | 'typo' | 'other', string>;
    reportDetailLabel: string;
    reportDetailPlaceholder: string;
    reportSubmitting: string;
    reportSubmitBtn: string;
  };
}

export const UI_COPY: Record<Lang, UiCopy> = {
  'zh-Hant': {
    common: {
      langLabel: '顯示語言',
      close: '關閉視窗',
      cancel: '取消',
      loading: '載入中...',
      networkError: '網路連線異常，請稍後再試。',
      freePlan: '免費體驗版',
      allAccessUnlocked: '已開通全站完整權益',
    },
    catalog: {
      subtitle: "獨立備試平台",
      navGuides: '免費考點百科',
      navAccount: '報銷收據 / 考期',
      navRedeem: 'FPS / 兌換碼解鎖',
      signInSync: '登入同步',
      menuOpenAria: '開啟導覽選單',
      menuCloseAria: '關閉導覽選單',
      heroBadge: "獨立備試平台，非官方試題",
      heroTitlePrefix: "嚴選練習題，",
      heroTitleHighlight: "看懂選項的差別。",
      heroDesc: "準備香港證券及期貨從業員資格考試？先試一道精選題，看看考點和法規出處，再選擇適合自己的練習。",
      heroPrimaryCta: "開始免費練習",
      heroSecondaryCta: "查看適用考期",
      sample: "精選例題",
      peek: "查看考點與出處",
      previewNote: "可試選一項。例題不計分，正式練習可查看解析。",
      p1Source: "內幕消息的價格敏感性 · 《證券及期貨條例》第 245 條",
      p5Source: "合資格新上市申請的短期豁免 · 聯交所《聯交所延長新上市申請有效期》公告",
      p1Date: "v3.6 適用於 2027 年 2 月 15 日起的考試。此前應考適用 v3.5。",
      checkDate: "核對考綱及適用日期",
      freeCount: "免費題數",
      methodTitle: "一道題，怎樣入選？",
      distinguish: "挑出容易混淆的考點",
      distinguishText: "把相近的規則放回實際情境，分辨哪些條件會影響判斷。",
      sources: "核對法規與版本",
      sourcesText: "對照條文或監管文件，核對適用範圍、版本和例外。",
      bilingual: "分開覆核中英文",
      bilingualText: "卷一中英文題目分開覆核，再比對題幹條件、選項及解釋。",
      continueStudy: "繼續上次的練習",
      myPapers: "我的考卷",
      studyLog: "本機溫習紀錄",
      position: "目前題號",
      validTo: "有效至",
      latest: "最近成績",
      weakest: "上次最弱章節",
      emptyHistory: "完成首次練習後，這裏會顯示成績和章節表現。",
      resume: "繼續作答",
      mockHome: "限時模考",
      openPaper: "開始練習",
      liveSectionTitle: "考卷與適用考期",
      liveSectionDesc: "按牌照類別篩選。繁體中文及英文為考試語言，簡體中文供溫習輔助。",
      trackAll: '全部考科',
      track14: 'Type 1/4 證券 (1+7+8 / RO+2)',
      track6: 'Type 6 機構融資 (1+5+11)',
      track9: 'Type 9 資產管理 (1+6+12)',
      liveEmptyForTrack: '此牌照組合目前開放 Paper 1 核心法規卷，其餘考科正按路線圖陸續推出。',
      examTypeRegulatory: '法規卷',
      examTypePractical: '實務卷',
      statOfficialFormat: '正式題數 / 及格線',
      statOfficialFormatVal: (q, pct) => `${q} 題 · ${pct}%`,
      statDuration: '官方考試時限',
      statDurationVal: min => `${min} 分鐘`,
      statBankStatus: '目前題庫狀態',
      statBankUnlocked: total => `已解鎖 ${total} 題`,
      statBankFree: (total, free) => `${total} 題（免費 ${free} 題）`,
      ctaEnterFull: '進入完整題庫 / 仿真機考',
      ctaStartTrial: '免費試刷 / 進入模考',
      roadmapTitle: '後續開放路線圖（籌備中）',
      roadmapDesc: '以下 HKSI LE 考科正在進行雙語法源核對與盲審，上線後即會於此開放試刷。',
      roadmapBadge: '籌備中',
      roadmapMeta: (q, min) => `${q} 題 · ${min} 分鐘`,
      pricingTitle: '透明一次性 Pass 定價（無自動續費陷阱）',
      pricingDesc:
        '支援信用卡 / Apple Pay（Lemon Squeezy 個人合規代收）與 0% 手續費香港 FPS 轉數快 / PayMe 兌換碼解鎖。目前開放單科通行證（Paper 1、Paper 5），跨卷套票將於對應考科全數上線後開放。',
      recommendedBadge: '最多考生選擇',
      comingSoonBundleBadge: '隨新考科上線開放',
      selectExamLabel: '選擇開通考科',
      selectExamOption: (code, total) => `HKSI ${code}（${total.toLocaleString()} 題）`,
      allAccessActive: '✓ 已開通全站完整權益',
      viewAccountReceipts: '查看收據與備考進度',
      payCardCta: '信用卡 / Apple Pay 立即開通',
      payFpsCta: 'FPS 轉數快 / PayMe 兌換',
      bundleGatedNote: '目前上線 Paper 1 與 Paper 5；為保障權益，跨卷套票將於對應考科齊備後開放購買。',
      bundleGatedCta: '暫未開放購買（考科籌備中）',
      legalPrefix: '付款即表示你已閱讀並同意本平台之 ',
      legalTerms: '服務條款、7 天退款政策與責任上限免責聲明',
      legalAnd: ' 及 ',
      legalPrivacy: '私隱政策與個人資料收集聲明（PICS）',
      legalSuffix: '。付款後可於「報銷收據 / 考期」頁面自助填寫公司抬頭下載正式 PDF 收據。',
      disclaimer:
        '非官方聲明：Quz Learning 為獨立考牌學習平台，所有模擬試題與解析均依據香港公開法例（SFO、CO、AMLO）及公開監管守則原創編寫，與香港證券及投資學會（HKSI）或香港證監會（SFC）無任何官方隸屬或認可關係，亦不構成正式法律或合規意見。',
      fpsModalTitlePlan: plan => `FPS 轉數快開通 · ${plan}`,
      fpsModalTitleRedeem: '輸入 FPS / B2B 兌換碼解鎖',
      fpsModalDesc: '0% 手續費香港 FPS 轉數快通道，完成核銷即時全站同步開通權益並支援開立公司報銷收據。',
      fpsTargetExam: '選擇開通考科',
      fpsAmountLabel: '應付金額（一次性，無續費）',
      fpsIdLabel: receiver => `FPS 轉數快識別碼（${receiver}）`,
      fpsIdFallback: '請聯絡客服取得最新 FPS 收款碼',
      fpsRefLabel: '轉帳備註（Reference）',
      copied: '已複製',
      fpsWhatsappCta: '透過 WhatsApp 傳送轉帳截圖領取兌換碼',
      fpsWhatsappMsg: (amount, ref) =>
        `你好，我已完成 FPS 轉帳 HK$${amount}（備註：${ref}），請發送兌換碼。`,
      redeemInputLabel: '已有兌換碼？輸入並立即開通：',
      redeemInputPlaceholder: '例如：QUZ-XXXX-XXXX',
      redeemBusy: '核銷中...',
      redeemSubmit: '立即解鎖',
      redeemFailed: '兌換失敗',
      redeemSuccess: plan => `已成功解鎖：${plan}！所有頁面權益已同步更新。`,
      redeemStartPractice: '立即開始刷題 →',
      redeemDownloadReceipt: '下載公司報銷收據',
      checkoutFallbackNotice: '請改用 FPS 轉數快通道開通。',
    },
    auth: {
      title: '登入 / 建立學習帳戶',
      desc: '登入後可跨手機與電腦同步你的錯題本、模考歷史成績、弱點診斷與付費 Pass 權益。',
      guestNotice: '目前為免登入體驗模式：雲端帳戶同步暫未啟用，你仍可直接刷題、使用本機錯題本並透過兌換碼解鎖完整題庫。',
      googleBtn: '使用 Google 一鍵登入',
      divider: '或使用 Email 驗證碼（免密碼）',
      emailPlaceholder: 'your@email.com',
      sendOtpBusy: '發送中...',
      sendOtpBtn: '發送一次性驗證碼',
      otpPlaceholder: '輸入 Email 收到的驗證碼',
      changeEmailBtn: '更換 Email',
      verifyBusy: '驗證中...',
      verifyBtn: '確認並登入',
      otpSentOk: '一次性驗證碼已寄出，請查看你的 Email 並輸入驗證碼。',
      sendFailed: msg => `發送失敗：${msg}`,
      verifyFailed: msg => `驗證失敗：${msg}`,
      guestUnavailable: '目前為免登入體驗模式，雲端登入暫未啟用，作答紀錄會安全保存在本機瀏覽器。',
    },
    account: {
      backHome: '返回首頁與題庫',
      pageTitle: '帳戶權益、報銷收據與備考設定',
      goPaper1: '前往 Paper 1 刷題 →',
      statusLabel: '目前通行證狀態',
      validUntil: date => `有效期限至：${date}（單次買斷・無自動續費）`,
      upgradeCta: '升級解鎖完整題庫與報銷收據',
      examDateLabel: '目標考試日期（購後選填，系統自動倒推每日練習配額）',
      examDatePacing: (days, quota) => `距離考試還有 ${days} 天 · 建議每日完成 ${quota} 題練習＋錯題複習`,
      saveDateBtn: '儲存考期設定',
      dateSaved: '已更新目標考期與每日建議練習配額。',
      dateCleared: '已清除目標考期設定。',
      dateSaveError: '無法儲存至瀏覽器暫存。',
      receiptTitle: '一鍵自助公司報銷收據（PDF Official Receipt）',
      receiptDesc: '支援填寫券商／銀行／資管公司報銷抬頭與考生姓名，生成後僅限修訂 1 次以確保財務憑證合規。',
      printPdfBtn: '列印 / 另存為 PDF 收據',
      companyLabel: '公司報銷抬頭（Company Name，個人報銷可留空）',
      companyPlaceholder: '例如：ABC Securities (HK) Limited',
      candidateLabel: '考生姓名（Candidate Full Name）*',
      candidatePlaceholder: '例如：CHAN Tai Man',
      receiptIssuedHint: (num, rem) => `目前已開立編號 ${num}（剩餘可修訂次數：${rem} 次）`,
      receiptLockedHint: '開通付費 Pass 後即可立即開立正式收據',
      receiptUpdateBtn: '更新收據抬頭（限 1 次）',
      receiptCreateBtn: '立即開立正式收據',
      receiptUpdatedOk: '已更新報銷收據抬頭（已完成唯一 1 次修訂並鎖定版本）。',
      receiptCreatedOk: '已成功生成正式報銷收據！點擊右方按鈕即可列印或另存為 PDF。',
      receiptFailed: '無法開立收據，請稍後再試。',
      refundTitle: '7 天冷靜期退款申請（透明資格核驗）',
      refundDesc: '符合「購買 7 天內、累計作答少於 20 題且未開啟全真模擬考」條件之訂單，可提交申請由後台原路退還款項。',
      refundAnsweredBadge: n => `本機累計作答：${n} / 20 題上限`,
      refundMocksBadge: n => `已開啟模考：${n} / 0 次上限`,
      refundEmailPlaceholder: '聯絡與收款通知電郵 *',
      refundReasonPlaceholder: '退款原因（例如：誤購考科／改期不考）',
      refundGuardNote: '人工覆核防盜刷保護已啟用，核准後即時撤銷通行證',
      refundSubmitting: '送出中...',
      refundSubmitBtn: '送出退款申請',
      refundSentDefault: '已送出申請',
      accountLoadError: '無法讀取目前帳戶權益與收據資料，請檢查網路連線後重試。',
      retryBtn: '重新載入',
      extensionTitle: '未過憑成績單免費續期 90 天申請（90-Day Pass Guarantee）',
      extensionDesc:
        '凡購買 90 天安心 Pass、3 科組合或年費 Pro 之考生，若於有效期內應考未過，填寫下方資料後即可憑 HKSI 成績單核驗免費延長 90 天。',
      extensionPdpoNote: 'HK PDPO 隱私保護：核驗用成績單截圖將於完成審核後 7 天內自動永久刪除，絕不向任何第三方或僱主披露。',
      extensionExamLabel: '申請續期考科',
      extensionDateLabel: '實際應考日期 *',
      extensionEmailLabel: '聯絡電郵（接收核驗指引與續期確認）*',
      extensionRefLabel: 'HKSI 成績單參考編號（選填）',
      extensionRefPlaceholder: '例如：HKSI 成績通知日期或考生參考編號',
      extensionSubmitting: '送出中...',
      extensionSubmitBtn: '送出 90 天免費續期申請',
      extensionSentDefault: '已送出續期申請，請留意電郵核驗通知。',
    },
    workspace: {
      backCatalog: '返回科目總覽',
      offlineBadge: pending => `離線暫存中（待同步 ${pending}）`,
      syncing: '同步中...',
      synced: '已雲端同步',
      signInSync: '登入同步進度',
      bilingualToggle: '中英對照',
      resumeTitle: (isMock, answered, total) =>
        `偵測到上次未完成的${isMock ? ' 1:1 仿真機考' : '刷題練習'}（已答 ${answered} / ${total} 題）`,
      resumeDesc: '系統已自動保存你的作答進度、刪去法劃線與後端剩餘時間，可無損繼續作答。',
      resumeBtn: '無損恢復作答',
      discardBtn: '放棄舊卷',
      entitledBanner: total => `已解鎖完整題庫（共 ${total} 題）`,
      freeBanner: (free, total) => `免費體驗模式（精選 ${free} / ${total} 題）`,
      receiptShortcut: '公司報銷收據',
      viewPlans: '查看方案',
      hideRedeem: '收合兌換碼',
      openRedeem: '兌換碼解鎖',
      redeemPlaceholder: '輸入 FPS / B2B 兌換碼',
      redeemConfirm: '確認解鎖',
      statAnsweredTitle: '累計練習題次',
      statAnsweredUnit: '題次',
      statCloudConnected: '已連結帳號並支援跨裝置同步',
      statLocalOnly: '本機即時保存 · 登入可跨裝置同步',
      statMistakesTitle: '智慧錯題本',
      statMistakesAction: '前往攻克 →',
      statMistakesUnit: '題待攻克',
      statMistakesHint: '連續答對 2 次自動移出錯題本',
      statHistoryTitle: '作答歷史紀錄',
      statHistoryAction: '查看全部 →',
      statHistoryUnit: '場已批改',
      statHistoryLatest: (pct, date) => `最近一次：${pct}%（${date}）`,
      statHistoryEmptyHint: '交卷後自動保存，隨時回看與下載成績單',
      tabNavAria: '刷題工作台主要功能分頁',
      tabPractice: '日常主題刷題',
      tabExamSim: '1:1 仿真機考',
      tabMistakes: '智慧錯題本',
      tabHistory: '作答歷史',
      practiceKicker: '日常主題刷題',
      practiceHeading: '按章節專項練習 · 即時判題與法條拆解',
      practiceDesc: '與模擬考題池嚴格隔離，每答完一題立即揭曉法規依據；答錯題目會自動同步至「智慧錯題本」。',
      topicLabel: '考綱章節（Topic）',
      allTopics: '全部章節',
      topicCountOption: (name, count) => `${name}（${count} 題）`,
      difficultyLabel: '難度（Difficulty）',
      allDifficulties: '全部難度',
      countLabel: freeLimited => `單次題數${freeLimited ? '（免費上限 20）' : ''}`,
      countOption: n => `${n} 題`,
      practiceFooterNote: '動態洗牌 A/B/C/D 選項，支援右鍵或按鈕劃掉排除干擾項',
      startingQuiz: '安全發卷中...',
      startPracticeBtn: '開始主題刷題',
      mockKicker: '1:1 仿真電腦機考（HKSI CBE）',
      mockHeading: (q, min, pct) => `${q} 題 · ${min} 分鐘 · ${pct}% 及格目標線`,
      mockDesc:
        '完整還原 HKSI 試場規則：考試期間不提前揭曉答案，支援選項刪去法、標記覆核、中英即時對照與斷網無損復原；交卷後自動存入作答歷史並產出完整章節診斷成績單。',
      mockPoolLabel: '選擇隔離平行模擬卷（與日常練習零重疊，開考後鎖定版本快照）',
      mockPoolOption: (index, code) => `平行模擬卷 Mock ${index}（${code}）`,
      mockFooterNote: '伺服器端嚴格計時與判題，交卷前絕不下發正解至瀏覽器',
      startMockBtn: '開始 1:1 仿真機考',
      mistakesKicker: '智慧錯題本',
      mistakesHeading: count => `待攻克錯題（共 ${count} 題）`,
      mistakesDescPrefix: '凡在練習或模擬考中答錯的題目皆會自動收錄；同一題',
      mistakesDescStrong: '連續答對 2 次',
      mistakesDescSuffix: '即自動移出錯題本。',
      mistakesLoading: '載入錯題中...',
      mistakesDrillAll: count => `一鍵重刷全部錯題（${count} 題）`,
      mistakesDrillTopic: (topic, count) => `重刷 ${topic} 錯題（${count} 題）`,
      mistakesEmptyTitle: '目前沒有待攻克錯題',
      mistakesEmptyDesc: '在「日常主題刷題」或「1:1 仿真機考」中答錯的題目，會自動出現在這裡方便集中消滅。',
      mistakesEmptyCta: '前往日常主題刷題',
      allTopicsCount: count => `全部章節（${count}）`,
      wrongTimes: count => `累計答錯 ${count} 次`,
      streakProgress: streak => `移出進度 ${streak}/2`,
      historyKicker: '作答歷史紀錄',
      historyHeading: count => `已批改場次（共 ${count} 筆）`,
      historyDesc: '每次交卷自動保留完整得分、章節表現與當次詳解，點擊任一場次即可隨時重看或重新下載診斷成績單。',
      historyLocalBanner: '目前僅存於本機 · 登入開啟雲端同步',
      historyEmptyTitle: '尚無作答歷史紀錄',
      historyEmptyDesc: '完成任一場「日常主題刷題」或「1:1 仿真機考」並交卷批改後，系統會自動在此保存紀錄。',
      historyEmptyCta: '立即開始刷題',
      subModeExamSim: '仿真機考',
      subModeMistake: '錯題重刷',
      subModePractice: '主題刷題',
      historyScore: (pct, passed) => `得分 ${pct}%（${passed ? '達標' : '待加強'}）`,
      historyCorrect: n => `答對 ${n}`,
      historyWrong: n => `答錯 ${n}`,
      historySkipped: n => `未答 ${n}`,
      historyTotal: n => `共 ${n} 題`,
      viewReportBtn: '查看診斷與解析',
      posterBtn: '成績單',
      posterAria: '下載此場診斷成績單',
      deleteHistoryAria: '刪除此筆紀錄',
      questionIndex: (current, total) => `第 ${current} / ${total} 題`,
      flagged: '已標記',
      flagForReview: '標記覆核',
      reported: '已反饋',
      reportIssue: '錯題反饋',
      strikeAria: key => `劃掉排除選項 ${key}`,
      strikeTitle: '刪去法：劃掉排除此干擾項（亦可直接對選項按滑鼠右鍵）',
      strikeShortLabel: '劃掉',
      shortcutHintDesktop: '快捷鍵：A–D / 1–4 選答 · ←/→ 切換題目 · F 標記覆核',
      timerWarn5Min: '提醒：剩餘時間不足 5 分鐘，請留意未作答與已標記題目。',
      timerWarn1Min: '最後 1 分鐘！時間歸零時系統將自動交卷並鎖定答案。',
      timeRemaining: '剩餘時間',
      timeElapsed: '已用時間',
      calculator: '計算機',
      calcBasic: '基本',
      calcScientific: '科學',
      calcDigitGrouping: '千分位',
      calcCopy: '複製',
      calcCopied: '已複製',
      calcClose: '關閉計算機',
      mobileNavBtn: '題號',
      exitConfirmTitle: '確定暫時離開目前測驗？',
      exitConfirmDescMock: '離開後 1:1 仿真機考的後端倒數計時仍會繼續運行；你目前的作答與標記已暫存在本機，稍後可於大廳恢復。',
      exitConfirmDescPractice: '你目前的作答與劃線已自動暫存在本機，隨時可返回大廳恢復繼續練習。',
      exitConfirmLeave: '確認返回總覽',
      discardConfirmMsg: '確定放棄這份暫存的未完成試卷？清除後無法復原。',
      deleteHistoryConfirmMsg: '確定刪除此筆作答歷史紀錄？刪除後無法復原。',
      correctBanner: '答對！',
      wrongBanner: '答錯（已自動加入智慧錯題本）',
      correctAnswerLabel: key => `（正確答案：${key}）`,
      statutoryRefLabel: '公開法規依據：',
      breakdownTitle: '法規條文與考場陷阱深度拆解',
      breakdownLoading: '載入中...',
      breakdownExpandBtn: '展開考場排除要點',
      prevQuestion: '上一題',
      nextQuestion: '下一題',
      gradingBusy: '批改中...',
      submitAndViewReport: '交卷並查看診斷報告',
      navigatorTitle: (answered, total) => `題號導覽（已答 ${answered} / ${total}）`,
      navigatorJumpAria: n => `跳至第 ${n} 題`,
      submitEarlyBtn: '提前交卷批改',
      submitConfirmTitle: '確認現在交卷並批改？',
      submitConfirmDescMock: '交卷後將立即結束本次 1:1 仿真機考並進行最終判分，無法再返回修改答案。',
      submitConfirmDescPractice: '交卷後將結算本次練習並產生章節診斷報告，未作答題目會預設隱藏答案供後續補做。',
      submitConfirmAnswered: '已作答',
      submitConfirmUnanswered: '未作答',
      submitConfirmFlagged: '已標記覆核',
      submitConfirmJumpUnanswered: '跳至第 1 題未答題',
      submitConfirmJumpFlagged: '跳至已標記題目',
      submitConfirmKeepWorking: '繼續作答',
      submitConfirmSubmitNow: '確認交卷批改',
      resultFromHistory: (label, date) => `歷史紀錄回顧：${label}（${date}）`,
      resultSaved: (label, synced) =>
        `✓ 本次作答（${label}）已自動保存至「作答歷史」${synced ? '並同步至雲端' : ''}`,
      goHistoryList: '前往作答歷史列表 →',
      resultPassed: pct => `達平台練習目標（≥ ${pct}% 及格線）`,
      resultFailed: pct => `未達 ${pct}% 目標線，答錯題目已收錄至智慧錯題本`,
      resultAnsweredOf: (answered, total) => `（已作答 ${answered} / ${total} 題）`,
      resultCorrectPill: n => `答對 ${n} 題`,
      resultWrongPill: n => `答錯 ${n} 題`,
      resultSkippedPill: n => `未作答 ${n} 題`,
      resultDisclaimer: ver =>
        `說明：以上為本次測驗觀察得分與章節表現，不代表官方通過概率預測（鎖定題庫版本：${ver}）。`,
      downloadPosterBtn: '下載診斷成績單',
      retakeWrongBtn: n => `重刷本次錯題（${n}）`,
      backLobbyBtn: '返回刷題大廳',
      topicBreakdownTitle: count => `各考綱章節觀察得分（共 ${count} 章）`,
      wrongTabLabel: n => `本次答錯詳解（${n} 題）`,
      skippedTabLabel: n => `未作答題目（${n} 題 · 預設隱藏答案）`,
      redoSkippedBtn: n => `補做這 ${n} 道未答題`,
      wrongEmptyNoneAnswered: '本次尚未作答任何題目。',
      wrongEmptyAllCorrect: '太棒了！已作答的題目全數答對，沒有答錯題目。',
      wrongEmptyHasSkipped: n =>
        `另有 ${n} 題未作答（已預設隱藏答案以避免劇透，可切換上方分頁查看或補做）。`,
      reviewPos: (pos, topic, id) => `第 ${pos} 題 · ${topic} · ${id}`,
      yourAnswer: '你的答案：',
      correctAnswerPrefix: '正確答案：',
      skippedNoticePrefix: '為避免劇透影響後續刷題效果，未作答題目',
      skippedNoticeStrong: '預設不展示正確答案與解析',
      skippedNoticeSuffix: '。建議直接點擊右上角「補做未答題」，或針對單題手動點擊「揭曉答案」。',
      unansweredTag: '未作答',
      hideAnswer: '隱藏答案',
      revealAnswer: '揭曉答案',
      reportModalTitle: '錯題反饋',
      reportModalSubtitle: id => `題號：${id}（原因與說明皆可選填，直接送出亦可）`,
      reportReasonLabel: '問題類型（選填）',
      reportReasons: {
        wrong_answer: '答案有誤',
        outdated_law: '法規已過時',
        ambiguous: '題意／選項不清',
        typo: '錯字／翻譯問題',
        other: '其他',
      },
      reportDetailLabel: '補充原因（選填，可留空）',
      reportDetailPlaceholder: '例如：答案應為 B、條文已修訂或文字有誤…（不填也可直接按送出）',
      reportSubmitting: '送出中...',
      reportSubmitBtn: '送出反饋',
    },
  },

  'zh-Hans': {
    common: {
      langLabel: '显示语言',
      close: '关闭窗口',
      cancel: '取消',
      loading: '加载中...',
      networkError: '网络连接异常，请稍后再试。',
      freePlan: '免费体验版',
      allAccessUnlocked: '已开通全站完整权益',
    },
    catalog: {
      subtitle: "独立备试平台",
      navGuides: '免费考点百科',
      navAccount: '报销收据 / 考期',
      navRedeem: 'FPS / 兑换码解锁',
      signInSync: '登录同步',
      menuOpenAria: '打开导航菜单',
      menuCloseAria: '关闭导航菜单',
      heroBadge: "独立备试平台，非官方试题",
      heroTitlePrefix: "严选练习题，",
      heroTitleHighlight: "看懂选项的差别。",
      heroDesc: "准备香港证券及期货从业员资格考试？先试一道精选题，看看考点和法规出处，再选择适合自己的练习。",
      heroPrimaryCta: "开始免费练习",
      heroSecondaryCta: "查看适用考期",
      sample: "精选例题",
      peek: "查看考点与出处",
      previewNote: "可试选一项。例题不计分，正式练习可查看解析。",
      p1Source: "内幕消息的价格敏感性 · 《证券及期货条例》第 245 条",
      p5Source: "合资格新上市申请的短期豁免 · 联交所《联交所延长新上市申请有效期》公告",
      p1Date: "v3.6 适用于 2027 年 2 月 15 日起的考试。此前应考适用 v3.5。",
      checkDate: "核对考纲及适用日期",
      freeCount: "免费题数",
      methodTitle: "一道题，怎样入选？",
      distinguish: "挑出容易混淆的考点",
      distinguishText: "把相近的规则放回实际情境，分辨哪些条件会影响判断。",
      sources: "核对法规与版本",
      sourcesText: "对照条文或监管文件，核对适用范围、版本和例外。",
      bilingual: "分开复核中英文",
      bilingualText: "卷一中英文题目分开复核，再比对题干条件、选项及解释。",
      continueStudy: "继续上次的练习",
      myPapers: "我的考卷",
      studyLog: "本机温习记录",
      position: "目前题号",
      validTo: "有效至",
      latest: "最近成绩",
      weakest: "上次最弱章节",
      emptyHistory: "完成首次练习后，这里会显示成绩和章节表现。",
      resume: "继续作答",
      mockHome: "限时模考",
      openPaper: "开始练习",
      liveSectionTitle: "考卷与适用考期",
      liveSectionDesc: "按牌照类别筛选。繁体中文及英文为考试语言，简体中文供温习辅助。",
      trackAll: '全部考科',
      track14: 'Type 1/4 证券 (1+7+8 / RO+2)',
      track6: 'Type 6 机构融资 (1+5+11)',
      track9: 'Type 9 资产管理 (1+6+12)',
      liveEmptyForTrack: '此牌照组合目前开放 Paper 1 核心法规卷，其余考科正按路线图陆续推出。',
      examTypeRegulatory: '法规卷',
      examTypePractical: '实务卷',
      statOfficialFormat: '正式题数 / 及格线',
      statOfficialFormatVal: (q, pct) => `${q} 题 · ${pct}%`,
      statDuration: '官方考试时限',
      statDurationVal: min => `${min} 分钟`,
      statBankStatus: '目前题库状态',
      statBankUnlocked: total => `已解锁 ${total} 题`,
      statBankFree: (total, free) => `${total} 题（免费 ${free} 题）`,
      ctaEnterFull: '进入完整题库 / 仿真机考',
      ctaStartTrial: '免费试刷 / 进入模考',
      roadmapTitle: '后续开放路线图（筹备中）',
      roadmapDesc: '以下 HKSI LE 考科正在进行双语法源核对与盲审，上线后即会于此开放试刷。',
      roadmapBadge: '筹备中',
      roadmapMeta: (q, min) => `${q} 题 · ${min} 分钟`,
      pricingTitle: '透明一次性 Pass 定价（无自动续费陷阱）',
      pricingDesc:
        '支持信用卡 / Apple Pay（Lemon Squeezy 个人合规代收）与 0% 手续费香港 FPS 转数快 / PayMe 兑换码解锁。目前开放单科通行证（Paper 1、Paper 5），跨卷套票将于对应考科全数上线后开放。',
      recommendedBadge: '最多考生选择',
      comingSoonBundleBadge: '随新考科上线开放',
      selectExamLabel: '选择开通考科',
      selectExamOption: (code, total) => `HKSI ${code}（${total.toLocaleString()} 题）`,
      allAccessActive: '✓ 已开通全站完整权益',
      viewAccountReceipts: '查看收据与备考进度',
      payCardCta: '信用卡 / Apple Pay 立即开通',
      payFpsCta: 'FPS 转数快 / PayMe 兑换',
      bundleGatedNote: '目前上线 Paper 1 与 Paper 5；为保障权益，跨卷套票将于对应考科齐备后开放购买。',
      bundleGatedCta: '暂未开放购买（考科筹备中）',
      legalPrefix: '付款即表示你已阅读并同意本平台之 ',
      legalTerms: '服务条款、7 天退款政策与责任上限免责声明',
      legalAnd: ' 及 ',
      legalPrivacy: '隐私政策与个人资料收集声明（PICS）',
      legalSuffix: '。付款后可于「报销收据 / 考期」页面自助填写公司抬头下载正式 PDF 收据。',
      disclaimer:
        '非官方声明：Quz Learning 为独立考牌学习平台，所有模拟试题与解析均依据香港公开法例（SFO、CO、AMLO）及公开监管守则原创编写，与香港证券及投资学会（HKSI）或香港证监会（SFC）无任何官方隶属或认可关系，亦不构成正式法律或合规意见。',
      fpsModalTitlePlan: plan => `FPS 转数快开通 · ${plan}`,
      fpsModalTitleRedeem: '输入 FPS / B2B 兑换码解锁',
      fpsModalDesc: '0% 手续费香港 FPS 转数快通道，完成核销即时全站同步开通权益并支持开立公司报销收据。',
      fpsTargetExam: '选择开通考科',
      fpsAmountLabel: '应付金额（一次性，无续费）',
      fpsIdLabel: receiver => `FPS 转数快识别码（${receiver}）`,
      fpsIdFallback: '请联系客服获取最新 FPS 收款码',
      fpsRefLabel: '转账备注（Reference）',
      copied: '已复制',
      fpsWhatsappCta: '通过 WhatsApp 发送转账截图领取兑换码',
      fpsWhatsappMsg: (amount, ref) =>
        `你好，我已完成 FPS 转账 HK$${amount}（备注：${ref}），请发送兑换码。`,
      redeemInputLabel: '已有兑换码？输入并立即开通：',
      redeemInputPlaceholder: '例如：QUZ-XXXX-XXXX',
      redeemBusy: '核销中...',
      redeemSubmit: '立即解锁',
      redeemFailed: '兑换失败',
      redeemSuccess: plan => `已成功解锁：${plan}！所有页面权益已同步更新。`,
      redeemStartPractice: '立即开始刷题 →',
      redeemDownloadReceipt: '下载公司报销收据',
      checkoutFallbackNotice: '请改用 FPS 转数快通道开通。',
    },
    auth: {
      title: '登录 / 创建学习账户',
      desc: '登录后可跨手机与电脑同步你的错题本、模考历史成绩、弱点诊断与付费 Pass 权益。',
      guestNotice: '目前为免登录体验模式：云端账户同步暂未启用，你仍可直接刷题、使用本机错题本并通过兑换码解锁完整题库。',
      googleBtn: '使用 Google 一键登录',
      divider: '或使用 Email 验证码（免密码）',
      emailPlaceholder: 'your@email.com',
      sendOtpBusy: '发送中...',
      sendOtpBtn: '发送一次性验证码',
      otpPlaceholder: '输入 Email 收到的验证码',
      changeEmailBtn: '更换 Email',
      verifyBusy: '验证中...',
      verifyBtn: '确认并登录',
      otpSentOk: '一次性验证码已寄出，请查看你的 Email 并输入验证码。',
      sendFailed: msg => `发送失败：${msg}`,
      verifyFailed: msg => `验证失败：${msg}`,
      guestUnavailable: '目前为免登录体验模式，云端登录暂未启用，作答记录会安全保存在本机浏览器。',
    },
    account: {
      backHome: '返回首页与题库',
      pageTitle: '账户权益、报销收据与备考设置',
      goPaper1: '前往 Paper 1 刷题 →',
      statusLabel: '目前通行证状态',
      validUntil: date => `有效期限至：${date}（单次买断・无自动续费）`,
      upgradeCta: '升级解锁完整题库与报销收据',
      examDateLabel: '目标考试日期（购后选填，系统自动倒推每日练习配额）',
      examDatePacing: (days, quota) => `距离考试还有 ${days} 天 · 建议每日完成 ${quota} 题练习＋错题复习`,
      saveDateBtn: '保存考期设置',
      dateSaved: '已更新目标考期与每日建议练习配额。',
      dateCleared: '已清除目标考期设置。',
      dateSaveError: '无法保存至浏览器缓存。',
      receiptTitle: '一键自助公司报销收据（PDF Official Receipt）',
      receiptDesc: '支持填写券商／银行／资管公司报销抬头与考生姓名，生成后仅限修订 1 次以确保财务凭证合规。',
      printPdfBtn: '打印 / 另存为 PDF 收据',
      companyLabel: '公司报销抬头（Company Name，个人报销可留空）',
      companyPlaceholder: '例如：ABC Securities (HK) Limited',
      candidateLabel: '考生姓名（Candidate Full Name）*',
      candidatePlaceholder: '例如：CHAN Tai Man',
      receiptIssuedHint: (num, rem) => `目前已开立编号 ${num}（剩余可修订次数：${rem} 次）`,
      receiptLockedHint: '开通付费 Pass 后即可立即开立正式收据',
      receiptUpdateBtn: '更新收据抬头（限 1 次）',
      receiptCreateBtn: '立即开立正式收据',
      receiptUpdatedOk: '已更新报销收据抬头（已完成唯一 1 次修订并锁定版本）。',
      receiptCreatedOk: '已成功生成正式报销收据！点击右方按钮即可打印或另存为 PDF。',
      receiptFailed: '无法开立收据，请稍后再试。',
      refundTitle: '7 天冷静期退款申请（透明资格核验）',
      refundDesc: '符合「购买 7 天内、累计作答少于 20 题且未开启全真模拟考」条件之订单，可提交申请由后台原路退还款项。',
      refundAnsweredBadge: n => `本机累计作答：${n} / 20 题上限`,
      refundMocksBadge: n => `已开启模考：${n} / 0 次上限`,
      refundEmailPlaceholder: '联系与收款通知邮箱 *',
      refundReasonPlaceholder: '退款原因（例如：误购考科／改期不考）',
      refundGuardNote: '人工复核防盗刷保护已启用，核准后即时撤销通行证',
      refundSubmitting: '提交中...',
      refundSubmitBtn: '提交退款申请',
      refundSentDefault: '已提交申请',
      accountLoadError: '无法读取当前账户权益与收据资料，请检查网络连接后重试。',
      retryBtn: '重新加载',
      extensionTitle: '未过凭成绩单免费续期 90 天申请（90-Day Pass Guarantee）',
      extensionDesc:
        '凡购买 90 天安心 Pass、3 科组合或年费 Pro 之考生，若于有效期内应考未过，填写下方资料后即可凭 HKSI 成绩单核验免费延长 90 天。',
      extensionPdpoNote: 'HK PDPO 隐私保护：核验用成绩单截图将于完成审核后 7 天内自动永久删除，绝不向任何第三方或雇主披露。',
      extensionExamLabel: '申请续期考科',
      extensionDateLabel: '实际应考日期 *',
      extensionEmailLabel: '联系邮箱（接收核验指引与续期确认）*',
      extensionRefLabel: 'HKSI 成绩单参考编号（选填）',
      extensionRefPlaceholder: '例如：HKSI 成绩通知日期或考生参考编号',
      extensionSubmitting: '提交中...',
      extensionSubmitBtn: '提交 90 天免费续期申请',
      extensionSentDefault: '已提交续期申请，请留意邮箱核验通知。',
    },
    workspace: {
      backCatalog: '返回科目总览',
      offlineBadge: pending => `离线暂存中（待同步 ${pending}）`,
      syncing: '同步中...',
      synced: '已云端同步',
      signInSync: '登录同步进度',
      bilingualToggle: '中英对照',
      resumeTitle: (isMock, answered, total) =>
        `检测到上次未完成的${isMock ? ' 1:1 仿真机考' : '刷题练习'}（已答 ${answered} / ${total} 题）`,
      resumeDesc: '系统已自动保存你的作答进度、删去法划线与后端剩余时间，可无损继续作答。',
      resumeBtn: '无损恢复作答',
      discardBtn: '放弃旧卷',
      entitledBanner: total => `已解锁完整题库（共 ${total} 题）`,
      freeBanner: (free, total) => `免费体验模式（精选 ${free} / ${total} 题）`,
      receiptShortcut: '公司报销收据',
      viewPlans: '查看方案',
      hideRedeem: '收起兑换码',
      openRedeem: '兑换码解锁',
      redeemPlaceholder: '输入 FPS / B2B 兑换码',
      redeemConfirm: '确认解锁',
      statAnsweredTitle: '累计练习题次',
      statAnsweredUnit: '题次',
      statCloudConnected: '已关联账号并支持跨设备同步',
      statLocalOnly: '本机即时保存 · 登录可跨设备同步',
      statMistakesTitle: '智能错题本',
      statMistakesAction: '前往攻克 →',
      statMistakesUnit: '题待攻克',
      statMistakesHint: '连续答对 2 次自动移出错题本',
      statHistoryTitle: '作答历史记录',
      statHistoryAction: '查看全部 →',
      statHistoryUnit: '场已批改',
      statHistoryLatest: (pct, date) => `最近一次：${pct}%（${date}）`,
      statHistoryEmptyHint: '交卷后自动保存，随时回看与下载成绩单',
      tabNavAria: '刷题工作台主要功能分页',
      tabPractice: '日常主题刷题',
      tabExamSim: '1:1 仿真机考',
      tabMistakes: '智能错题本',
      tabHistory: '作答历史',
      practiceKicker: '日常主题刷题',
      practiceHeading: '按章节专项练习 · 即时判题与法条拆解',
      practiceDesc: '与模拟考题池严格隔离，每答完一题立即揭晓法规依据；答错题目会自动同步至「智能错题本」。',
      topicLabel: '考纲章节（Topic）',
      allTopics: '全部章节',
      topicCountOption: (name, count) => `${name}（${count} 题）`,
      difficultyLabel: '难度（Difficulty）',
      allDifficulties: '全部难度',
      countLabel: freeLimited => `单次题数${freeLimited ? '（免费上限 20）' : ''}`,
      countOption: n => `${n} 题`,
      practiceFooterNote: '动态洗牌 A/B/C/D 选项，支持右键或按钮划掉排除干扰项',
      startingQuiz: '安全发卷中...',
      startPracticeBtn: '开始主题刷题',
      mockKicker: '1:1 仿真电脑机考（HKSI CBE）',
      mockHeading: (q, min, pct) => `${q} 题 · ${min} 分钟 · ${pct}% 及格目标线`,
      mockDesc:
        '完整还原 HKSI 试场规则：考试期间不提前揭晓答案，支持选项删去法、标记复核、中英即时对照与断网无损复原；交卷后自动存入作答历史并产出完整章节诊断成绩单。',
      mockPoolLabel: '选择隔离平行模拟卷（与日常练习零重叠，开考后锁定版本快照）',
      mockPoolOption: (index, code) => `平行模拟卷 Mock ${index}（${code}）`,
      mockFooterNote: '服务器端严格计时与判题，交卷前绝不下发正解至浏览器',
      startMockBtn: '开始 1:1 仿真机考',
      mistakesKicker: '智能错题本',
      mistakesHeading: count => `待攻克错题（共 ${count} 题）`,
      mistakesDescPrefix: '凡在练习或模拟考中答错的题目皆会自动收录；同一题',
      mistakesDescStrong: '连续答对 2 次',
      mistakesDescSuffix: '即自动移出错题本。',
      mistakesLoading: '加载错题中...',
      mistakesDrillAll: count => `一键重刷全部错题（${count} 题）`,
      mistakesDrillTopic: (topic, count) => `重刷 ${topic} 错题（${count} 题）`,
      mistakesEmptyTitle: '目前没有待攻克错题',
      mistakesEmptyDesc: '在「日常主题刷题」或「1:1 仿真机考」中答错的题目，会自动出现在这里方便集中消灭。',
      mistakesEmptyCta: '前往日常主题刷题',
      allTopicsCount: count => `全部章节（${count}）`,
      wrongTimes: count => `累计答错 ${count} 次`,
      streakProgress: streak => `移出进度 ${streak}/2`,
      historyKicker: '作答历史记录',
      historyHeading: count => `已批改场次（共 ${count} 笔）`,
      historyDesc: '每次交卷自动保留完整得分、章节表现与当次详解，点击任一场次即可随时重看或重新下载诊断成绩单。',
      historyLocalBanner: '目前仅存于本机 · 登录开启云端同步',
      historyEmptyTitle: '尚无作答历史记录',
      historyEmptyDesc: '完成任一场「日常主题刷题」或「1:1 仿真机考」并交卷批改后，系统会自动在此保存记录。',
      historyEmptyCta: '立即开始刷题',
      subModeExamSim: '仿真机考',
      subModeMistake: '错题重刷',
      subModePractice: '主题刷题',
      historyScore: (pct, passed) => `得分 ${pct}%（${passed ? '达标' : '待加强'}）`,
      historyCorrect: n => `答对 ${n}`,
      historyWrong: n => `答错 ${n}`,
      historySkipped: n => `未答 ${n}`,
      historyTotal: n => `共 ${n} 题`,
      viewReportBtn: '查看诊断与解析',
      posterBtn: '成绩单',
      posterAria: '下载此场诊断成绩单',
      deleteHistoryAria: '删除此笔记录',
      questionIndex: (current, total) => `第 ${current} / ${total} 题`,
      flagged: '已标记',
      flagForReview: '标记复核',
      reported: '已反馈',
      reportIssue: '错题反馈',
      strikeAria: key => `划掉排除选项 ${key}`,
      strikeTitle: '删去法：划掉排除此干扰项（亦可直接对选项按鼠标右键）',
      strikeShortLabel: '划掉',
      shortcutHintDesktop: '快捷键：A–D / 1–4 选答 · ←/→ 切换题目 · F 标记复核',
      timerWarn5Min: '提醒：剩余时间不足 5 分钟，请留意未作答与已标记题目。',
      timerWarn1Min: '最后 1 分钟！时间归零时系统将自动交卷并锁定答案。',
      timeRemaining: '剩余时间',
      timeElapsed: '已用时间',
      calculator: '计算器',
      calcBasic: '基本',
      calcScientific: '科学',
      calcDigitGrouping: '千分位',
      calcCopy: '复制',
      calcCopied: '已复制',
      calcClose: '关闭计算器',
      mobileNavBtn: '题号',
      exitConfirmTitle: '确定暂时离开当前测验？',
      exitConfirmDescMock: '离开后 1:1 仿真机考的后端倒计时仍会继续运行；你当前的作答与标记已暂存在本机，稍后可于大厅恢复。',
      exitConfirmDescPractice: '你当前的作答与划线已自动暂存在本机，随时可返回大厅恢复继续练习。',
      exitConfirmLeave: '确认返回总览',
      discardConfirmMsg: '确定放弃这份暂存的未完成试卷？清除后无法复原。',
      deleteHistoryConfirmMsg: '确定删除此笔作答历史记录？删除后无法复原。',
      correctBanner: '答对！',
      wrongBanner: '答错（已自动加入智能错题本）',
      correctAnswerLabel: key => `（正确答案：${key}）`,
      statutoryRefLabel: '公开法规依据：',
      breakdownTitle: '法规条文与考场陷阱深度拆解',
      breakdownLoading: '加载中...',
      breakdownExpandBtn: '展开考场排除要点',
      prevQuestion: '上一题',
      nextQuestion: '下一题',
      gradingBusy: '批改中...',
      submitAndViewReport: '交卷并查看诊断报告',
      navigatorTitle: (answered, total) => `题号导览（已答 ${answered} / ${total}）`,
      navigatorJumpAria: n => `跳至第 ${n} 题`,
      submitEarlyBtn: '提前交卷批改',
      submitConfirmTitle: '确认现在交卷并批改？',
      submitConfirmDescMock: '交卷后将立即结束本次 1:1 仿真机考并进行最终判分，无法再返回修改答案。',
      submitConfirmDescPractice: '交卷后将结算本次练习并生成章节诊断报告，未作答题目会默认隐藏答案供后续补做。',
      submitConfirmAnswered: '已作答',
      submitConfirmUnanswered: '未作答',
      submitConfirmFlagged: '已标记复核',
      submitConfirmJumpUnanswered: '跳至第 1 题未答题',
      submitConfirmJumpFlagged: '跳至已标记题目',
      submitConfirmKeepWorking: '继续作答',
      submitConfirmSubmitNow: '确认交卷批改',
      resultFromHistory: (label, date) => `历史记录回顾：${label}（${date}）`,
      resultSaved: (label, synced) =>
        `✓ 本次作答（${label}）已自动保存至「作答历史」${synced ? '并同步至云端' : ''}`,
      goHistoryList: '前往作答历史列表 →',
      resultPassed: pct => `达平台练习目标（≥ ${pct}% 及格线）`,
      resultFailed: pct => `未达 ${pct}% 目标线，答错题目已收录至智能错题本`,
      resultAnsweredOf: (answered, total) => `（已作答 ${answered} / ${total} 题）`,
      resultCorrectPill: n => `答对 ${n} 题`,
      resultWrongPill: n => `答错 ${n} 题`,
      resultSkippedPill: n => `未作答 ${n} 题`,
      resultDisclaimer: ver =>
        `说明：以上为本次测验观察得分与章节表现，不代表官方通过概率预测（锁定题库版本：${ver}）。`,
      downloadPosterBtn: '下载诊断成绩单',
      retakeWrongBtn: n => `重刷本次错题（${n}）`,
      backLobbyBtn: '返回刷题大厅',
      topicBreakdownTitle: count => `各考纲章节观察得分（共 ${count} 章）`,
      wrongTabLabel: n => `本次答错详解（${n} 题）`,
      skippedTabLabel: n => `未作答题目（${n} 题 · 默认隐藏答案）`,
      redoSkippedBtn: n => `补做这 ${n} 道未答题`,
      wrongEmptyNoneAnswered: '本次尚未作答任何题目。',
      wrongEmptyAllCorrect: '太棒了！已作答的题目全数答对，没有答错题目。',
      wrongEmptyHasSkipped: n =>
        `另有 ${n} 题未作答（已默认隐藏答案以避免剧透，可切换上方分页查看或补做）。`,
      reviewPos: (pos, topic, id) => `第 ${pos} 题 · ${topic} · ${id}`,
      yourAnswer: '你的答案：',
      correctAnswerPrefix: '正确答案：',
      skippedNoticePrefix: '为避免剧透影响后续刷题效果，未作答题目',
      skippedNoticeStrong: '默认不展示正确答案与解析',
      skippedNoticeSuffix: '。建议直接点击右上角「补做未答题」，或针对单题手动点击「揭晓答案」。',
      unansweredTag: '未作答',
      hideAnswer: '隐藏答案',
      revealAnswer: '揭晓答案',
      reportModalTitle: '错题反馈',
      reportModalSubtitle: id => `题号：${id}（原因与说明皆可选填，直接提交亦可）`,
      reportReasonLabel: '问题类型（选填）',
      reportReasons: {
        wrong_answer: '答案有误',
        outdated_law: '法规已过时',
        ambiguous: '题意／选项不清',
        typo: '错字／翻译问题',
        other: '其他',
      },
      reportDetailLabel: '补充原因（选填，可留空）',
      reportDetailPlaceholder: '例如：答案应为 B、条文已修订或文字有误…（不填也可直接按提交）',
      reportSubmitting: '提交中...',
      reportSubmitBtn: '提交反馈',
    },
  },

  en: {
    common: {
      langLabel: 'Display language',
      close: 'Close dialog',
      cancel: 'Cancel',
      loading: 'Loading...',
      networkError: 'Network error. Please try again.',
      freePlan: 'Free Trial',
      allAccessUnlocked: 'All-Access Unlocked',
    },
    catalog: {
      subtitle: "Independent exam prep",
      navGuides: 'Study Guides',
      navAccount: 'Receipts & Exam Date',
      navRedeem: 'FPS / Redeem Code',
      signInSync: 'Sign In',
      menuOpenAria: 'Open navigation menu',
      menuCloseAria: 'Close navigation menu',
      heroBadge: "Independent practice, not official questions",
      heroTitlePrefix: "Selected questions.",
      heroTitleHighlight: "Clearer choices.",
      heroDesc: "Preparing for the Hong Kong securities and futures licensing exams? Try a sample and see which rule it tests.",
      heroPrimaryCta: "Start free practice",
      heroSecondaryCta: "Check exam dates",
      sample: "Sample question",
      peek: "Topic and source",
      previewNote: "Choose one option. This sample is ungraded. Start practice for explanations.",
      p1Source: "Price sensitivity of inside information · Securities and Futures Ordinance, section 245",
      p5Source: "Temporary waiver for eligible listing applications · Stock Exchange announcement on extending listing application validity",
      p1Date: "v3.6 applies from 15 February 2027. Earlier exams use v3.5.",
      checkDate: "Check syllabus and dates",
      freeCount: "Free questions",
      methodTitle: "How we choose questions",
      distinguish: "Distinguish similar rules",
      distinguishText: "Apply similar rules to a scenario and identify the facts that change the outcome.",
      sources: "Check the source",
      sourcesText: "Check scope, versions and exceptions against legislation and regulatory publications.",
      bilingual: "Review both languages",
      bilingualText: "For Paper 1 we review each language separately, then compare conditions, choices and explanations.",
      continueStudy: "Continue where you left off",
      myPapers: "My papers",
      studyLog: "Study on this device",
      position: "Current question",
      validTo: "Valid until",
      latest: "Last score",
      weakest: "Last session’s weakest topic",
      emptyHistory: "Finish a session to see your score and topic results here.",
      resume: "Resume",
      mockHome: "Timed mock",
      openPaper: "Start practice",
      liveSectionTitle: "Papers and exam dates",
      liveSectionDesc: "Filter by licence type. Exams use Traditional Chinese and English. Simplified Chinese is a study aid.",
      trackAll: 'All Papers',
      track14: 'Type 1/4 Securities (1+7+8 / RO+2)',
      track6: 'Type 6 Corp Finance (1+5+11)',
      track9: 'Type 9 Asset Mgmt (1+6+12)',
      liveEmptyForTrack: 'Paper 1 (core regulation) is live for this track; additional papers are on the roadmap below.',
      examTypeRegulatory: 'Regulatory',
      examTypePractical: 'Practical',
      statOfficialFormat: 'Exam Format / Pass Mark',
      statOfficialFormatVal: (q, pct) => `${q} Qs · ${pct}%`,
      statDuration: 'Official Time Limit',
      statDurationVal: min => `${min} min`,
      statBankStatus: 'Question Bank',
      statBankUnlocked: total => `${total.toLocaleString()} Qs Unlocked`,
      statBankFree: (total, free) => `${total.toLocaleString()} Qs (${free} free)`,
      ctaEnterFull: 'Open Full Bank & CBE Mock',
      ctaStartTrial: 'Start Free Trial / Mock',
      roadmapTitle: 'Upcoming HKSI LE Roadmap',
      roadmapDesc: 'These papers are undergoing bilingual statutory verification and blind review before launch.',
      roadmapBadge: 'In Preparation',
      roadmapMeta: (q, min) => `${q} Qs · ${min} min`,
      pricingTitle: 'One-Time Fixed-Term Passes (No Auto-Renewal)',
      pricingDesc:
        'Pay by Card / Apple Pay (Lemon Squeezy) or 0%-fee Hong Kong FPS / PayMe redemption code. Single-exam passes are live for Paper 1 & Paper 5; multi-paper bundles unlock once all included papers launch.',
      recommendedBadge: 'Most Popular',
      comingSoonBundleBadge: 'Unlocks as Papers Launch',
      selectExamLabel: 'Select Paper',
      selectExamOption: (code, total) => `HKSI ${code} (${total.toLocaleString()} Qs)`,
      allAccessActive: '✓ All-Access Unlocked',
      viewAccountReceipts: 'View Receipts & Study Plan',
      payCardCta: 'Unlock via Card / Apple Pay',
      payFpsCta: 'Pay via HK FPS / Redeem Code',
      bundleGatedNote: 'Paper 1 and Paper 5 are live today. Multi-paper bundles open once all included papers launch.',
      bundleGatedCta: 'Coming Soon (Papers in Preparation)',
      legalPrefix: 'By purchasing, you agree to our ',
      legalTerms: 'Terms of Service, 7-Day Refund Policy & Liability Cap',
      legalAnd: ' and ',
      legalPrivacy: 'Privacy Policy & PICS',
      legalSuffix: '. Generate a company-titled PDF reimbursement receipt anytime under Receipts & Exam Date.',
      disclaimer:
        'Non-affiliation notice: Quz Learning is an independent exam-prep platform. All mock questions and explanations are authored from public Hong Kong ordinances (SFO, CO, AMLO) and regulatory codes. Not affiliated with or endorsed by HKSI Institute or the SFC, and not legal or compliance advice.',
      fpsModalTitlePlan: plan => `HK FPS Transfer · ${plan}`,
      fpsModalTitleRedeem: 'Redeem FPS / B2B Access Code',
      fpsModalDesc: '0% fee Hong Kong FPS transfer. Redeeming activates access immediately with self-serve PDF reimbursement receipts.',
      fpsTargetExam: 'Select Paper',
      fpsAmountLabel: 'Amount Due (One-time, no renewal)',
      fpsIdLabel: receiver => `FPS Identifier (${receiver})`,
      fpsIdFallback: 'Contact support for the latest FPS ID',
      fpsRefLabel: 'Transfer Reference',
      copied: 'Copied',
      fpsWhatsappCta: 'Send FPS Receipt via WhatsApp for Access Code',
      fpsWhatsappMsg: (amount, ref) =>
        `Hi, I completed an FPS transfer of HK$${amount} (Ref: ${ref}). Please send my access code.`,
      redeemInputLabel: 'Have a code? Enter it to unlock immediately:',
      redeemInputPlaceholder: 'e.g. QUZ-XXXX-XXXX',
      redeemBusy: 'Redeeming...',
      redeemSubmit: 'Unlock Now',
      redeemFailed: 'Redemption failed',
      redeemSuccess: plan => `Unlocked: ${plan}! Your access is synced across all pages.`,
      redeemStartPractice: 'Start Practicing →',
      redeemDownloadReceipt: 'Download Company Receipt',
      checkoutFallbackNotice: 'Please use the HK FPS transfer option to activate.',
    },
    auth: {
      title: 'Sign In / Create Study Account',
      desc: 'Sign in to sync your mistake book, mock history, chapter diagnostics, and active passes across devices.',
      guestNotice: 'Guest mode is active: cloud sync is currently offline, so you can practice immediately with local progress and redeem codes.',
      googleBtn: 'Continue with Google',
      divider: 'or use passwordless Email OTP',
      emailPlaceholder: 'your@email.com',
      sendOtpBusy: 'Sending...',
      sendOtpBtn: 'Send One-Time Code',
      otpPlaceholder: 'Enter the code sent to your email',
      changeEmailBtn: 'Change Email',
      verifyBusy: 'Verifying...',
      verifyBtn: 'Verify & Sign In',
      otpSentOk: 'One-time code sent. Check your inbox and enter the code below.',
      sendFailed: msg => `Failed to send code: ${msg}`,
      verifyFailed: msg => `Verification failed: ${msg}`,
      guestUnavailable: 'Cloud sign-in is currently unavailable in guest mode. Your progress is safely saved in this browser.',
    },
    account: {
      backHome: 'Back to Catalog',
      pageTitle: 'Account, Reimbursement Receipts & Exam Date',
      goPaper1: 'Practice Paper 1 →',
      statusLabel: 'Current Pass Status',
      validUntil: date => `Valid until: ${date} (One-time pass · No auto-renewal)`,
      upgradeCta: 'Upgrade for Full Bank & PDF Receipts',
      examDateLabel: 'Target Exam Date (optional — calculates daily practice quota)',
      examDatePacing: (days, quota) => `${days} days until exam · Recommended: ${quota} Qs/day + mistake review`,
      saveDateBtn: 'Save Exam Date',
      dateSaved: 'Target exam date and daily quota updated.',
      dateCleared: 'Target exam date cleared.',
      dateSaveError: 'Could not save to browser storage.',
      receiptTitle: 'Self-Serve Company Reimbursement Receipt (PDF)',
      receiptDesc: 'Add your employer name and candidate name for HR reimbursement. Limited to 1 revision after issue for audit integrity.',
      printPdfBtn: 'Print / Save PDF Receipt',
      companyLabel: 'Company Name (leave blank for personal)',
      companyPlaceholder: 'e.g. ABC Securities (HK) Limited',
      candidateLabel: 'Candidate Full Name *',
      candidatePlaceholder: 'e.g. CHAN Tai Man',
      receiptIssuedHint: (num, rem) => `Issued #${num} (Revisions remaining: ${rem})`,
      receiptLockedHint: 'Unlock a paid pass to issue an official PDF receipt',
      receiptUpdateBtn: 'Update Receipt Title (1x max)',
      receiptCreateBtn: 'Issue Official Receipt',
      receiptUpdatedOk: 'Receipt title updated (1 revision used; version is now locked).',
      receiptCreatedOk: 'Official receipt generated! Click Print / Save PDF to download.',
      receiptFailed: 'Could not issue receipt. Please try again.',
      refundTitle: '7-Day Cooling-Off Refund Request',
      refundDesc: 'Eligible within 7 days of purchase if fewer than 20 questions answered and no timed CBE mock started.',
      refundAnsweredBadge: n => `Local attempts: ${n} / 20 max`,
      refundMocksBadge: n => `CBE mocks started: ${n} / 0 max`,
      refundEmailPlaceholder: 'Contact email for refund notification *',
      refundReasonPlaceholder: 'Reason (e.g. wrong paper / rescheduled exam)',
      refundGuardNote: 'Manual verification enabled; approved refunds revoke pass access immediately.',
      refundSubmitting: 'Submitting...',
      refundSubmitBtn: 'Submit Refund Request',
      refundSentDefault: 'Refund request submitted',
      accountLoadError: 'Could not load your pass status and receipts. Check your connection and retry.',
      retryBtn: 'Retry',
      extensionTitle: '90-Day Fail-Free Extension Claim (Pass Guarantee)',
      extensionDesc:
        'Holders of eligible 90-Day, Bundle, or Annual passes who did not pass during their pass term can claim a free 90-day extension with their HKSI score notice.',
      extensionPdpoNote: 'HK PDPO guarantee: Score report screenshots are permanently auto-deleted within 7 days after verification and are never shared with employers or third parties.',
      extensionExamLabel: 'Paper to Extend',
      extensionDateLabel: 'Actual Exam Date *',
      extensionEmailLabel: 'Contact Email (for verification & confirmation) *',
      extensionRefLabel: 'HKSI Score Notice Reference (optional)',
      extensionRefPlaceholder: 'e.g. exam notice date or candidate ref',
      extensionSubmitting: 'Submitting...',
      extensionSubmitBtn: 'Submit 90-Day Extension Claim',
      extensionSentDefault: 'Extension claim submitted. Check your email for verification steps.',
    },
    workspace: {
      backCatalog: 'All Exams',
      offlineBadge: pending => `Offline queue (${pending} pending)`,
      syncing: 'Syncing...',
      synced: 'Cloud Synced',
      signInSync: 'Sign In to Sync',
      bilingualToggle: 'Bilingual',
      resumeTitle: (isMock, answered, total) =>
        `Unfinished ${isMock ? '1:1 CBE Mock' : 'Practice Session'} detected (${answered} / ${total} answered)`,
      resumeDesc: 'Your answers, strikethroughs, and server countdown were saved automatically. Resume without losing progress.',
      resumeBtn: 'Resume Session',
      discardBtn: 'Discard',
      entitledBanner: total => `Full Question Bank Unlocked (${total.toLocaleString()} Qs)`,
      freeBanner: (free, total) => `Free Trial (${free} of ${total.toLocaleString()} Qs)`,
      receiptShortcut: 'PDF Receipt',
      viewPlans: 'View Plans',
      hideRedeem: 'Hide Code',
      openRedeem: 'Redeem Code',
      redeemPlaceholder: 'Enter FPS / B2B code',
      redeemConfirm: 'Unlock',
      statAnsweredTitle: 'Total Attempts',
      statAnsweredUnit: 'Qs',
      statCloudConnected: 'Signed in · Cross-device sync active',
      statLocalOnly: 'Saved locally · Sign in to sync across devices',
      statMistakesTitle: 'Mistake Book',
      statMistakesAction: 'Drill Now →',
      statMistakesUnit: 'to master',
      statMistakesHint: '2 consecutive correct answers clears a question',
      statHistoryTitle: 'Attempt History',
      statHistoryAction: 'View All →',
      statHistoryUnit: 'graded',
      statHistoryLatest: (pct, date) => `Latest: ${pct}% (${date})`,
      statHistoryEmptyHint: 'Saved automatically after each submission',
      tabNavAria: 'Exam workspace modes',
      tabPractice: 'Topic Practice',
      tabExamSim: '1:1 CBE Mock',
      tabMistakes: 'Mistake Book',
      tabHistory: 'History',
      practiceKicker: 'Daily Topic Practice',
      practiceHeading: 'Practice by Chapter · Instant Grading & Statutory Refs',
      practiceDesc: 'Strictly isolated from mock exam pools. Instant regulatory explanations after each answer; wrong answers sync to your Mistake Book.',
      topicLabel: 'Syllabus Topic',
      allTopics: 'All Topics',
      topicCountOption: (name, count) => `${name} (${count} Qs)`,
      difficultyLabel: 'Difficulty',
      allDifficulties: 'All Difficulties',
      countLabel: freeLimited => `Questions${freeLimited ? ' (Free cap: 20)' : ''}`,
      countOption: n => `${n} Qs`,
      practiceFooterNote: 'Dynamic A/B/C/D shuffling · Right-click or tap Strike to eliminate distractors',
      startingQuiz: 'Preparing questions...',
      startPracticeBtn: 'Start Topic Practice',
      mockKicker: '1:1 Computer-Based Exam (HKSI CBE)',
      mockHeading: (q, min, pct) => `${q} Questions · ${min} Min · ${pct}% Pass Benchmark`,
      mockDesc:
        'Mirrors real HKSI exam conditions: no mid-exam answers, option strikethrough, flag for review, bilingual toggle, and offline recovery. Generates a full chapter diagnostic upon submission.',
      mockPoolLabel: 'Select Isolated Mock Pack (zero overlap with practice; snapshot-locked on start)',
      mockPoolOption: (index, code) => `Isolated Mock ${index} (${code})`,
      mockFooterNote: 'Server-authoritative timer & grading · Answers are never sent to the browser mid-exam',
      startMockBtn: 'Start 1:1 CBE Mock',
      mistakesKicker: 'Smart Mistake Book',
      mistakesHeading: count => `Questions to Master (${count})`,
      mistakesDescPrefix: 'Every missed question is captured automatically. Answer a question correctly ',
      mistakesDescStrong: '2 times in a row',
      mistakesDescSuffix: ' to clear it.',
      mistakesLoading: 'Loading mistakes...',
      mistakesDrillAll: count => `Drill All Mistakes (${count} Qs)`,
      mistakesDrillTopic: (topic, count) => `Drill ${topic} (${count} Qs)`,
      mistakesEmptyTitle: 'No pending mistakes',
      mistakesEmptyDesc: 'Questions missed in Topic Practice or CBE Mocks will appear here for targeted review.',
      mistakesEmptyCta: 'Go to Topic Practice',
      allTopicsCount: count => `All Topics (${count})`,
      wrongTimes: count => `Missed ${count}×`,
      streakProgress: streak => `Mastery ${streak}/2`,
      historyKicker: 'Attempt History',
      historyHeading: count => `Graded Sessions (${count})`,
      historyDesc: 'Every submission preserves scores, chapter diagnostics, and explanations. Click any session to review or download its score poster.',
      historyLocalBanner: 'Saved locally · Sign in for cloud sync',
      historyEmptyTitle: 'No graded sessions yet',
      historyEmptyDesc: 'Finish any Topic Practice or 1:1 CBE Mock to save your diagnostic history here.',
      historyEmptyCta: 'Start Practicing',
      subModeExamSim: 'CBE Mock',
      subModeMistake: 'Mistake Drill',
      subModePractice: 'Topic Practice',
      historyScore: (pct, passed) => `Score ${pct}% (${passed ? 'Pass' : 'Review'})`,
      historyCorrect: n => `Correct ${n}`,
      historyWrong: n => `Wrong ${n}`,
      historySkipped: n => `Skipped ${n}`,
      historyTotal: n => `${n} Qs total`,
      viewReportBtn: 'Review Report',
      posterBtn: 'Poster',
      posterAria: 'Download diagnostic score poster',
      deleteHistoryAria: 'Delete this session',
      questionIndex: (current, total) => `Question ${current} / ${total}`,
      flagged: 'Flagged',
      flagForReview: 'Flag',
      reported: 'Reported',
      reportIssue: 'Report',
      strikeAria: key => `Strikethrough option ${key}`,
      strikeTitle: 'Eliminate distractor (or right-click option)',
      strikeShortLabel: 'Strike',
      shortcutHintDesktop: 'Shortcuts: A–D / 1–4 answer · ←/→ prev/next · F flag',
      timerWarn5Min: '5 minutes remaining. Review any unanswered or flagged questions.',
      timerWarn1Min: 'Final minute! Your exam will auto-submit when the timer reaches 00:00.',
      timeRemaining: 'Time Left',
      timeElapsed: 'Elapsed',
      calculator: 'Calculator',
      calcBasic: 'Basic',
      calcScientific: 'Scientific',
      calcDigitGrouping: 'Digit Grouping',
      calcCopy: 'Copy',
      calcCopied: 'Copied',
      calcClose: 'Close calculator',
      mobileNavBtn: 'Grid',
      exitConfirmTitle: 'Leave this active session?',
      exitConfirmDescMock: 'The server countdown for your 1:1 CBE mock will keep running while you are away. Your answers and flags are saved locally so you can resume.',
      exitConfirmDescPractice: 'Your progress and strikethroughs are saved locally. You can resume anytime from the lobby.',
      exitConfirmLeave: 'Leave to Catalog',
      discardConfirmMsg: 'Discard this saved unfinished session? This cannot be undone.',
      deleteHistoryConfirmMsg: 'Delete this graded history record? This cannot be undone.',
      correctBanner: 'Correct!',
      wrongBanner: 'Incorrect (added to Mistake Book)',
      correctAnswerLabel: key => ` (Correct: ${key})`,
      statutoryRefLabel: 'Statutory reference: ',
      breakdownTitle: 'Verified Statutory Breakdown & Exam Traps',
      breakdownLoading: 'Loading...',
      breakdownExpandBtn: 'Show Exam Breakdown',
      prevQuestion: 'Previous',
      nextQuestion: 'Next',
      gradingBusy: 'Grading...',
      submitAndViewReport: 'Submit & View Report',
      navigatorTitle: (answered, total) => `Navigator (${answered} / ${total} answered)`,
      navigatorJumpAria: n => `Jump to question ${n}`,
      submitEarlyBtn: 'Submit Early',
      submitConfirmTitle: 'Submit and grade now?',
      submitConfirmDescMock: 'Submitting ends this timed 1:1 CBE mock immediately. You will not be able to change your answers.',
      submitConfirmDescPractice: 'Submitting finalizes this session and generates your chapter diagnostic report. Skipped questions remain spoiler-free.',
      submitConfirmAnswered: 'Answered',
      submitConfirmUnanswered: 'Unanswered',
      submitConfirmFlagged: 'Flagged',
      submitConfirmJumpUnanswered: 'Jump to First Unanswered',
      submitConfirmJumpFlagged: 'Jump to First Flagged',
      submitConfirmKeepWorking: 'Keep Working',
      submitConfirmSubmitNow: 'Confirm & Submit',
      resultFromHistory: (label, date) => `History Review: ${label} (${date})`,
      resultSaved: (label, synced) =>
        `✓ Saved (${label}) to Attempt History${synced ? ' & synced to cloud' : ''}`,
      goHistoryList: 'View All History →',
      resultPassed: pct => `Met Practice Benchmark (≥ ${pct}%)`,
      resultFailed: pct => `Below ${pct}% Benchmark — wrong answers added to Mistake Book`,
      resultAnsweredOf: (answered, total) => `(${answered} / ${total} answered)`,
      resultCorrectPill: n => `Correct ${n}`,
      resultWrongPill: n => `Wrong ${n}`,
      resultSkippedPill: n => `Skipped ${n}`,
      resultDisclaimer: ver =>
        `Note: Observed practice score only; not an official exam pass prediction (Bank version: ${ver}).`,
      downloadPosterBtn: 'Download Score Poster',
      retakeWrongBtn: n => `Retake Wrong (${n})`,
      backLobbyBtn: 'Back to Lobby',
      topicBreakdownTitle: count => `Chapter Performance (${count} topics)`,
      wrongTabLabel: n => `Wrong Answers (${n})`,
      skippedTabLabel: n => `Unanswered (${n} · Spoiler-Free)`,
      redoSkippedBtn: n => `Attempt ${n} Unanswered Qs`,
      wrongEmptyNoneAnswered: 'No questions were answered in this session.',
      wrongEmptyAllCorrect: 'Great job! Every answered question was correct.',
      wrongEmptyHasSkipped: n =>
        `${n} unanswered questions remain hidden to avoid spoilers. Switch tabs to review or attempt them.`,
      reviewPos: (pos, topic, id) => `Q${pos} · ${topic} · ${id}`,
      yourAnswer: 'Your answer: ',
      correctAnswerPrefix: 'Correct answer: ',
      skippedNoticePrefix: 'To prevent spoilers, unanswered questions ',
      skippedNoticeStrong: 'hide answers and explanations by default',
      skippedNoticeSuffix: '. Attempt them directly or reveal individual explanations below.',
      unansweredTag: 'Unanswered',
      hideAnswer: 'Hide Answer',
      revealAnswer: 'Reveal Answer',
      reportModalTitle: 'Report Question Issue',
      reportModalSubtitle: id => `Question ID: ${id} (reason and notes are optional)`,
      reportReasonLabel: 'Issue Type (optional)',
      reportReasons: {
        wrong_answer: 'Wrong Answer',
        outdated_law: 'Outdated Regulation',
        ambiguous: 'Unclear Stem / Options',
        typo: 'Typo / Translation',
        other: 'Other',
      },
      reportDetailLabel: 'Additional Details (optional)',
      reportDetailPlaceholder: 'e.g. Answer should be B, ordinance amended, or wording typo…',
      reportSubmitting: 'Submitting...',
      reportSubmitBtn: 'Submit Report',
    },
  },
};
