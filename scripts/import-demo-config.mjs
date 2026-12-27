import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const [logPath, envPath] = process.argv.slice(2);
if (!logPath || !envPath) throw Error('Usage: import-demo-config.mjs seed.log target.env');
const log = readFileSync(logPath, 'utf8');
const line=log.split(/\r?\n/).reverse().find(x=>x.startsWith('DEMO_CONFIG='));
if(!line) throw Error('Seed did not emit DEMO_CONFIG; no fabricated key will be used.');
const config=JSON.parse(line.slice('DEMO_CONFIG='.length));
const contractLine=log.split(/\r?\n/).reverse().find(x=>x.startsWith('DEMO_CONTRACT='));
if(contractLine){
 const contract=JSON.parse(contractLine.slice('DEMO_CONTRACT='.length));
 config.MEDUSA_SALES_CHANNEL_ID_ORVEL=contract.sales_channels?.orvel;
 config.MEDUSA_SALES_CHANNEL_ID_VEYRUN=contract.sales_channels?.veyrun;
 config.MEDUSA_SALES_CHANNEL_ID_LISERELLE=contract.sales_channels?.liserelle;
}
const patterns={ MEDUSA_PUBLISHABLE_KEY_ORVEL:/^pk_[a-z0-9]+$/i, MEDUSA_PUBLISHABLE_KEY_VEYRUN:/^pk_[a-z0-9]+$/i, MEDUSA_PUBLISHABLE_KEY_LISERELLE:/^pk_[a-z0-9]+$/i, MEDUSA_REGION_ID:/^reg_[a-z0-9]+$/i, MEDUSA_SALES_CHANNEL_ID_ORVEL:/^sc_[a-z0-9]+$/i, MEDUSA_SALES_CHANNEL_ID_VEYRUN:/^sc_[a-z0-9]+$/i, MEDUSA_SALES_CHANNEL_ID_LISERELLE:/^sc_[a-z0-9]+$/i };
for(const [k,re] of Object.entries(patterns)) if(typeof config[k]!=='string'||!re.test(config[k]))throw Error('Missing/invalid '+k);
let old=existsSync(envPath)?readFileSync(envPath,'utf8'):'';
old=old.split(/\r?\n/).filter(x=>!Object.keys(patterns).some(k=>x.startsWith(k+'='))).join('\n').replace(/\n+$/,'');
writeFileSync(envPath,old+'\n'+Object.keys(patterns).map(k=>k+'='+config[k]).join('\n')+'\n',{mode:0o600});
console.log('Live publishable Store credentials and region imported into local ignored env.');
