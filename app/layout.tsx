import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SafeScan SOL — Solana Token Safety',
  description: 'Read-only Solana token risk analysis powered by CoinGecko onchain data.',
  icons: { icon: '/logo.png', apple: '/logo.png' },
  openGraph: { title: 'SafeScan SOL', description: 'Check Solana token risk signals before you trade.', images: ['/logo.png'] }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
