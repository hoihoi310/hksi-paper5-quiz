import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Quz HKSI Pro｜香港證監會 SFC 考牌全科刷題與 1:1 仿真機考平台',
  description:
    '專為香港金融從業者打造的 HKSI LE（Paper 1 / 2 / 5 / 6 / 7 / 8 / 11 / 12）智能刷題、1:1 仿真機考與章節弱點診斷平台，支援繁體、簡體與英文。',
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
