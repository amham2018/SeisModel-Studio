// node -r ./scripts/use-firefox.cjs tests/name.mjs : runs a browser test in Firefox. Switches that only Chromium knows are dropped.
const p=require('playwright'),own=p.chromium;
Object.defineProperty(own,'launch',{configurable:true,value:({headless=true}={})=>p.firefox.launch({headless,firefoxUserPrefs:{'dom.workers.maxPerDomain':512}})});
