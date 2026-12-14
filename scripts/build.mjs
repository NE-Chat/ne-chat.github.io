import {readdir,readFile,mkdir,copyFile,stat} from 'node:fs/promises';
import path from 'node:path';
// No dependency or transpilation at runtime. Keep relative asset/module URLs.
const source=process.cwd(),output=path.join(source,'dist');
await mkdir(output,{recursive:true});
const excluded=new Set(['.git','node_modules','dist','artifacts','.playwright','tests','scripts','docs']);
let count=0;
async function copy(dir,relative='') {
  for(const entry of await readdir(dir,{withFileTypes:true})) {
    if(excluded.has(entry.name)||entry.name.startsWith('.')&&entry.name!=='.nojekyll')continue;
    const rel=path.join(relative,entry.name),src=path.join(source,rel),dest=path.join(output,rel);
    if(entry.isDirectory()){await mkdir(dest,{recursive:true});await copy(src,rel);}
    else if(/\.(html|css|js|mjs|svg|webp|png|jpe?g|gif|avif|woff2?|json|mp3)$/i.test(entry.name)&&!entry.name.startsWith('package')||entry.name==='.nojekyll') {
      await copyFile(src,dest);count++;
    }
  }
}
await copy(source);
for(const name of (await readdir(output)).filter(n=>/\.(html|css|m?js)$/.test(n))) {
  const text=await readFile(path.join(output,name),'utf8');
  const refs=[...text.matchAll(/(?:src=|href=|from\s*|url\(|new URL\()\s*['"](\.\/[^'"`?]+)(?:\?[^'"`]*)?['"]/g)];
  for(const [,ref] of refs)await stat(path.join(output,ref));
}
console.log(`Static build verified: ${count} files in dist/ (relative URLs, no server dependency).`);
