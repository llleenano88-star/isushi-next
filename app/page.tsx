import { Suspense } from 'react';
import Banners from '@/components/Banners';
import MenuSection, { MenuSkeleton } from '@/components/MenuSection';
import CartSection from '@/components/CartSection';
import DeliveryMap from '@/components/DeliveryMap';
import PromoStrip from '@/components/PromoStrip';
import QuestionsBlock from '@/components/QuestionsBlock';
import { getSettings } from '@/lib/settings';
import { SITE_URL } from '@/lib/site';
import type { Metadata } from 'next';
export const revalidate = 60;
// Свой адрес главной страницы (канонический), чтобы поисковик не дублировал её с /?utm=... и т.п.
export const metadata: Metadata = { alternates: { canonical: '/' } };

export default async function Home() {
  const { banners, categoryImages, categoryImagesMobile, categoryIcons, bannerIntervalMs, about, mapEmbed, cart, questions } = await getSettings();
  // Ссылки на соцсети и карты из контактов в админке (для связи сайта с карточками в Яндексе и 2ГИС)
  const sameAs = (questions?.links ?? []).map((l: { href: string }) => l.href).filter((h: string) => /^https?:\/\//.test(h));
  const from = cart.workFrom; const to = cart.workTo;
  const hours = from && to ? [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], opens: from, closes: to }] : undefined;
  // Разметка для поисковиков: ресторан, ссылка на меню и на заказ
  const ld = {
    '@context': 'https://schema.org', '@type': 'Restaurant', name: 'iSushiClub', alternateName: ['iSushi Club', 'Айсуши клуб', 'ISushiClub'],
    description: 'Доставка и самовывоз суши, роллов, пиццы и горячих блюд в Самаре', url: SITE_URL, image: `${SITE_URL}/icons/512.png`,
    telephone: `+7${cart.phone.replace(/\D/g, '').slice(1)}`, servesCuisine: ['Суши', 'Роллы', 'Пицца', 'Японская кухня'], hasMenu: `${SITE_URL}/menu`, priceRange: '₽₽',
    address: { '@type': 'PostalAddress', streetAddress: 'Пугачёвский тракт, 80', addressLocality: 'Самара', postalCode: '443065', addressCountry: 'RU' },
    areaServed: { '@type': 'City', name: 'Самара' },
    ...(hours ? { openingHoursSpecification: hours } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    potentialAction: { '@type': 'OrderAction', target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/menu` }, deliveryMethod: ['http://purl.org/goodrelations/v1#DeliveryModeOwnFleet', 'http://purl.org/goodrelations/v1#DeliveryModePickUp'] },
  };
  return (
    <div className="py-2 md:py-4">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <h1 className="sr-only">Доставка суши, роллов и пиццы в Самаре — iSushiClub</h1>
      <Banners banners={banners} intervalMs={bannerIntervalMs} />
      <PromoStrip promos={cart.promos} />
      <div id="menu" className="mt-4 scroll-mt-24" />
      <Suspense fallback={<MenuSkeleton />}><MenuSection categoryImages={categoryImages} categoryImagesMobile={categoryImagesMobile} categoryIcons={categoryIcons} /></Suspense>
      <CartSection settings={cart} />
      <section className="rounded-[28px] bg-blush/60 p-6 sm:p-10">
        <h2 className="mb-4 text-center text-3xl font-extrabold">{about.title}</h2>
        <div className="mx-auto max-w-3xl space-y-3 text-sm leading-relaxed">
          {about.blocks?.map((t, i) => <p key={i} className={i === 0 ? 'font-bold' : ''}>{t}</p>)}
          {about.list?.length > 0 && <><p className="font-bold">{about.listTitle}</p><ul className="list-disc space-y-1 pl-6">{about.list.map((t) => <li key={t}>{t}</li>)}</ul></>}
          {about.outro && <p>{about.outro}</p>}
        </div>
      </section>
      <DeliveryMap settings={cart} />
      <QuestionsBlock q={questions} />
      {mapEmbed && <iframe src={mapEmbed} title="Карта" loading="lazy" className="mt-6 h-72 w-full rounded-[28px] border-0" />}
    </div>
  );
}
