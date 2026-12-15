// Rebuild the offline release with only the Node.js standard library.
import {readFileSync, writeFileSync} from 'node:fs';
const read=(file,encoding='utf8')=>readFileSync(new URL(file,import.meta.url),encoding);
const page=read('index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,file)=>'<style>'+read(file)+'</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,file)=>'<script>\n'+read(file)+'\n</script>')
  .replace(/assets\/[a-z]+\.png/g,file=>'data:image/png;base64,'+read(file,'base64'));
writeFileSync(new URL('疾风足球.html',import.meta.url),page);
