'use client';
import { useState } from 'react';
import { useCart } from '@/lib/store/cart';
import type { SuggestItem } from '@/lib/types';

function Card({ p }: { p: SuggestItem }) {
  const add = useCart((s) => s.add); const [vi, setVi] = useState(0);
  const v = p.variants[vi] ?? p.variants[0];
  return (
    <li className="flex w-40 shrink-0 snap-start flex-col overflow-hidden rounded-2xl bg-card shadow-soft">
      {p.image ? <div aria-hidden className="h-28 w-full bg-cover bg-center [background-blend-mode:darken]" style={{ backgroundImage: `url(${p.image})`, backgroundColor: '#f3f3f3' }} /> : <div aria-hidden className="grid h-28 w-full place-items-center bg-blush text-3xl">🍣</div>}
      <div className="flex flex-1 flex-col p-3">
        <div title={p.name} className="line-clamp-2 text-sm font-extrabold leading-tight">{p.name}</div>
        {p.variants.length > 1 && (
          <select aria-label="Размер" value={vi} onChange={(e) => setVi(Number(e.target.value))} className="mt-1.5 h-9 w-full rounded-full bg-blush px-2 text-xs font-bold outline-none">
            {p.variants.map((x, i) => <option key={x.label + i} value={i}>{x.label ? `${x.label} · ` : ''}{x.price} ₽</option>)}
          </select>
        )}
        <div className="mt-auto flex items-center justify-between pt-2">
          <b className="text-sm">{v.price} ₽</b>
          <button type="button" aria-label={`Добавить: ${p.name}`} onClick={() => add({ productId: p.id, name: p.name, label: v.label, price: v.price, image: p.image, categoryId: p.categoryId, isPromo: p.isPromo })} className="grid h-9 w-9 place-items-center rounded-full bg-brand text-xl font-black text-white">+</button>
        </div>
      </div>
    </li>
  );
}

// «Ещё что-нибудь?» под списком корзины: листается вбок, блюда выбираются в админке (раздел «Ещё что-нибудь»)
export default function CartSuggest({ items }: { items: SuggestItem[] }) {
  const cart = useCart((s) => s.items);
  const inCart = new Set(cart.filter((i) => !i.extra).map((i) => i.productId));
  const list = items.filter((p) => !inCart.has(p.id));
  if (!list.length) return null;
  return (
    <div className="mt-5">
      <p className="mb-2 text-base font-extrabold">Ещё что-нибудь?</p>
      <ul className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {list.map((p) => <Card key={p.id} p={p} />)}
      </ul>
    </div>
  );
}
