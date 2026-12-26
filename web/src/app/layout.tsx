import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Quz HKSI Pro｜香港證監會 SFC 考牌全科刷題與 1:1 仿真機考平台',
  description:
    '專為香港金融從業者打造的 HKSI LE（Paper 1 / 2 / 5 / 6 / 7 / 8 / 11 / 12）智能刷題、1:1 仿真機考與章節弱點診斷平台，支援繁體、簡體與英文。',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
