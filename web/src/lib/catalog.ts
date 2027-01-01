export type Lang = 'zh-Hant' | 'zh-Hans' | 'en';

export interface ExamMeta {
  id: string;
  category: 'HKSI';
  code: string;
  examType: 'regulatory' | 'practical';
  licenseTracks: ('type14' | 'type6' | 'type9')[];
  title: Record<Lang, string>;
  description: Record<Lang, string>;
  examQuestionCount: number;
  examDurationMinutes: number;
  passScorePct: number;
  freeSampleLimit: number;
  badge?: string;
}

export interface ProductSku {
  skuCode: string;
  name: Record<Lang, string>;
  subtitle: Record<Lang, string>;
  scopeType: 'exam' | 'bundle' | 'all';
  scopeExams: string[];
  durationDays: number;
  priceHkd: number;
  originalPriceHkd?: number;
  includesAiTutor: boolean;
  passGuarantee: boolean;
  recommended?: boolean;
  features: Record<Lang, string[]>;
}

export const HKSI_EXAMS: ExamMeta[] = [
  {
    id: 'hksi-p1',
    category: 'HKSI',
    code: 'Paper 1',
    examType: 'regulatory',
    licenseTracks: ['type14', 'type6', 'type9'],
    title: {
      'zh-Hant': '證券及期貨規例基礎',
      'zh-Hans': '证券及期货规例基础',
      en: 'Fundamentals of Securities and Futures Regulation',
    },
    description: {
      'zh-Hant': '溫習香港證券市場架構、發牌制度及中介人的操守規定。',
      'zh-Hans': '温习香港证券市场架构、发牌制度及中介人的操守规定。',
      en: 'Review market structure, licensing and conduct requirements in Hong Kong.',
    },
    examQuestionCount: 60,
    examDurationMinutes: 90,
    passScorePct: 70,
    freeSampleLimit: 30,
    badge: 'v3.6 290 題練習＋2 套模考（共 410 題）',
  },
  {
    id: 'hksi-p2',
    category: 'HKSI',
    code: 'Paper 2',
    examType: 'regulatory',
    licenseTracks: ['type14'],
    title: {
      'zh-Hant': '證券規例',
      'zh-Hans': '证券规例',
      en: 'Regulation of Securities',
    },
    description: {
      'zh-Hant': 'Type 1（證券交易）及 Type 4（就證券提供意見）負責人員 RO 必考。v2.10 題庫適用於 2026 年 12 月 9 日起的考期。',
      'zh-Hans': 'Type 1（证券交易）及 Type 4（就证券提供意见）负责人员 RO 必考。v2.10 题库适用于 2026 年 12 月 9 日起的考期。',
      en: 'Regulatory paper for Type 1 and Type 4 Responsible Officers. The v2.10 bank applies to exams from 9 December 2026.',
    },
    examQuestionCount: 40,
    examDurationMinutes: 60,
    passScorePct: 70,
    freeSampleLimit: 20,
    badge: 'v2.10 420 題｜3 套模考',
  },
  {
    id: 'hksi-p5',
    category: 'HKSI',
    code: 'Paper 5',
    examType: 'regulatory',
    licenseTracks: ['type6'],
    title: {
      'zh-Hant': '機構融資規例',
      'zh-Hans': '机构融资规例',
      en: 'Regulation of Corporate Finance',
    },
    description: {
      'zh-Hant': 'Type 6（機構融資）RO 必考，涵蓋 SFO、上市規則、收購守則與回購守則',
      'zh-Hans': 'Type 6（机构融资）RO 必考，涵盖 SFO、上市规则、收购守则与回购守则',
      en: 'Type 6 Corporate Finance regulation covering SFO, Listing Rules & Takeovers Code.',
    },
    examQuestionCount: 40,
    examDurationMinutes: 60,
    passScorePct: 70,
    freeSampleLimit: 20,
    badge: 'v3.5 220 題練習＋2 套模考（共 300 題）',
  },
  {
    id: 'hksi-p6',
    category: 'HKSI',
    code: 'Paper 6',
    examType: 'regulatory',
    licenseTracks: ['type9'],
    title: {
      'zh-Hant': '資產管理規例',
      'zh-Hans': '资产管理规例',
      en: 'Regulation of Asset Management',
    },
    description: {
      'zh-Hant': 'Type 9（提供資產管理）RO 必考。v2.7 題庫適用於 2027 年 1 月 19 日或之前的考期。',
      'zh-Hans': 'Type 9（提供资产管理）RO 必考。v2.7 题库适用于 2027 年 1 月 19 日或之前的考期。',
      en: 'Type 9 Asset Management regulation. The v2.7 bank covers sittings through 19 January 2027.',
    },
    examQuestionCount: 40,
    examDurationMinutes: 60,
    passScorePct: 70,
    freeSampleLimit: 60,
  },
  {
    id: 'hksi-p7',
    category: 'HKSI',
    code: 'Paper 7',
    examType: 'practical',
    licenseTracks: ['type14', 'type6', 'type9'],
    title: {
      'zh-Hant': '金融市場',
      'zh-Hans': '金融市场',
      en: 'Financial Markets',
    },
    description: {
      'zh-Hant': '香港金融體系、貨幣與資本市場運作基礎實務卷（經典 1+7+8 必備）',
      'zh-Hans': '香港金融体系、货币与资本市场运作基础实务卷（经典 1+7+8 必备）',
      en: 'Foundational practical paper covering Hong Kong financial markets & instruments.',
    },
    examQuestionCount: 60,
    examDurationMinutes: 90,
    passScorePct: 70,
    freeSampleLimit: 60,
  },
  {
    id: 'hksi-p8',
    category: 'HKSI',
    code: 'Paper 8',
    examType: 'practical',
    licenseTracks: ['type14'],
    title: {
      'zh-Hant': '證券',
      'zh-Hans': '证券',
      en: 'Securities',
    },
    description: {
      'zh-Hant': 'Type 1/4 代表實務卷，涵蓋股票估值、聯交所交易結算與公司行動',
      'zh-Hans': 'Type 1/4 代表实务卷，涵盖股票估值、联交所交易结算与公司行动',
      en: 'Practical securities valuation, SEHK trading, clearing and corporate actions.',
    },
    examQuestionCount: 40,
    examDurationMinutes: 60,
    passScorePct: 70,
    freeSampleLimit: 60,
  },
  {
    id: 'hksi-p11',
    category: 'HKSI',
    code: 'Paper 11',
    examType: 'practical',
    licenseTracks: ['type6'],
    title: {
      'zh-Hant': '機構融資',
      'zh-Hans': '机构融资',
      en: 'Corporate Finance',
    },
    description: {
      'zh-Hant': 'Type 6 實務卷（90 分鐘），涵蓋企業估值、IPO 承銷、併購重組與財務分析',
      'zh-Hans': 'Type 6 实务卷（90 分钟），涵盖企业估值、IPO 承销、并购重组与财务分析',
      en: 'Practical corporate finance covering valuation, IPO underwriting & M&A (90 min).',
    },
    examQuestionCount: 40,
    examDurationMinutes: 90,
    passScorePct: 70,
    freeSampleLimit: 60,
  },
  {
    id: 'hksi-p12',
    category: 'HKSI',
    code: 'Paper 12',
    examType: 'practical',
    licenseTracks: ['type9'],
    title: {
      'zh-Hant': '資產管理',
      'zh-Hans': '资产管理',
      en: 'Asset Management',
    },
    description: {
      'zh-Hant': 'Type 9 實務卷，涵蓋投資組合理論、資產配置、績效歸因與風險控管',
      'zh-Hans': 'Type 9 实务卷，涵盖投资组合理论、资产配置、绩效归因与风险控管',
      en: 'Practical asset management covering portfolio theory, allocation and risk.',
    },
    examQuestionCount: 40,
    examDurationMinutes: 60,
    passScorePct: 70,
    freeSampleLimit: 60,
  },
];

export const PRODUCT_SKUS: ProductSku[] = [
  {
    skuCode: 'single-30d',
    name: {
      'zh-Hant': '單科 30 天衝刺 Pass',
      'zh-Hans': '单科 30 天冲刺 Pass',
      en: 'Single Exam 30-Day Sprint',
    },
    subtitle: {
      'zh-Hant': '單科練習及模考，有效期 30 天',
      'zh-Hans': '单科练习及模考，有效期 30 天',
      en: 'Ideal for final-month exam sprint',
    },
    scopeType: 'exam',
    scopeExams: [],
    durationDays: 30,
    priceHkd: 188,
    includesAiTutor: false,
    passGuarantee: false,
    features: {
      'zh-Hant': ['單科完整精編題庫＋隔離全真模擬卷', '限時模考（刪去法／標記／倒數）', '一鍵自助開立公司抬頭 PDF 報銷收據', '章節弱點診斷與公開法條出處'],
      'zh-Hans': ['单科完整精编题库＋隔离全真模拟卷', '限时模考（删去法／标记／倒数）', '一键自助开立公司抬头 PDF 报销收据', '章节弱点诊断与公开法条出处'],
      en: ['Full curated question bank & isolated mocks', 'Timed mock exam (strikethrough, flag, timer)', '1-click company reimbursement PDF receipt', 'Topic weakness breakdown & ordinance refs'],
    },
  },
  {
    skuCode: 'single-90d',
    name: {
      'zh-Hant': '單科 90 天安心 Pass',
      'zh-Hans': '单科 90 天安心 Pass',
      en: 'Single Exam 90-Day Pass + Guarantee',
    },
    subtitle: {
      'zh-Hant': '含「未過免費續期 90 天」保障',
      'zh-Hans': '含「未过免费续期 90 天」保障',
      en: 'Includes 90-day Free Pass Guarantee',
    },
    scopeType: 'exam',
    scopeExams: [],
    durationDays: 90,
    priceHkd: 298,
    originalPriceHkd: 368,
    includesAiTutor: false,
    passGuarantee: true,
    recommended: true,
    features: {
      'zh-Hant': ['含 30 天衝刺全部功能（90 天有效期）', '未過憑成績單免費續期 90 天', '一鍵自助開立公司抬頭 PDF 報銷收據', '繁 / 簡 / 英即時切換與雙語對照'],
      'zh-Hans': ['含 30 天冲刺全部功能（90 天有效期）', '未过凭成绩单免费续期 90 天', '一键自助开立公司抬头 PDF 报销收据', '繁 / 简 / 英即时切换与双语对照'],
      en: ['All Sprint features for 90 days', 'Free 90-day extension if you fail', '1-click company reimbursement PDF receipt', 'Instant zh-Hant / zh-Hans / EN toggle'],
    },
  },
  {
    skuCode: 'bundle-type6-90d',
    name: {
      'zh-Hant': '牌照 3 科組合套餐（90 天）',
      'zh-Hans': '牌照 3 科组合套餐（90 天）',
      en: '3-Paper License Bundle (90 Days)',
    },
    subtitle: {
      'zh-Hant': '可選 Type 1/4 (1+7+8)、Type 6 (1+5+11) 或 Type 9 (1+6+12)',
      'zh-Hans': '可选 Type 1/4 (1+7+8)、Type 6 (1+5+11) 或 Type 9 (1+6+12)',
      en: 'Choose Type 1/4 (1+7+8), Type 6 (1+5+11) or Type 9 (1+6+12)',
    },
    scopeType: 'bundle',
    scopeExams: ['hksi-p1', 'hksi-p5', 'hksi-p11'],
    durationDays: 90,
    priceHkd: 498,
    originalPriceHkd: 894,
    includesAiTutor: false,
    passGuarantee: true,
    features: {
      'zh-Hant': ['任選一組 3 科完整題庫（省 44%）', '每科皆享 90 天未過免費續期', '一鍵自助開立公司抬頭 PDF 報銷收據', '支援信用卡 / Apple Pay / FPS 轉數快'],
      'zh-Hans': ['任选一组 3 科完整题库（省 44%）', '每科皆享 90 天未过免费续期', '跨科学习进度与通过率追踪', '支持 Lemon Squeezy / 信用卡 / FPS 转数快'],
      en: ['Any 3-paper SFC license track (44% off)', '90-day Pass Guarantee per paper', 'Cross-paper readiness dashboard', 'Card, Apple Pay & HK FPS supported'],
    },
  },
  {
    skuCode: 'all-access-365d',
    name: {
      'zh-Hant': 'HKSI 全站 8 科年費 Pro',
      'zh-Hans': 'HKSI 全站 8 科年费 Pro',
      en: 'All-Access 8-Paper Annual Pro',
    },
    subtitle: {
      'zh-Hant': '全年暢刷 Paper 1/2/5/6/7/8/11/12 及未來更新',
      'zh-Hans': '全年畅刷 Paper 1/2/5/6/7/8/11/12 及未来更新',
      en: 'Full access to all 8 HKSI LE papers for 1 year',
    },
    scopeType: 'all',
    scopeExams: HKSI_EXAMS.map(e => e.id),
    durationDays: 365,
    priceHkd: 788,
    originalPriceHkd: 1504,
    includesAiTutor: false,
    passGuarantee: true,
    features: {
      'zh-Hant': ['完整解鎖 HKSI 8 大核心考卷', '全年法規修訂題庫免費同步更新', '優先體驗未來 IIQE / 跨境新考科', '適合同時考多張 SFC 牌照 / 團隊主管'],
      'zh-Hans': ['完整解锁 HKSI 8 大核心考卷', '全年法规修订题库免费同步更新', '优先体验未来 IIQE / 跨境新考科', '适合同时考多张 SFC 牌照 / 团队主管'],
      en: ['Unlock all 8 HKSI LE papers for 365 days', 'Free regulatory syllabus updates all year', 'Early access to upcoming IIQE & CMFAS exams', 'Best for multi-license reps & ROs'],
    },
  },
];

export function getExamMeta(examId: string): ExamMeta | undefined {
  return HKSI_EXAMS.find(e => e.id === examId);
}

export function getProductSku(skuCode: string): ProductSku | undefined {
  return PRODUCT_SKUS.find(p => p.skuCode === skuCode);
}
