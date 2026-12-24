import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.aistudio.blockworld.qvrxkp',
  appName: 'Block World',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  android: {
    backgroundColor: '#1B3B2B',
    allowMixedContent: false,
    webContentsDebuggingEnabled: false
  }
};

export default config;
