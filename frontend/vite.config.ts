import {defineConfig} from 'vite';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
export default defineConfig({server:{host:'0.0.0.0',proxy:{'/api':'http://127.0.0.1:8000'}},plugins:[{name:'precache',closeBundle(){const assets=readdirSync('dist/assets').map(x=>'/assets/'+x);const path='dist/sw.js';writeFileSync(path,readFileSync(path,'utf8').replace("'trainings-v1'","'trainings-"+Date.now()+"'").replace("'/icon.svg'","'/icon.svg',"+assets.map(x=>JSON.stringify(x)).join(',')));}}]});
