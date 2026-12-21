import {defineConfig} from '@playwright/test';
const port=process.env.PORT||'5173';
const url='http://127.0.0.1:'+port;
export default defineConfig({testDir:'./tests/e2e',use:{baseURL:url,viewport:{width:1440,height:900},channel:process.env.PLAYWRIGHT_CHANNEL||undefined},webServer:{command:'node scripts/dev.mjs',url,reuseExistingServer:true}});

