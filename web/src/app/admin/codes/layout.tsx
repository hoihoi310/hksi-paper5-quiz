import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'FPS 兌換碼管理後台 | Quz',
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminCodesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
