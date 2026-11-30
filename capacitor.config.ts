import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.lastwind.game",
  appName: "آخرین کوک",
  webDir: "dist",
  backgroundColor: "#060913",
  server: {
    androidScheme: "https",
  },
  android: {
    backgroundColor: "#060913",
  },
};

export default config;
