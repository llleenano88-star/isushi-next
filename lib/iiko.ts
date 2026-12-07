import 'server-only';
// iiko Cloud API. Только сервер. Ключи — из env без NEXT_PUBLIC_.
const BASE = process.env.IIKO_API_URL ?? 'https://api-ru.iiko.services';
const ORG = () => process.env.IIKO_ORGANIZATION_ID!;
// Selected iiko terminal group for the iSushiClub website (Пугачевский Тракт).
const TERMINAL_GROUP_ID = 'b7c74be3-7fb3-24e6-0169-c37095bf00cc';
let cache: { token: string; exp: number } | null = null;

async function token() {
  if (cache && cache.exp > Date.now()) return cache.token;
  const appId = process.env.IIKO_APP_ID;
  const clientSecret = process.env.IIKO_CLIENT_SECRET;
  const apiKey = process.env.IIKO_API_KEY ?? process.env.IIKO_API_LOGIN;
  if (!appId || !clientSecret || !apiKey) {
    throw new Error('iiko: задайте IIKO_APP_ID, IIKO_CLIENT_SECRET и IIKO_API_KEY в переменных окружения');
  }
  const r = await fetch(`${BASE}/api/v2/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ appId, clientSecret, apiKey }),
    cache: 'no-store',
    signal: AbortSignal.timeout(8000), // без таймаута зависший iiko вешал весь заказ
  });
  if (!r.ok) throw new Error(`iiko auth ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const data = await r.json();
  if (!data?.token) throw new Error('iiko auth: API не вернул token');
  cache = { token: data.token, exp: Date.now() + 50 * 60_000 };
  return cache.token;
}
export async function iiko<T = any>(path: string, body: unknown, timeoutMs = 10_000): Promise<T> {
  const r = await fetch(`${BASE}${path}`, { method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(timeoutMs), headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}` }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`iiko ${path} ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return r.json();
}

export const fetchNomenclature = () => iiko('/api/1/nomenclature', { organizationId: ORG() });

// Внешнее меню (то, что настроено в iikoWeb → «Внешнее меню»).
// Если IIKO_EXTERNAL_MENU_ID не задан в env, берётся первое меню из списка.
export async function fetchExternalMenu() {
  const { organizations } = await iiko('/api/1/organizations', {});
  const orgId = organizations?.[0]?.id;
  if (!orgId) throw new Error('iiko: нет организаций');
  const { externalMenus } = await iiko('/api/2/menu', {});
  const externalMenuId = externalMenus?.[0]?.id;
  if (!externalMenuId) throw new Error('iiko: нет внешних меню');
  const body = { externalMenuId, organizationIds: [orgId] };
  try {
    return await iiko('/api/2/menu/by_id', body);
  } catch (e: any) {
    throw new Error(`${String(e.message).slice(0, 100)} | body=${JSON.stringify(body)} | typeof id=${typeof externalMenuId}`);
  }
}

export async function createDelivery(o: { number: string; phone: string; name: string; receiveType: string; address?: string; street?: string; house?: string; flat?: string; entrance?: string; floor?: string; doorphone?: string; addressComment?: string; comment?: string; paymentMethod: string; note?: string; completeBefore?: string;
  items: { iikoId: string; sizeId?: string | null; price: number; qty: number; comment?: string }[] }) {
  const delivery = o.receiveType === 'delivery';
  const city = process.env.IIKO_CITY?.trim() ?? '';
  // Новый формат iiko City: line1 содержит город, улицу и дом;
  // квартира, подъезд, этаж и домофон передаются отдельными полями.
  const addressLine1 = [city, o.street?.trim(), o.house?.trim() ? `д. ${o.house.trim()}` : ''].filter(Boolean).join(', ') || o.address?.trim() || '';
  if (delivery && !addressLine1) throw new Error('iiko: не удалось сформировать адрес доставки (пустое поле line1)');
  const comment = [o.note, o.comment, `Оплата: ${o.paymentMethod === 'cash' ? 'наличными при получении' : o.paymentMethod === 'transfer' ? 'переводом при получении' : o.paymentMethod === 'qr' ? 'по QR-коду при получении' : o.paymentMethod === 'card' ? 'картой при получении' : 'переводом или по QR-коду при получении'}`].filter(Boolean).join('. ');
  const res = await iiko('/api/1/deliveries/create', {
    organizationId: ORG(), terminalGroupId: TERMINAL_GROUP_ID,
    order: {
      ...(o.completeBefore ? { completeBefore: o.completeBefore } : {}),
      externalNumber: o.number, phone: `+7${o.phone.slice(1)}`, comment,
      orderServiceType: delivery ? 'DeliveryByCourier' : 'DeliveryByClient',
      customer: { name: o.name, type: 'one-time' },
      items: o.items.map((i) => ({ type: 'Product', productId: i.iikoId, amount: i.qty, price: i.price, ...(i.sizeId ? { productSizeId: i.sizeId } : {}), ...(i.comment ? { comment: i.comment } : {}) })),
      ...(delivery && { deliveryPoint: {
        address: {
          type: 'city', line1: addressLine1,
          ...(o.flat?.trim() ? { flat: o.flat.trim() } : {}),
          ...(o.entrance?.trim() ? { entrance: o.entrance.trim() } : {}),
          ...(o.floor?.trim() ? { floor: o.floor.trim() } : {}),
          ...(o.doorphone?.trim() ? { doorphone: o.doorphone.trim() } : {}),
        },
        ...(o.addressComment?.trim() ? { comment: o.addressComment.trim() } : {}),
      } }),
    },
  });
  const info = res?.orderInfo;
  // iiko может ответить 200, но сообщить, что заказ создать не удалось: тогда считаем это ошибкой
  if (info?.creationStatus === 'Error') throw new Error(`iiko не создал заказ: ${info?.errorInfo?.message ?? info?.errorInfo?.description ?? info?.errorInfo?.code ?? 'причина не указана'}`);
  return info?.id as string | undefined;
}

// Автоподтверждение: заказ с сайта сразу уходит из статуса «Не подтверждён», оператору нажимать ничего не нужно.
// iiko создаёт заказ не мгновенно, поэтому пробуем несколько раз с короткой паузой (всего до ~6 секунд).
// Отключить: переменная IIKO_AUTO_CONFIRM=0. Ошибка подтверждения заказ не ломает: он останется в iiko «не подтверждённым».
// Проверка: сохранил ли iiko комментарии к блюдам (там время готовности). null = не удалось проверить.
export async function iikoItemCommentStored(orderId: string): Promise<boolean | null> {
  try {
    const r = await iiko('/api/1/deliveries/by_id', { organizationId: ORG(), orderIds: [orderId] });
    const items = r?.orders?.[0]?.order?.items;
    if (!Array.isArray(items)) return null;
    return items.some((i: any) => typeof i?.comment === 'string' && i.comment.trim().length > 0);
  } catch { return null; }
}

// Печать чека доставки сразу после создания (нужно для заказов «ко времени», которые iiko иначе держит до своего срока).
// Отключить: переменная IIKO_PRINT_TIMED=0. Возвращает true или текст причины неудачи.
export async function printDeliveryBill(orderId: string): Promise<true | string> {
  if (process.env.IIKO_PRINT_TIMED === '0') return true;
  try { await iiko('/api/1/deliveries/print_delivery_bill', { organizationId: ORG(), orderId }); return true; }
  catch (e: any) { return `Чек не напечатан автоматически: ${String(e?.message ?? e).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 250)}`; }
}

export async function confirmDelivery(orderId: string): Promise<true | string> { // true = подтверждён, строка = причина неудачи
  if (process.env.IIKO_AUTO_CONFIRM === '0') return true;
  let last = '';
  for (let i = 0; i < 4; i++) {
    await new Promise((r) => setTimeout(r, i === 0 ? 1200 : 1500));
    try { await iiko('/api/1/deliveries/confirm', { organizationId: ORG(), orderId }); return true; }
    catch (e: any) { last = String(e?.message ?? e); if (i === 3) console.error('iiko confirm failed', e); }
  }
  return `Заказ создан в iiko, но не подтверждён автоматически: ${last.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 250)}`;
}

export const registerWebhook = (uri: string) => iiko('/api/1/webhooks/update_settings', {
  organizationId: ORG(), webHooksUri: uri, authToken: process.env.IIKO_WEBHOOK_SECRET,
  webHooksFilter: { deliveryOrderFilter: { orderStatuses: ['Unconfirmed', 'WaitCooking', 'ReadyForCooking', 'CookingStarted', 'CookingCompleted', 'Waiting', 'OnWay', 'Delivered', 'Closed', 'Cancelled'], errors: true } },
});

export const STATUS_MAP: Record<string, string> = {
  Unconfirmed: 'pending', WaitCooking: 'confirmed', ReadyForCooking: 'confirmed', CookingStarted: 'preparing',
  CookingCompleted: 'ready', Waiting: 'ready', OnWay: 'ready', Delivered: 'delivered', Closed: 'delivered', Cancelled: 'cancelled',
};