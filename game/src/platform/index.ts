import { Capacitor } from '@capacitor/core';
import type { PlatformApi } from '../contract/api';
import { native } from './native';
import { web } from './web';

export const platform: PlatformApi = Capacitor.isNativePlatform() ? native : web;

export { recentEvents, setAnalyticsAdapter, type AnalyticsAdapter, type TrackedEvent } from './analytics';
/** Settings must show a "Privacy choices" row whenever `privacyOptionsRequired()` is true. */
export { privacyOptionsRequired, showPrivacyOptions } from './native-ads';
/** Purchases completed outside `buy()` (app killed mid-purchase, delayed approval). Grant them on arrival. */
export { onLatePurchase } from './native-iap';
