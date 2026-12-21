import { markerLabel, type Marker } from '../core/markers.js';
import type { Project } from '../core/model.js';
import { ROW } from '../interaction/coordinates.js';
import { esc } from './waveform.js';

export function markerTypeLabel(marker: Marker): string {
    return marker.type === 'arrow' ? 'Timing' : marker.type === 'cursor' ? 'Reference' : 'Note';
}

/** Keep label inside the visible time range, even when its anchor is at an edge.
 * SVG text remains selectable; narrow crops may compress long labels. */
function label(value: string, preferred: number, y: number, width: number): string {
    const estimate = Array.from(value).reduce((sum, ch) => sum + (ch.charCodeAt(0) > 255 ? 12 : 7.5), 0);
    const available = Math.max(1, width - 8);
    const used = Math.min(available, estimate);
    const x = Math.max(4, Math.min(preferred, width - used - 4));
    const fit = estimate > available ? ' textLength="' + available + '" lengthAdjust="spacingAndGlyphs"' : '';
    return '<text class="marker-text" x="' + x + '" y="' + y + '"' + fit + '>' + esc(value) + '</text>';
}

/** Same geometry is used in the interactive viewport and document export.
 * Cursor lines run over the signal region; labels / arrows get their own lanes. */
export function renderMarkers(project: Project, from: number, to: number, scale: number, top: number, height: number, selected: string | null = null): string {
    const width = Math.max(0, (to - from) * scale);
    if (!width || height <= 0) return '';
    const x = (tick: number) => (tick - from) * scale;
    const signalBottom = project.signals.length * ROW - top;
    let out = '';
    for (let i = 0; i < project.markers.length; i++) {
        const marker = project.markers[i]!;
        const lane = (project.signals.length + i) * ROW - top;
        if (marker.type === 'cursor' && marker.time >= from && marker.time <= to && signalBottom > 0) {
            out += '<path class="marker-reference" d="M ' + x(marker.time) + ' 0 V ' + Math.min(signalBottom, height) + '"/>';
        }
        if (lane + ROW <= 0 || lane >= height) continue;
        if (marker.id === selected) out += '<rect class="marker-selected" x="0" y="' + lane + '" width="' + width + '" height="' + ROW + '"/>';
        out += '<g class="marker-lane" data-marker-id="' + esc(marker.id) + '">';
        if (marker.type === 'arrow') {
            if (marker.start <= to && marker.end >= from) {
                const a = Math.max(0, x(marker.start)), b = Math.min(width, x(marker.end)), y = lane + 37;
                const head = Math.min(7, Math.max(1, (b - a) / 2));
                out += '<path class="marker-arrow" d="M ' + a + ' ' + y + ' H ' + b;
                if (marker.start >= from) out += ' M ' + (a + head) + ' ' + (y - 4) + ' L ' + a + ' ' + y + ' L ' + (a + head) + ' ' + (y + 4) + ' M ' + a + ' ' + (y - 9) + ' V ' + (y + 9);
                if (marker.end <= to) out += ' M ' + (b - head) + ' ' + (y - 4) + ' L ' + b + ' ' + y + ' L ' + (b - head) + ' ' + (y + 4) + ' M ' + b + ' ' + (y - 9) + ' V ' + (y + 9);
                out += '"/>' + label(markerLabel(marker), (a + b) / 2 - markerLabel(marker).length * 3.75, lane + 19, width);
            }
        } else if (marker.time >= from && marker.time <= to) {
            const at = x(marker.time);
            out += '<path class="marker-anchor" d="M ' + at + ' ' + (lane + 12) + ' V ' + (lane + 47) + '"/>';
            out += label(markerLabel(marker), at + 7, lane + 31, width);
        }
        out += '</g>';
    }
    return out;
}

export function markerDocumentStyle(mono: boolean): string {
    const ink = mono ? '#111827' : '#9a4c23';
    return '.marker-reference{fill:none;stroke:' + ink + ';stroke-width:1.2;stroke-dasharray:5 4;opacity:.8}' +
        '.marker-anchor,.marker-arrow{fill:none;stroke:' + ink + ';stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}' +
        '.marker-text{fill:' + ink + ';font:12px monospace}';
}
