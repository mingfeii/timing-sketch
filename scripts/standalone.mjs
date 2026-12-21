import {readFile,writeFile} from 'node:fs/promises';
import {posix} from 'node:path';
// Deliberately small fixed-module bundler for this dependency-free application.
// Build fails rather than silently accepting an unsupported import/export syntax.
const modules = [
 ['core/model.js','TICKS uid newSignal blank normalize indexAt valueAt setRange setSegment moveTransition updateSignal expand sample'],
 ['editor/history.js','History'],
 ['interaction/coordinates.js','ROW DEFAULT_SCALE MIN_SCALE MAX_SCALE timeAt snapTick cellAt zoomAround'],
 ['renderer/waveform.js','esc clockValue wave grid renderViewport'],
 ['persistence/project.js','parseProject restore autosave download save'],
 ['export/svg.js','toSVG'],
 ['components/layout.js','layout'],
 ['main.js','']
];
let program='const modules=Object.create(null);\n';
for(const [file, names] of modules){
 let body=await readFile('dist/'+file,'utf8');
 body=body.replace(/^import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"];?\s*$/gm,(_,bindings,source)=>{
   const target=posix.normalize(posix.join(posix.dirname(file),source));
   if(!modules.some(([name])=>name===target))throw new Error('Unknown module: '+target);
   return 'const {'+bindings+'}=modules['+JSON.stringify(target)+'];';
 });
 body=body.replace(/^export\s+(?=(?:function|class|const)\b)/gm,'');
 if(/^\s*(?:import|export)\s/m.test(body))throw new Error('Unsupported module syntax: '+file);
 program+='modules['+JSON.stringify(file)+']=(()=>{\n'+body+'\nreturn {'+names.split(' ').filter(Boolean).join(',')+'};\n})();\n';
}
const css=await readFile('dist/styles.css','utf8');
const html=(await readFile('dist/index.html','utf8')).replace('<link rel="stylesheet" href="./styles.css">','<style>'+css+'</style>').replace('<script type="module" src="./main.js"></script>','<script>'+program.replace(/<\/script/gi,'<\\/script')+'</script>');
await writeFile('dist/TimingSketch.html',html);console.log('Created dist/TimingSketch.html');

