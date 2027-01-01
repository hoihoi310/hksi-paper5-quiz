// Keep the start fixed. To close enrolment, set the cutoff once and retain both dates.
export const startedAt = Date.parse('2027-01-01T15:40:00+08:00');
const cutoff = Infinity;
export const enrolmentOpen = Date.now() < cutoff;

export function passExpiry(createdAt: string, now = Date.now(), stop = cutoff) {
  const start = Math.max(startedAt, Date.parse(createdAt));
  const expiry = start + 30 * 86400000;
  return start < stop && start <= now && now < expiry ? new Date(expiry).toISOString() : null;
}

export const passCopy = {
  'zh-Hant': { label: '30 天全卷通行證', login: '登記或登入', invite: '登入即享 30 天免費全卷練習及模考', terms: '每個帳戶一次。新用戶從登記日起計，已有帳戶從 2027 年 1 月 1 日起計。到期不扣款。', expired: '免費通行證已到期' },
  'zh-Hans': { label: '30 天全卷通行证', login: '注册或登录', invite: '登录即享 30 天免费全卷练习及模考', terms: '每个账户一次。新用户从注册日起算，已有账户从 2027 年 1 月 1 日起算。到期不扣款。', expired: '免费通行证已到期' },
  en: { label: '30-day all-paper pass', login: 'Register or sign in', invite: 'Sign in for 30 days of free practice and mock exams across all papers', terms: 'Once per account, starting at registration or 1 January 2027 for existing accounts. No automatic charge.', expired: 'Free pass expired' },
};
