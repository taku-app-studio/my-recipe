import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir:'tests',testMatch:'**/*.spec.ts',timeout:90_000,workers:1,
  use:{
    baseURL:process.env.RECIPE_TEST_URL||'http://localhost:4173',
    launchOptions:{executablePath:process.env.RECIPE_CHROMIUM,args:['--no-sandbox']},
    acceptDownloads:true
  },
  webServer:process.env.RECIPE_TEST_URL?undefined:{
    command:'npm run build && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url:'http://localhost:4173',timeout:60_000,reuseExistingServer:!process.env.CI
  }
})
