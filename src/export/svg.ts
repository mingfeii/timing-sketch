import {TICKS,type Project} from '../core/model.js';
import {ROW} from '../interaction/coordinates.js';
import {esc,wave,grid} from '../renderer/waveform.js';
export function toSVG(p:Project,mono=false,transparent=false):string{
 const scale=4,label=160,head=40,width=label+p.duration*scale+12,height=head+ROW*p.signals.length+12;
 const stroke=mono?'#111827':'#167568',bus=mono?'#f4f4f5':'#e9f5f1';
 const style='.wave{fill:none;stroke:'+stroke+';stroke-width:1.8;stroke-linejoin:round}.bus-shape{fill:'+bus+';stroke:'+stroke+';stroke-width:1.5}.bus-label{font:12px monospace;fill:#1f2937;text-anchor:middle}.axis-label{font:11px monospace;fill:#64748b}.unknown{fill:#eee;stroke:#aaa;stroke-dasharray:4 3}.dense-clock{fill:'+stroke+';opacity:.25}';
 let body='<g transform="translate('+label+',0)">'+grid(0,p.duration,scale,0).labels+'</g>';
 p.signals.forEach((s,i)=>{const y=head+i*ROW;body+='<text x="12" y="'+(y+36)+'" font-family="monospace" font-size="13" fill="#1f2937">'+esc(s.name)+'</text><g transform="translate('+label+',0)">'+wave(s,y,0,p.duration,scale)+'</g>';});
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'"><style>'+style+'</style>'+(transparent?'':'<rect width="100%" height="100%" fill="white"/>')+body+'</svg>';
}

