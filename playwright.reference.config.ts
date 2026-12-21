import { defineConfig } from '@playwright/test'
import base from './playwright.config'

export default defineConfig({
  ...base,
  use: { ...base.use, baseURL:'http://127.0.0.1:5197' },
  webServer: { command:'npm run dev -- --host 127.0.0.1 --port 5197 --strictPort --bypass-lock',
    url:'http://127.0.0.1:5197', reuseExistingServer:false, timeout:30000 },
})
