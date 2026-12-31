import type { CapacitorConfig } from '@capacitor/cli';
import { BRAND } from './src/contract/brand.ts';

const TEAL = '#0B6E6E';

const config: CapacitorConfig = {
  appId: BRAND.appId,
  appName: BRAND.name,
  webDir: 'dist',
  backgroundColor: TEAL,
  loggingBehavior: 'debug',
  zoomEnabled: false,
  // Shown instead of the game when the phone's web engine is too old to draw it.
  server: { errorPath: 'unsupported.html' },
  android: { allowMixedContent: false, minWebViewVersion: 113 },
  ios: { contentInset: 'never', scrollEnabled: false, allowsLinkPreview: false, preferredContentMode: 'mobile' },
  plugins: {
    SystemBars: { insetsHandling: 'native', initialViewportFitValueHint: 'cover', style: 'DARK' },
    // src/platform/native.ts hides the splash once the first screen is painted; the timer is only a safety net.
    SplashScreen: { launchAutoHide: true, launchShowDuration: 4000, launchFadeOutDuration: 250, backgroundColor: TEAL, androidScaleType: 'CENTER_CROP', showSpinner: false },
    LocalNotifications: { smallIcon: 'ic_stat_oozle', iconColor: '#FF3D8B' },
  },
};

export default config;
