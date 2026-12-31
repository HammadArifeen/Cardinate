/** Every value the owner fills in before release lives here. See docs/RELEASE.md. */
import type { ProductId } from '../contract/api';

export type Store = 'android' | 'ios';

/** Google's public demo ad units: always fill, never pay. App ids live in AndroidManifest.xml and Info.plist. */
export const ADS = {
  rewarded: { android: 'ca-app-pub-3940256099942544/5224354917', ios: 'ca-app-pub-3940256099942544/1712485313' },
  interstitial: { android: 'ca-app-pub-3940256099942544/1033173712', ios: 'ca-app-pub-3940256099942544/4411468910' },
  /** Highest content rating an ad may carry. */
  maxRating: 'General',
} as const;

/** RevenueCat public SDK keys. Empty = the store reports itself unavailable. */
export const REVENUECAT_KEYS: Record<Store, string> = { android: '', ios: '' };

export interface ProductSpec {
  /** same identifier in App Store Connect and Play Console */
  storeId: string;
  /** permanent products come back through "Restore purchases" */
  permanent: boolean;
  /** shown in the preview store only; native prices always come from the store */
  testPrice: string;
  label: string;
}
/** Every purchase stops the ads between runs, so No Ads has to stay the cheapest of them. */
export const PRODUCTS: Record<ProductId, ProductSpec> = {
  noads: { storeId: 'oozle_no_ads', permanent: true, testPrice: '$1.99', label: 'No Ads' },
  starter: { storeId: 'oozle_starter', permanent: true, testPrice: '$2.99', label: 'Starter Bundle' },
  pass: { storeId: 'oozle_splat_pass', permanent: false, testPrice: '$4.99', label: 'Splat Pass' },
  pearls_s: { storeId: 'oozle_pearls_s', permanent: false, testPrice: '$2.99', label: 'Handful of Pearls' },
  pearls_m: { storeId: 'oozle_pearls_m', permanent: false, testPrice: '$4.99', label: 'Jar of Pearls' },
  pearls_l: { storeId: 'oozle_pearls_l', permanent: false, testPrice: '$9.99', label: 'Bath of Pearls' },
};
export const PRODUCT_IDS = Object.keys(PRODUCTS) as ProductId[];
/** What "Restore purchases" hands back: the permanent items, and No Ads for anyone who ever paid for anything. */
export const restorable = (owned: readonly (ProductId | undefined)[]): ProductId[] =>
  PRODUCT_IDS.filter((id) => (PRODUCTS[id].permanent && owned.includes(id)) || (id === 'noads' && owned.some(Boolean)));

/** Custom scheme registered in AndroidManifest.xml and Info.plist. */
export const DEEP_LINK_SCHEME = 'oozle';
