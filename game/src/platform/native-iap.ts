import { Capacitor } from '@capacitor/core';
import { signal } from '@preact/signals';
import type { CustomerInfo, PurchasesStoreProduct } from '@revenuecat/purchases-capacitor';
import type { PlatformApi, ProductId } from '../contract/api';
import { track } from './analytics';
import { PRODUCTS, PRODUCT_IDS, REVENUECAT_KEYS, type Store } from './config';
import { Hub } from './guard';

type Sdk = typeof import('@revenuecat/purchases-capacitor');

let sdk: Sdk | null = null;
let storage: PlatformApi['storage'];
let busy = false;
let starting = false;
const products = signal<Partial<Record<ProductId, PurchasesStoreProduct>>>({});
const byStoreId = (sid: string) => PRODUCT_IDS.find((id) => sid === PRODUCTS[id].storeId || sid.startsWith(`${PRODUCTS[id].storeId}:`));

/* Paid for but not handed over yet: the app died mid-purchase, or a parent approved it later.
   Every store transaction is remembered once delivered, so nothing is granted twice. */
const LEDGER = 'platform.delivered';
const late = new Hub<[ProductId]>();
let listening = false;
let latest: CustomerInfo | null = null;
export function onLatePurchase(cb: (id: ProductId) => void) {
  late.add(cb);
  listening = true;
  if (latest && !busy) void settle(latest, null);
}
let chain: Promise<unknown> = Promise.resolve();

async function delivered(): Promise<Set<string>> {
  try { return new Set(JSON.parse((await storage.get(LEDGER)) ?? '[]') as string[]); } catch { return new Set(); }
}
/** Records transactions as delivered. `mine` is what the caller grants itself; anything else new goes to the listeners. */
function settle(info: CustomerInfo, mine: ProductId | 'all' | null): Promise<void> {
  const job = async () => {
    const seen = await delivered();
    const out: ProductId[] = [];
    let skip = mine;
    const before = seen.size;
    for (const t of info.nonSubscriptionTransactions) {
      if (seen.has(t.transactionIdentifier)) continue;
      const id = byStoreId(t.productIdentifier);
      if (id && skip !== 'all') {
        if (id === skip) skip = null;
        else if (listening) out.push(id);
        else continue; // nobody to hand it to yet
      }
      seen.add(t.transactionIdentifier);
    }
    if (seen.size !== before) await storage.set(LEDGER, JSON.stringify([...seen]));
    for (const id of out) { track('iap', { id, result: 'late' }); late.emit(id); }
  };
  const p = chain.then(job);
  chain = p.catch(() => {});
  return p;
}

/** Safe to call again: retries after an offline launch. */
export async function start(st: PlatformApi['storage']) {
  storage = st;
  const apiKey = REVENUECAT_KEYS[Capacitor.getPlatform() as Store];
  if (!apiKey || sdk || starting) return;
  starting = true;
  try {
    const m = await import('@revenuecat/purchases-capacitor');
    if (!(await m.Purchases.isConfigured()).isConfigured) await m.Purchases.configure({ apiKey });
    const { products: list } = await m.Purchases.getProducts({ productIdentifiers: PRODUCT_IDS.map((id) => PRODUCTS[id].storeId), type: m.PRODUCT_CATEGORY.NON_SUBSCRIPTION });
    const found: typeof products.value = {};
    for (const p of list) { const id = byStoreId(p.identifier); if (id) found[id] = p; }
    sdk = m;
    products.value = found;
    await m.Purchases.addCustomerInfoUpdateListener((info) => { latest = info; if (!busy) void settle(info, null); });
    latest = (await m.Purchases.getCustomerInfo()).customerInfo;
    await settle(latest, null);
  } catch (err) {
    console.warn('store unavailable', err);
  } finally {
    starting = false;
  }
}

/** Reads a signal, so a component that calls it re-renders when the store answers. */
export const price = (id: ProductId): string | null => products.value[id]?.priceString ?? null;

export async function buy(id: ProductId): Promise<'ok' | 'cancelled' | 'failed'> {
  const product = products.value[id];
  if (!sdk || !product || busy) return busy ? 'cancelled' : 'failed';
  const { Purchases, PURCHASES_ERROR_CODE: E } = sdk;
  busy = true;
  let result: 'ok' | 'cancelled' | 'failed' = 'failed';
  let pending = false;
  try {
    const { customerInfo } = await Purchases.purchaseStoreProduct({ product });
    await settle(customerInfo, id);
    result = 'ok';
  } catch (err) {
    const code = (err as { code?: string }).code;
    pending = code === E.PAYMENT_PENDING_ERROR; // awaiting approval; arrives through onLatePurchase
    if (code === E.PURCHASE_CANCELLED_ERROR || pending) result = 'cancelled';
    else if (code === E.PRODUCT_ALREADY_PURCHASED_ERROR && PRODUCTS[id].permanent) result = 'ok';
  } finally {
    busy = false;
  }
  track('iap', { id, result: pending ? 'pending' : result });
  return result;
}

export async function restore(): Promise<ProductId[]> {
  if (!sdk || busy) return [];
  const { Purchases } = sdk;
  busy = true;
  try {
    const { customerInfo } = await Purchases.restorePurchases();
    await settle(customerInfo, 'all');
    const owned = customerInfo.allPurchasedProductIdentifiers.map(byStoreId);
    return PRODUCT_IDS.filter((id) => PRODUCTS[id].permanent && owned.includes(id));
  } catch {
    return [];
  } finally {
    busy = false;
  }
}
