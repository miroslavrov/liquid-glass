export const metadata = { title: 'liquid-glass next test' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body style={{ margin: 0, font: '17px -apple-system, system-ui, sans-serif' }}>{children}</body></html>);
}
