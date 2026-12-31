import { Capacitor } from '@capacitor/core';
import { signal } from '@preact/signals';
import type { RewardSpot } from '../contract/api';
import { track } from './analytics';
import { ADS, type Store } from './config';
import { guard, sleep } from './guard';

type Sdk = typeof import('@capacitor-community/admob');
type Kind = 'rewarded' | 'interstitial';

const unit = (k: Kind) => ADS[k][Capacitor.getPlatform() as Store];
const FRESH = 50 * 60_000; // Google expires loaded ads after an hour
const LONGEST = 4 * 60_000;

let sdk: Sdk | null = null;
const consent = signal<{ canRequestAds: boolean; privacyOptionsRequirementStatus: string } | null>(null);
let showing = false;
let starting = false;
const slot = {
  rewarded: { at: signal(0), loading: false, tries: 0 },
  interstitial: { at: signal(0), loading: false, tries: 0 },
};
const fresh = (k: Kind) => slot[k].at.value > 0 && Date.now() - slot[k].at.value < FRESH;

/** Consent (UMP) → iOS tracking prompt → SDK → preload. Runs behind the game at every launch; safe to call again after an offline one. */
export async function start() {
  if (sdk || starting) return;
  starting = true;
  try {
    const m = await import('@capacitor-community/admob');
    const { AdMob, AdmobConsentStatus } = m;
    let info = await guard(() => AdMob.requestConsentInfo(), null, 15_000);
    if (info?.isConsentFormAvailable && info.status === AdmobConsentStatus.REQUIRED) info = await AdMob.showConsentForm();
    consent.value = info;
    if (!info?.canRequestAds) return;
    if (Capacitor.getPlatform() === 'ios') {
      const t = await guard(() => AdMob.trackingAuthorizationStatus(), null);
      if (t?.status === 'notDetermined') await guard(() => AdMob.requestTrackingAuthorization(), undefined, 120_000);
    }
    await AdMob.initialize({ maxAdContentRating: m.MaxAdContentRating[ADS.maxRating] });
    sdk = m;
    void load('rewarded');
    void load('interstitial');
  } catch (err) {
    console.warn('ads unavailable', err);
  } finally {
    starting = false;
  }
}

async function load(k: Kind): Promise<void> {
  const s = slot[k];
  if (!sdk || s.loading || fresh(k)) return;
  s.loading = true;
  const { AdMob } = sdk;
  const got = await guard(() => (k === 'rewarded' ? AdMob.prepareRewardVideoAd({ adId: unit(k) }) : AdMob.prepareInterstitial({ adId: unit(k) })), null, 45_000);
  s.loading = false;
  s.at.value = got ? Date.now() : 0;
  s.tries = got ? 0 : s.tries + 1;
  if (!got && s.tries < 6) { await sleep(Math.min(120_000, 4000 * 2 ** s.tries)); return load(k); }
}

/** Shows a loaded ad and resolves once it has left the screen: true when the reward was earned. */
async function present(k: Kind): Promise<boolean> {
  if (!sdk || showing) return false;
  if (!fresh(k)) { slot[k].tries = 0; void load(k); return false; }
  const { AdMob, RewardAdPluginEvents: R, InterstitialAdPluginEvents: I } = sdk;
  showing = true;
  slot[k].at.value = 0;
  let earned = false;
  let close = () => {};
  const closed = new Promise<void>((r) => { close = r; });
  const subs = k === 'rewarded'
    ? [AdMob.addListener(R.Rewarded, () => { earned = true; }), AdMob.addListener(R.Dismissed, close), AdMob.addListener(R.FailedToShow, close)]
    : [AdMob.addListener(I.Dismissed, close), AdMob.addListener(I.FailedToShow, close)];
  const handles = await guard(() => Promise.all(subs), []);
  try {
    // The rewarded promise settles when the reward is earned, which is before the player closes the ad.
    const shown = k === 'rewarded' ? AdMob.showRewardVideoAd({ adId: unit(k) }).then(() => { earned = true; }) : AdMob.showInterstitial({ adId: unit(k) });
    shown.catch(close);
    await Promise.race([closed, sleep(LONGEST)]);
    if (k === 'rewarded' && !earned) await sleep(250);
  } catch (err) {
    console.warn('ad failed', err);
  } finally {
    handles.forEach((h) => void guard(() => h.remove(), undefined));
    showing = false;
    void load(k);
  }
  return earned;
}

/** Reads a signal, so a component that calls it re-renders when an ad arrives. */
export const rewardedReady = (_spot: RewardSpot) => fresh('rewarded');
export async function showRewarded(spot: RewardSpot) {
  const earned = await present('rewarded').catch(() => false);
  track('ad_rewarded', { spot, earned });
  return earned;
}
export async function showInterstitial() {
  if (!fresh('interstitial')) { slot.interstitial.tries = 0; void load('interstitial'); return; }
  await present('interstitial').catch(() => false);
  track('ad_interstitial');
}

/** True where law requires a permanent "Privacy choices" entry in Settings. */
export const privacyOptionsRequired = () => consent.value?.privacyOptionsRequirementStatus === 'REQUIRED';
export async function showPrivacyOptions() {
  await guard(async () => {
    const { AdMob } = await import('@capacitor-community/admob');
    await AdMob.showPrivacyOptionsForm();
    consent.value = await AdMob.requestConsentInfo();
  }, undefined, 10 * 60_000);
  if (!sdk && consent.value?.canRequestAds) void start();
}
