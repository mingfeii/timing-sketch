import {readFile,writeFile} from 'node:fs/promises';
import {posix} from 'node:path';
// Deliberately small fixed-module bundler for this dependency-free application.
// Build fails rather than silently accepting an unsupported import/export syntax.
const modules = [
 ['core/model.js','TICKS uid newSignal blank normalize indexAt valueAt setRange setSegment moveTransition insertTransition deleteTransition copyRange pasteRange repeatRange clearRange updateSignal expand sample'],
 ['core/signal-edits.js','shiftSignals MAX_BUS_CELLS isBusSequence fillBus'],
 ['core/markers.js','markerStart markerEnd markerLabel makeMarker putMarker removeMarker moveMarker resizeMarker transformMarkers'],
 ['core/ports.js','parsePorts makePorts'],
 ['editor/history.js','History'],
 ['editor/range.js','captureRange pasteClip eraseRange repeatClip rangeIds makeRange captureBlock blockTargets pasteBlock eraseBlock moveBlock setBlockLevel editTime'],
 ['interaction/coordinates.js','ROW DEFAULT_SCALE MIN_SCALE MAX_SCALE DEFAULT_SNAP timeAt snapTick cellAt zoomAround nearestEdge edgeTarget'],
 ['renderer/waveform.js','esc clockValue wave grid renderViewport renderEditOverlay'],
 ['interaction/marker-gesture.js','createMarkerGesture editMarkerGesture previewMarker'],
 ['renderer/markers.js','markerTypeLabel renderMarkers markerDocumentStyle'],
 ['persistence/project.js','parseProject restore autosave download save'],
 ['export/svg.js','suggestedDocumentEnd renderDocument toSVG'],
 ['export/png.js','pngDimensions toPNG'],
 ['components/export-dialog.js','exportDialogMarkup openExportDialog'],
 ['components/layout.js','layout'],
 ['components/signal-properties.js','renderSignalProperties'],
 ['components/marker-properties.js','renderMarkerProperties'],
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
 body=body.replace(/^export\s+(?=(?:async\s+function|function|class|const)\b)/gm,'');
 if(/^\s*(?:import|export)\s/m.test(body))throw new Error('Unsupported module syntax: '+file);
 program+='modules['+JSON.stringify(file)+']=(()=>{\n'+body+'\nreturn {'+names.split(' ').filter(Boolean).join(',')+'};\n})();\n';
}
const css=await readFile('dist/styles.css','utf8');
// The favicon and header logo share a single source asset. Inline both so
// copying only TimingSketch.html preserves its identity without an assets folder.
const icon=await readFile('dist/assets/timingsketch.svg');
const iconUrl='data:image/svg+xml;base64,'+icon.toString('base64');
const html=(await readFile('dist/index.html','utf8')).replace('<link rel="stylesheet" href="./styles.css">','<style>'+css+'</style>').replace('<script type="module" src="./main.js"></script>','<script>'+program.replace(/<\/script/gi,'<\\/script')+'</script>').replaceAll('./assets/timingsketch.svg',iconUrl);
await writeFile('dist/TimingSketch.html',html);console.log('Created dist/TimingSketch.html');

