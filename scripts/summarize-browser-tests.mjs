import {existsSync,readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {dirname} from "node:path";
const [from,to]=process.argv.slice(2);
if(!from||!to)throw Error("Provide source and destination.");
if(!existsSync(from)){console.log("No browser report to summarize.");process.exit(0);}
const d=JSON.parse(readFileSync(from,"utf8"));
const tests=[];
function scan(s){for(const sp of s.specs||[])for(const t of sp.tests||[])for(const r of t.results||[])tests.push({title:sp.title,status:r.status,duration_ms:r.duration});for(const child of s.suites||[])scan(child)}
for(const s of d.suites||[])scan(s);
mkdirSync(dirname(to),{recursive:true});
writeFileSync(to,JSON.stringify({stats:d.stats,tests},null,2));
