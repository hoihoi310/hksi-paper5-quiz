import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Quz Learning｜證券考試練習及限時模考・卷一及卷五',
  description: '獨立備試平台，提供證券及期貨規例基礎、機構融資規例練習、錯題重溫及章節分析，支援繁中、簡中及英文。',
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('quz_theme');if(t==='oxford'||t==='uworld'||t==='indigo'||t==='sepia'){document.documentElement.setAttribute('data-theme',t);}else{document.documentElement.setAttribute('data-theme','oxford');}}catch(e){document.documentElement.setAttribute('data-theme','oxford');}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant" data-theme="oxford" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-ground text-ink antialiased">{children}</body>
    </html>
  );
}
