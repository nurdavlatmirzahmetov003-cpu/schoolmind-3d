import type { CapacitorConfig } from '@capacitor/cli'
const config: CapacitorConfig = {
  appId: 'kz.informatika.quest', appName: 'Informatika Quest', webDir: process.env.QUEST_NATIVE_WEB_DIR || 'dist',
  backgroundColor: '#f3f9ff', android: { allowMixedContent: false, backgroundColor: '#f3f9ff' },
  plugins: { StatusBar: { overlaysWebView: false, style: 'DARK' }, SplashScreen: { launchShowDuration: 2200, backgroundColor: '#f3f9ff', showSpinner: false } }
}
export default config
