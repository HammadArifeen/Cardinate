# Releasing Oozle

The app runs today with Google's public **test** ads and with the store switched off on phones. Everything below is what the owner has to supply before a public release. Code never needs to change outside the files named here.

## 1. Values to fill in

| What | Where | Now |
|---|---|---|
| Landing page (used in dares, shares, privacy link) | build variable `VITE_SHARE_URL`, for CI a GitHub repository variable of the same name | empty: the web build links to its own address, the apps share text, picture and a dare code without a link, and have no privacy link (stores require one) |
| AdMob **app** id, Android | `android/app/src/main/res/values/strings.xml` → `admob_app_id` | Google test id |
| AdMob **app** id, iOS | `ios/App/App/Info.plist` → `GADApplicationIdentifier` | Google test id |
| AdMob **ad unit** ids (rewarded, interstitial × 2 platforms) | `src/platform/config.ts` → `ADS` | Google test ids |
| RevenueCat public SDK keys (`goog_…`, `appl_…`) | `src/platform/config.ts` → `REVENUECAT_KEYS` | empty: every price is `null`, buying returns `failed` |
| App / bundle id, if `com.oozle.game` is taken | `brand.ts`, `android/app/build.gradle` (+ `strings.xml`, Java package), Xcode target | `com.oozle.game` |
| Version | `android/app/build.gradle` `versionName` (build number from env `OOZLE_BUILD`); Xcode `MARKETING_VERSION` / `CURRENT_PROJECT_VERSION` | 1.0.0 (1) |

Never click live ads on your own devices. Register test devices in AdMob before switching the ids.

`https://<landing page>/` must serve: the web build (so a dare link is playable without the app), `/privacy` (linked from Settings), `/app-ads.txt`, and the two `.well-known` files from section 7. Check the name **Oozle** for trademarks in your launch countries before the store pages go live.

## 2. Accounts

1. **Apple Developer Program**: 99 USD a year. Sign the Paid Apps agreement, add bank and tax details; purchases stay invisible until this is done. Apply for the Small Business Program (15 % commission).
2. **Google Play Console**: 25 USD once. A new *personal* account must run a closed test with at least 12 testers for 14 days in a row before production access. Create the merchant profile.
3. **AdMob**: one app per platform, then the ad units: `rewarded` and `interstitial` on each. Under *Privacy & messaging* publish the **European regulations** message, the **US states** message and the **IDFA explainer**. The app shows them through Google's UMP SDK; on iOS the tracking prompt follows if the explainer has not already shown it.
4. **RevenueCat**: one project, both apps, with an App Store in-app-purchase key and a Play service account. No server is needed.

## 3. Products

Same id in App Store Connect, Play Console (*In-app products*) and RevenueCat. The type matters in RevenueCat too: it decides whether Google lets the item be bought again.

| Id | Type | Suggested price | Contents |
|---|---|---|---|
| `oozle_no_ads` | non-consumable | 1.99 USD | no more interstitials |
| `oozle_starter` | non-consumable | 2.99 USD | 120 Pearls, Humbug skin, 3 streak freezes |
| `oozle_splat_pass` | **consumable** | 4.99 USD | paid track of the current 28-day season |
| `oozle_pearls_s` | consumable | 2.99 USD | 120 Pearls |
| `oozle_pearls_m` | consumable | 4.99 USD | 220 Pearls |
| `oozle_pearls_l` | consumable | 9.99 USD | 600 Pearls |

- Any purchase also removes interstitials. Say so on the store page. Keep No Ads the cheapest item, or it is a bad deal.
- The pass is consumable because it is bought again each season. "Restore purchases" returns No Ads and the Starter Bundle, and also turns ads off again for anyone the store reports as having ever paid for anything. Pearls and passes themselves do not come back; tell players that before they buy. A store may not report finished consumables after a reinstall, so test this on both.
- The app does not sell the pass in the last 3 days of a season and warns in the last 7.
- Prices in the app always come from the store. The prices in `config.ts` appear only in the preview store (`VITE_DEMO_STORE=1`).
- Purchases that finish while the app is closed, or after a parent approves them, are delivered through `onLatePurchase` at the next start.
- Test with a Sandbox Apple account and a Play licence tester: buy, cancel, buy twice, kill the app mid-purchase, reinstall and restore.

## 4. app-ads.txt

Serve this at the root of the exact domain shown as developer website in both stores:

```
google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0
```

## 5. Privacy answers

The game has no accounts and no server. Progress stays on the device (plus the phone's own backup). Data leaves the device only through Google's ad SDK and RevenueCat. `track()` keeps events in memory; if you connect an analytics SDK with `setAnalyticsAdapter`, add it to every answer below.

**App Store privacy label**

| Data | Purpose | Linked to user | Tracking |
|---|---|---|---|
| Device ID | third-party advertising, analytics | no | yes |
| Coarse location (from IP) | third-party advertising | no | yes |
| Product interaction, advertising data | third-party advertising, analytics | no | yes |
| Crash and performance data | app functionality, analytics | no | no |
| Purchase history | app functionality | no | no |

Compare with the current disclosure pages of AdMob and RevenueCat before submitting; they are the authority and they change.

**Google Play data safety**: collects *and shares* approximate location, app interactions, diagnostics, device or other ids (advertising, fraud prevention, analytics). Collects purchase history (app functionality). Encrypted in transit: yes. Deletion: progress is erased in Settings or by uninstalling; give a support address for the rest. **Advertising ID declaration**: yes, for advertising. **Contains ads**: yes.

**Privacy policy** must name the developer, a contact address, Google AdMob and RevenueCat, the consent choices (Settings → Ad privacy choices), and the retention terms.

## 6. Age rating

- Audience: **13+**. Do not select child age groups in Play and do not enter Apple's Kids category: the art is cute, and those programmes forbid this ad setup.
- Questionnaire: mild cartoon mess, no violence, no chat, no user content, no gambling, no paid randomness, ads yes, purchases yes. Expect 4+ on Apple, Everyone / PEGI 3 on Google.
- Ads are capped at Google's "G" content rating (`ADS.maxRating`).

## 7. Deep links

`oozle://dare?dare=…` already opens the app. For ordinary web links to open the app too:

**Android**: add to the activity in `AndroidManifest.xml`

```xml
<intent-filter android:autoVerify="true">
    <action android:name="android.intent.action.VIEW" />
    <category android:name="android.intent.category.DEFAULT" />
    <category android:name="android.intent.category.BROWSABLE" />
    <data android:scheme="https" android:host="YOUR.DOMAIN" />
</intent-filter>
```

and serve `/.well-known/assetlinks.json` with the **Play App Signing** SHA-256 (Play Console → App integrity):

```json
[{ "relation": ["delegate_permission/common.handle_all_urls"],
   "target": { "namespace": "android_app", "package_name": "com.oozle.game", "sha256_cert_fingerprints": ["AA:BB:…"] } }]
```

**iOS**: in Xcode add *Associated Domains* → `applinks:YOUR.DOMAIN`, and serve `/.well-known/apple-app-site-association` (no extension, `application/json`):

```json
{ "applinks": { "details": [{ "appIDs": ["TEAMID.com.oozle.game"], "components": [{ "/": "/", "?": { "dare": "?*" } }] }] } }
```

## 8. Building

Toolchain: Node 22, Capacitor 8.7, JDK 21, Android SDK 36, Xcode 26 or later. Google Play accepts new apps and updates only with **target API 36** (set in `android/variables.gradle`); Apple accepts only uploads built with **Xcode 26 / the iOS 26 SDK**.

```
npm ci && npm run build && npx cap sync
```

Build variables, both optional:

| Variable | Meaning |
|---|---|
| `VITE_SHARE_URL` | Public address of the game, used in every shared link. |
| `VITE_DEMO_STORE=1` | Adds a pretend store and pretend ads, labelled "Preview: nothing is charged". For showing the game to people only: never set it for a public build. `npm run build:single` and `npm run dev` set it by themselves. |

Supported from iOS 16.4 and Android WebView 113. Older WebViews see `public/unsupported.html`.

**CI** (`.github/workflows/oozle.yml`) builds on every push to `main` or `claude/**`: the web build, an installable debug APK and an unsigned simulator app, all under the run's *Artifacts*.

**Android release**: create an upload key once and keep it out of git.

```
keytool -genkeypair -v -keystore oozle-upload.jks -alias oozle -keyalg RSA -keysize 4096 -validity 10000
```

Put `storeFile` (relative to `android/`), `storePassword`, `keyAlias` and `keyPassword` in `android/keystore.properties`, or set `OOZLE_KEYSTORE`, `OOZLE_KEYSTORE_PASSWORD`, `OOZLE_KEY_ALIAS`, `OOZLE_KEY_PASSWORD`. Then `cd android && OOZLE_BUILD=2 ./gradlew bundleRelease` and upload the `.aab` with Play App Signing on.

**iOS release**: `npx cap open ios`, choose your team, add the *In-App Purchase* capability, then Product → Archive → Distribute. The app is iPhone only and portrait; iPads run it in compatibility mode.

**Icons**: edit `resources/icon.svg`, run `node scripts/platform-icons.mjs`. Store images land in `resources/store/`.

## 9. Store listing drafts

**Name** (30 max): `Oozle: Goo Puzzle Roguelike`
**Subtitle, iOS** (30 max): `Grow it. Pop it. Make a mess.`
**Short description, Play** (80 max): `Join up the goo, grow one enormous wobbly creature, then POP it for huge combos!`
**Keywords, iOS** (100 max): `slime,blob,tile,combo,roguelite,deck,strategy,brain,relaxing,offline,daily,satisfying,logic,jelly`

**Description**

> You are goo, loose in a spotless house. The cleaners are coming.
>
> Drop splatty tiles so the goo joins up into one enormous wobbling creature. Then hold your nerve, and POP it. The bigger the goo, the bigger the KABLOOEY.
>
> **EASY TO PLAY, HARD TO PUT DOWN**
> Tap to turn a tile, drag to drop it, press and hold to pop. One thumb, about a minute a stage.
>
> **EVERY RUN IS DIFFERENT**
> Draft new tiles, fuse them in the lab, and stack mutations until one drop sets off the whole board.
>
> **OUTSMART THE CLEANERS**
> Sir Squeegee, Big Soak, Hooverella and friends always show their next move. Use it against them.
>
> **RAISE A TANK OF OOZLINGS**
> Twelve goo creatures, each with an ability that changes how you play.
>
> **THE DAILY SPLAT**
> One board, the same for everybody, one official try a day. Share your splat and dare a friend to beat it.
>
> **FAIR BY DESIGN**
> Plays offline. No energy timers. No loot boxes. Every Oozling can be earned just by playing, and any purchase removes the ads between runs.

**Screenshots** (portrait; iPhone 6.9" at 1320 × 2868, Play at 1080 × 1920 or taller; show real play, caption on top)

1. A board-filling goo with one face: "Grow it…"
2. The KABLOOEY pop mid-burst: "…then POP it"
3. A boss with its next move marked: "Outsmart the cleaners"
4. Three mutations to choose from: "Break the rules"
5. The tank full of Oozlings: "Raise a gang of goo"
6. Daily result card: "Dare your friends"

**Preview video** (15–25 s): start on the hand dropping the last tile, pop within the first three seconds, no logo first. Feature graphic: `resources/store/play-feature-1024x500.png`.

## 10. Launch checklist

- [ ] Section 1 values are live, and test ads no longer appear in a release build
- [ ] Consent form shown with an EEA test device; tracking prompt shown on iOS; both refused: the game still works
- [ ] Rewarded ad: watch to the end, close early, turn on airplane mode
- [ ] All purchases tested on both stores, including restore
- [ ] Dare link opens the app cold, opens it warm, and opens the web build without the app
- [ ] Android back button, a phone call mid-run, killing the app mid-run: the run resumes
- [ ] Notification arrives, uses the right icon, and stops when switched off in Settings
- [ ] Notch, punch-hole, gesture bar and three-button bar phones; a small phone (360 × 640); a 120 Hz phone; an old Android phone with WebView 113 or newer, and one below that (it must show the "update your WebView" page); an iPhone on iOS 16.4
- [ ] Play pre-launch report clean; TestFlight external test approved
- [ ] Privacy policy, support address, `app-ads.txt` reachable
- [ ] Phased release (iOS) and staged rollout from 10 % (Play)

## 11. Soft launch

Two to four weeks in two or three smaller English-speaking markets (for example New Zealand, Ireland, the Philippines) before going worldwide. These are working goals for a casual puzzle game, not forecasts:

| Measure | Keep going | Stop and fix |
|---|---|---|
| Tutorial finished | ≥ 85 % | < 70 % |
| Day 1 / day 7 / day 30 retention | ≥ 40 / 15 / 5 % | < 30 / 8 / 2 % |
| Sessions a day, minutes a session | ≥ 3, ≥ 8 | < 2, < 5 |
| Rewarded ads per daily player | ≥ 1.5 | < 0.5 |
| Players who ever pay | ≥ 1.5 % | < 0.5 % |
| Results shared, per daily player | ≥ 3 % | < 1 % |
| Crash-free sessions | ≥ 99.7 % | < 99 % |

Connect an analytics SDK through `setAnalyticsAdapter` first; without one only the store consoles and AdMob report numbers. Fix in this order: crashes, tutorial, day 1, day 7, and only then revenue.
