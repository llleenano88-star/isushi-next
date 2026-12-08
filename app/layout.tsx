import type { Metadata, Viewport } from 'next';
import { Montserrat } from 'next/font/google';
import './globals.css';
import Header from '@/components/Header';
import BottomNav from '@/components/BottomNav';
import CartSheet from '@/components/CartSheet';
import ScrollTop from '@/components/ScrollTop';
import PWAInstallPrompt from '@/components/PWAInstallPrompt';
import ExtrasPrompt from '@/components/ExtrasPrompt';
import SearchOverlay from '@/components/SearchOverlay';
import Footer from '@/components/Footer';
import CookieBanner from '@/components/CookieBanner';
import { getSettings } from '@/lib/settings';
import { SITE_URL } from '@/lib/site';

const font = Montserrat({ subsets: ['latin', 'cyrillic'], weight: ['400', '500', '600', '700', '800', '900'], variable: '--font-montserrat' });

const TITLE = 'iSushiClub — доставка суши, роллов и пиццы в Самаре';
const DESC = 'Доставка суши, роллов и пиццы в Самаре и самовывоз на Пугачёвском тракте, 80. Сеты, запечённые и горячие роллы, пицца, вок. Смотрите меню и акции, заказывайте онлайн или по телефону +7 (846) 202-10-20.';
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESC,
  openGraph: { title: TITLE, description: DESC, url: SITE_URL, siteName: 'iSushiClub', locale: 'ru_RU', type: 'website', images: [{ url: '/icons/512.png', width: 512, height: 512, alt: 'iSushiClub' }] },
  twitter: { card: 'summary', title: TITLE, description: DESC },
  manifest: '/manifest.json', appleWebApp: { capable: true, title: 'iSushi' },
};
export const viewport: Viewport = { themeColor: '#d81b7a', viewportFit: 'cover' };

// Тёмной темы нет: сайт всегда светлый
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { cart } = await getSettings();
  return (
    <html lang="ru" className={font.variable}>
      <body className="font-sans antialiased">
        <Header phone={cart.phone} />
        <main className="mx-auto max-w-7xl px-4">{children}<PWAInstallPrompt /></main>
        <Footer />
        <CookieBanner />
        <ScrollTop />
        <CartSheet />
        <BottomNav />
        <SearchOverlay />
        <ExtrasPrompt extras={cart.extras.filter((e) => e.active)} />
      </body>
    </html>
  );
}
