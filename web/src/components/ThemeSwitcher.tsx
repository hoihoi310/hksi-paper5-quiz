'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Palette } from 'lucide-react';
import type { Lang } from '@/lib/catalog';

export type QuzThemeId = 'oxford' | 'uworld' | 'indigo' | 'sepia';

export const THEME_STORAGE_KEY = 'quz_theme';
export const DEFAULT_THEME: QuzThemeId = 'oxford';

interface ThemeOption {
  id: QuzThemeId;
  shellColor: string;
  groundColor: string;
  accentColor: string;
  label: Record<Lang, string>;
  hint: Record<Lang, string>;
}

const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'oxford',
    shellColor: '#1b365d',
    groundColor: '#faf8f4',
    accentColor: '#8c2d38',
    label: {
      'zh-Hant': '牛津講義',
      'zh-Hans': '牛津讲义',
      en: 'Oxford',
    },
    hint: {
      'zh-Hant': '預設 · 藏青頂欄與象牙紙底',
      'zh-Hans': '默认 · 藏青顶栏与象牙纸底',
      en: 'Default · Navy & ivory paper',
    },
  },
  {
    id: 'uworld',
    shellColor: '#1e293b',
    groundColor: '#f4f6f9',
    accentColor: '#0369a1',
    label: {
      'zh-Hant': '考場儀表',
      'zh-Hans': '考场仪表',
      en: 'Exam Pro',
    },
    hint: {
      'zh-Hant': 'CFA / UWorld 高清晰冷白配色',
      'zh-Hans': 'CFA / UWorld 高清晰冷白配色',
      en: 'CFA / UWorld crisp slate & blue',
    },
  },
  {
    id: 'indigo',
    shellColor: '#1e2d4c',
    groundColor: '#f6f5f0',
    accentColor: '#b83b2a',
    label: {
      'zh-Hant': '靛藍和紙',
      'zh-Hans': '靛蓝和纸',
      en: 'Indigo',
    },
    hint: {
      'zh-Hant': '京都藍染、和紙底與朱印標記',
      'zh-Hans': '京都蓝染、和纸底与朱印标记',
      en: 'Kyoto indigo, washi & vermilion',
    },
  },
  {
    id: 'sepia',
    shellColor: '#3a2e28',
    groundColor: '#f3efe6',
    accentColor: '#9a4a2e',
    label: {
      'zh-Hant': '夜讀護眼',
      'zh-Hans': '夜读护眼',
      en: 'Sepia',
    },
    hint: {
      'zh-Hant': '零藍光暖米紙面，適合晚間長刷',
      'zh-Hans': '零蓝光暖米纸面，适合晚间长刷',
      en: 'Warm low-blue-light night reading',
    },
  },
];

function isValidTheme(v: string | null): v is QuzThemeId {
  return v === 'oxford' || v === 'uworld' || v === 'indigo' || v === 'sepia';
}

const ARIA_LABELS: Record<Lang, string> = {
  'zh-Hant': '切換閱讀主題',
  'zh-Hans': '切换阅读主题',
  en: 'Switch reading theme',
};

interface Props {
  lang?: Lang;
  compact?: boolean;
}

export default function ThemeSwitcher({ lang = 'zh-Hant', compact = false }: Props) {
  const [theme, setTheme] = useState<QuzThemeId>(DEFAULT_THEME);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const attr = document.documentElement.getAttribute('data-theme');
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      const initial = isValidTheme(attr) ? attr : isValidTheme(stored) ? stored : DEFAULT_THEME;
      setTheme(initial);
      document.documentElement.setAttribute('data-theme', initial);
    } catch {
      // Ignore storage failures
    }

    const onStorage = (ev: StorageEvent) => {
      if (ev.key === THEME_STORAGE_KEY && isValidTheme(ev.newValue)) {
        setTheme(ev.newValue);
        document.documentElement.setAttribute('data-theme', ev.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (ev: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function applyTheme(next: QuzThemeId) {
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage failures
    }
    setOpen(false);
  }

  const activeOpt = THEME_OPTIONS.find(o => o.id === theme) || THEME_OPTIONS[0];

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={ARIA_LABELS[lang]}
        title={ARIA_LABELS[lang]}
        onClick={() => setOpen(v => !v)}
        className="inline-flex items-center gap-1.5 rounded-md border border-on-shell/20 bg-shell-deep px-2.5 py-1.5 text-xs font-medium text-on-shell transition-colors hover:bg-shell-muted"
      >
        <span
          aria-hidden="true"
          className="h-3 w-3 shrink-0 rounded-full border border-white/50"
          style={{
            background: `linear-gradient(135deg, ${activeOpt.shellColor} 50%, ${activeOpt.groundColor} 50%)`,
          }}
        />
        {!compact && <span className="whitespace-nowrap">{activeOpt.label[lang]}</span>}
        {compact && <Palette className="h-3.5 w-3.5" aria-hidden="true" />}
      </button>

      {open && (
        <div
          role="menu"
          aria-label={ARIA_LABELS[lang]}
          className="ledger-modal absolute right-0 z-50 mt-2 w-60 rounded-xl p-1.5 text-ink"
        >
          <div className="px-2.5 py-1.5 text-[11px] font-semibold text-ink-muted">
            {ARIA_LABELS[lang]}
          </div>
          <div className="space-y-0.5">
            {THEME_OPTIONS.map(opt => {
              const selected = opt.id === theme;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={() => applyTheme(opt.id)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                    selected ? 'bg-pine-tint text-pine' : 'text-ink hover:bg-subtle'
                  }`}
                >
                  <span className="flex shrink-0 items-center gap-0.5" aria-hidden="true">
                    <span
                      className="h-4 w-2.5 rounded-l-sm border border-black/15"
                      style={{ backgroundColor: opt.shellColor }}
                    />
                    <span
                      className="h-4 w-2.5 rounded-r-sm border border-l-0 border-black/15"
                      style={{ backgroundColor: opt.groundColor }}
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold leading-tight">{opt.label[lang]}</span>
                    <span className="mt-0.5 block truncate text-[11px] text-ink-muted">
                      {opt.hint[lang]}
                    </span>
                  </span>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0 text-pine" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
