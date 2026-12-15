// Copy the same build into a separate Vinext Sites checkout. Never copy
// runtime state, credentials, user saves or the other project's Git metadata.
import {mkdirSync,copyFileSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const out=resolve(root,'.sites-cloud');
if(JSON.parse(readFileSync(resolve(out,'.openai/hosting.json'))).d1!=='DB')throw Error('Configure DB first');
const write=(file,text)=>writeFileSync(resolve(out,file),text);
const copy=(from,to)=>copyFileSync(resolve(root,from),resolve(out,to));
for(const dir of ['public/assets','app/api/league'])mkdirSync(resolve(out,dir),{recursive:true});
let html=readFileSync(resolve(root,'index.html'),'utf8').replace('<html lang="zh-CN">','<html lang="zh-CN" data-cloud>');
for(const file of ['style.css','art.js','match.js','season.js','render.js','cloud.js','account.js','arcade.js','assets/coast.png','assets/summer.png']){
  copy(file,'public/'+file);
  const version=createHash('sha256').update(readFileSync(resolve(root,file))).digest('hex').slice(0,10);
  html=html.replace('"'+file+'"','"'+file+'?v='+version+'"')
}
for(const file of ['app/page.tsx','public/favicon.svg'])rmSync(resolve(out,file),{force:true});
write('app/layout.tsx','export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="zh-CN"><body>{children}</body></html>}\n');
write('app/route.ts',`export function GET() {
  return new Response(${JSON.stringify(html)}, {headers:{
    'Content-Type':'text/html; charset=utf-8',
    'Cache-Control':'no-store',
    'Referrer-Policy':'no-referrer',
    'Content-Security-Policy':"default-src 'self'; object-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
  }})
}\n`);
copy('cloud/schema.ts','db/schema.ts');
for(const file of ['service.mjs','route.ts'])copy('cloud/'+file,'app/api/league/'+file);
