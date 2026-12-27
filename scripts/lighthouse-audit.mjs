import {mkdirSync,writeFileSync} from "node:fs";
import {chromium} from "playwright";
import lighthouse from "lighthouse";
import {launch} from "chrome-launcher";
const root=process.env.DEMO_BASE_URL||"http://127.0.0.1:3000";
const chromePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||chromium.executablePath();
const chrome=await launch({chromePath,chromeFlags:["--headless","--no-sandbox","--disable-dev-shm-usage"]});
mkdirSync("docs/evidence",{recursive:true});
try{
  const summary=[];
  for(const brand of ["orvel","veyrun"]){
    const res=await lighthouse(root+"/"+brand,{port:chrome.port,output:"json",logLevel:"error",onlyCategories:["performance","accessibility","best-practices","seo"]});
    if(!res?.lhr)throw Error("No Lighthouse report "+brand);
    const lhr=res.lhr;
    summary.push({brand,mode:lhr.configSettings.formFactor,categories:Object.fromEntries(Object.entries(lhr.categories).map(([k,v])=>[k,v.score])),metrics:Object.fromEntries(["first-contentful-paint","largest-contentful-paint","cumulative-layout-shift","total-blocking-time","speed-index"].map(k=>[k,lhr.audits[k]?.displayValue])),seoFindings:lhr.categories.seo.auditRefs.map(r=>lhr.audits[r.id]).filter(a=>a&&a.score!==null&&a.score<1).map(a=>({id:a.id,title:a.title,score:a.score,displayValue:a.displayValue,explanation:a.explanation})),note:"Lab audit of local demo. Noindex intentional; not field CWV or production SLA."});
    writeFileSync("docs/evidence/lighthouse-"+brand+".json",JSON.stringify(summary.at(-1),null,2));
  }
  console.log(JSON.stringify(summary,null,2));
}finally{await chrome.kill();}
