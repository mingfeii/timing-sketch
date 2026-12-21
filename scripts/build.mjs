import {mkdir, readdir, readFile, writeFile, copyFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import {join} from 'node:path';
await mkdir('dist',{recursive:true});
async function walk(src,dst){await mkdir(dst,{recursive:true});for(const entry of await readdir(src,{withFileTypes:true})){const a=join(src,entry.name),b=join(dst,entry.name);if(entry.isDirectory())await walk(a,b);else if(entry.name.endsWith('.ts'))await writeFile(b.replace(/\.ts$/,'.js'),stripTypeScriptTypes(await readFile(a,'utf8'),{mode:'strip'}));else await copyFile(a,b);}}
await walk('src','dist'); await copyFile('index.html','dist/index.html'); console.log('Built dist/');

await import('./standalone.mjs');
// Optional Windows shortcut icon; the HTML itself does not depend on it.
await copyFile('src/assets/TimingSketch.ico','dist/TimingSketch.ico');
