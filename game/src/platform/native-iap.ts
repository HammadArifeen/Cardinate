import { Capacitor } from '@capacitor/core';
import { signal } from '@preact/signals';
import type { CustomerInfo, PurchasesStoreProduct } from '@revenuecat/purchases-capacitor';
import type { PlatformApi, ProductId } from '../contract/api';
import { track } from './analytics';
import { PRODUCTS, PRODUCT_IDS, restorable, REVENUECAT_KEYS, type Store } from './config';

type Sdk = typeof import('@revenuecat/purchases-capacitor');

let sdk: Sdk | null = null;
let storage: PlatformApi['storage'];
let busy = false;
let starting = false;
const products = signal<Partial<Record<ProductId, PurchasesStoreProduct>>>({});
const byStoreId = (sid: string) => PRODUCT_IDS.find((id) => sid === PRODUCTS[id].storeId || sid.startsWith(`${PRODUCTS[id].storeId}:`));

/* Paid for but not handed over yet: the app died mid-purchase, or a parent approved it later.
   A transaction is written to the ledger only after the game has saved what it bought, so a crash in between
   hands the goods over again at the next start instead of losing them. `seen` stops doubles within a session. */
const LEDGER = 'platform.delivered';
type LateBuyer = (id: ProductId) => unknown;
const late: LateBuyer[] = [];
const seen = new Set<string>();
let latest: CustomerInfo | null = null;
/** The callback grants the item; when it returns a promise, delivery counts once that has settled. */
export function onLatePurchase(cb: LateBuyer) {
  late.push(cb);
  if (latest && !busy) void settle(latest, null);
}
let chain: Promise<unknown> = Promise.resolve();
const inLine = (job: () => Promise<void>): Promise<void> => { const p = chain.then(job); chain = p.catch(() => {}); return p; };

async function ledger(): Promise<Set<string>> {
  try { return new Set(JSON.parse((await storage.get(LEDGER)) ?? '[]') as string[]); } catch { return new Set(); }
}
async function record(ids: string[]) {
  const have = await ledger(), before = have.size;
  ids.forEach((t) => have.add(t));
  if (have.size !== before) await storage.set(LEDGER, JSON.stringify([...have]));
}
/** Bought through buy(), waiting for the game to save. */
let unsaved: string[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
const SAVED_BY_NOW = 2500;
/** Call once the bought item is on disk. Without the call the game gets a moment for its own save. */
export function purchaseSaved(): Promise<void> {
  clearTimeout(timer);
  const ids = unsaved;
  unsaved = [];
  return ids.length ? inLine(() => record(ids)) : Promise.resolve();
}
/** Sorts out new transactions. `mine` is what the caller grants itself; anything else new goes to the listeners. */
function settle(info: CustomerInfo, mine: ProductId | 'all' | null): Promise<void> {
  return inLine(async () => {
    (await ledger()).forEach((t) => seen.add(t));
    const done: string[] = [], out: ProductId[] = [];
    let skip = mine;
    for (const { transactionIdentifier: tx, productIdentifier } of info.nonSubscriptionTransactions) {
      if (seen.has(tx)) continue;
      const id = byStoreId(productIdentifier);
      if (id && skip !== 'all') {
        if (id === skip) { skip = null; seen.add(tx); unsaved.push(tx); continue; }
        if (!late.length) continue; // nobody to hand it to yet
        out.push(id);
      }
      seen.add(tx); done.push(tx);
    }
    for (const id of out) {
      track('iap', { id, result: 'late' });
      for (const cb of late) try { await cb(id); } catch (err) { console.error(err); }
    }
    await record(done);
    if (unsaved.length) { clearTimeout(timer); timer = setTimeout(() => void purchaseSaved(), SAVED_BY_NOW); }
  });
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
    const paid = [...customerInfo.allPurchasedProductIdentifiers, ...customerInfo.nonSubscriptionTransactions.map((t) => t.productIdentifier)];
    return restorable(paid.map(byStoreId));
  } catch {
    return [];
  } finally {
    busy = false;
  }
}
