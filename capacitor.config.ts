import 'dotenv/config';
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.companysimulator.game',
  appName: 'Company Simulator',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    AdMob: {
      appId:
        process.env.VITE_ADMOB_APP_ID ||
        'ca-app-pub-6734599859746684~8228313411',
    },
  },
};

export default config;
