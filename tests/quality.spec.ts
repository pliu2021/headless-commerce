import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const evidence="docs/evidence";
for(const brand of ["orvel","veyrun"] as const){
  test(`${brand}: responsive layout, semantic server HTML, schema, basic accessibility and timing`,async({page,request})=>{
    mkdirSync(evidence,{recursive:true});
    const rows:unknown[]=[];
    const homeResponse=await request.get("/"+brand);
    expect(homeResponse.ok()).toBeTruthy();
    const html=await homeResponse.text();
    expect(html).toMatch(/<h1(?:\s|>)/);
    expect(html).toMatch(/<title>/);
    expect(html).toMatch(/rel="canonical"/);
    expect(html).toMatch(/noindex/);
    const handle=brand==="orvel"?"orvel-arc-one":"veyrun-traverse-28";
    const productPath=`/${brand}/products/${handle}`;
    const productResponse=await request.get(productPath);
    expect(productResponse.ok()).toBeTruthy();
    const productHtml=await productResponse.text();
    expect(productHtml).toContain('"@type":"Product"');
    expect(productHtml).toContain('"priceCurrency":"EUR"');
    expect(productHtml).toContain(brand==="orvel"?'"price":349':'"price":169');
    expect(productHtml).toContain('application/ld+json');
    const robots=(await request.get("/robots.txt"));
    expect(await robots.text()).toMatch(/Disallow:\s*\//);
    await page.addInitScript(()=>{
      let lcp=0,cls=0;
      try{new PerformanceObserver(list=>{for(const entry of list.getEntries())lcp=entry.startTime;}).observe({type:"largest-contentful-paint",buffered:true})}catch{}
      try{new PerformanceObserver(list=>{for(const entry of list.getEntries()){
        const e=entry as PerformanceEntry & {hadRecentInput?:boolean;value?:number}; if(!e.hadRecentInput)cls+=e.value||0;
      }}).observe({type:"layout-shift",buffered:true})}catch{}
      Object.defineProperty(window,"__demoPerf",{get:()=>({lcp,cls})});
    });
    for(const width of [1440,768,375]){
      await page.setViewportSize({width,height:width===375?812:1000});
      await page.goto("/"+brand,{waitUntil:"load"});
      await expect(page.getByRole("heading",{level:1})).toBeVisible();
      await expect(page.getByTestId("product-card")).toHaveCount(3);
      // Wait until actual visible asset load, not a networkidle timer that can hang in dev.
      await expect.poll(()=>page.evaluate(()=>Array.from(document.images).filter(img=>img.getBoundingClientRect().top<innerHeight).every(img=>img.complete&&img.naturalWidth>0))).toBeTruthy();
      const bounds=await page.evaluate(()=>({
        viewport:innerWidth, scroll:document.documentElement.scrollWidth,
        navigation:performance.getEntriesByType("navigation").map(x=>{const n=x as PerformanceNavigationTiming;return{domContentLoadedMs:n.domContentLoadedEventEnd,loadMs:n.loadEventEnd,transferBytes:n.transferSize}})[0],
        perf:(window as Window & {__demoPerf?:{lcp:number;cls:number}}).__demoPerf||{}
      }));
      expect(bounds.scroll).toBeLessThanOrEqual(bounds.viewport+1);
      const audit=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
      rows.push({width,bounds,a11y:audit.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}))});
      await page.screenshot({path:`${evidence}/${brand}-${width}.png`,fullPage:true});
      // Report and fail issues so this check cannot be represented as passed erroneously.
      expect.soft(audit.violations.map(v=>v.id),`WCAG issues ${brand} ${width}px`).toEqual([]);
    }
    await page.goto(productPath);
    await expect(page.getByTestId("add-to-cart")).toBeEnabled();
    await expect(page.getByRole("heading",{level:1})).toBeVisible();
    await page.screenshot({path:`${evidence}/${brand}-product-mobile.png`,fullPage:true});
    writeFileSync(`${evidence}/${brand}-quality.json`,JSON.stringify(rows,null,2));
  });
}
