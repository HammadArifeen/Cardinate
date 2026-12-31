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
  android: { allowMixedContent: false },
  ios: { contentInset: 'never', scrollEnabled: false, allowsLinkPreview: false, preferredContentMode: 'mobile' },
  plugins: {
    SystemBars: { insetsHandling: 'native', initialViewportFitValueHint: 'cover', style: 'DARK' },
    // init() hides the splash as soon as the game is ready; the timer is only a safety net.
    SplashScreen: { launchAutoHide: true, launchShowDuration: 4000, launchFadeOutDuration: 250, backgroundColor: TEAL, androidScaleType: 'CENTER_CROP', showSpinner: false },
    LocalNotifications: { smallIcon: 'ic_stat_oozle', iconColor: '#FF3D8B' },
  },
};

export default config;
