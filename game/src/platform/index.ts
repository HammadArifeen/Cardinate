import './polyfill';
import { Capacitor } from '@capacitor/core';
import type { PlatformApi } from '../contract/api';
import { DEMO_STORE } from './demo';
import { native } from './native';
import { web } from './web';

export const platform: PlatformApi = Capacitor.isNativePlatform() ? native : web;

export { recentEvents, setAnalyticsAdapter, type AnalyticsAdapter, type TrackedEvent } from './analytics';
/** Settings must show a "Privacy choices" row whenever `privacyOptionsRequired()` is true. */
export { privacyOptionsRequired, showPrivacyOptions } from './native-ads';
/** Purchases completed outside `buy()` (app killed mid-purchase, delayed approval). Grant them on arrival. */
export { onLatePurchase, purchaseSaved } from './native-iap';

/** False in the public web build: hide everything that costs real money or plays an ad there. */
export const sells = platform.native || DEMO_STORE;
/** Preview build: real-money items must carry the label "Preview: nothing is charged". */
export const demoStore = !platform.native && DEMO_STORE;
