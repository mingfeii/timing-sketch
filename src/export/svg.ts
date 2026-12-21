import { TICKS, type Project } from '../core/model.js';
import { ROW } from '../interaction/coordinates.js';
import { esc, wave, grid } from '../renderer/waveform.js';
export interface DocumentOptions {
    mono?: boolean;
    transparent?: boolean;
    from?: number;
    to?: number;
}
export interface DocumentImage {
    svg: string;
    width: number;
    height: number;
}
/** Suggested export end, not a change to the project duration. Keep the final state
 * visible for at least one base cycle and do not infer a crop for clock-only data. */
export function suggestedDocumentEnd(project: Project): number {
    let last = 0;
    for (const signal of project.signals) {
        if (signal.type !== 'clock')
            last = Math.max(last, signal.transitions.at(-1)?.time ?? 0);
    }
    return last === 0 ? project.duration : Math.min(project.duration, last + TICKS);
}
/** Render a self-contained, viewport-independent document. Tick ranges are
 * half-open. User labels remain escaped SVG text. */
export function renderDocument(project: Project, options: DocumentOptions = {}): DocumentImage {
    const from = options.from ?? 0;
    const to = options.to ?? project.duration;
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 0 || to > project.duration || to <= from) {
        throw new Error('Invalid document time range');
    }
    const scale = 4;
    const labelWidth = project.signals.reduce((w, s) => Math.max(w, Array.from(s.name).length * 9 + 24), 160);
    const header = 40;
    const width = Math.ceil(labelWidth + (to - from) * scale + 16);
    const height = header + ROW * project.signals.length + 12;
    // Avoid generating enormous strings for long periodic signals.
    if (width > 250000 || height > 250000)
        throw new Error('Document is too large; export a smaller time range');
    const stroke = options.mono ? '#111827' : '#167568';
    const bus = options.mono ? '#f4f4f5' : '#e9f5f1';
    const clock = options.mono ? stroke : '#466ca9';
    const style = [
        '.wave{fill:none;stroke:' + stroke + ';stroke-width:1.8;stroke-linejoin:round}',
        '.clock{stroke:' + clock + '}',
        '.bus-shape{fill:' + bus + ';stroke:' + stroke + ';stroke-width:1.5}',
        '.bus-label{font:12px monospace;fill:#1f2937;text-anchor:middle}',
        '.axis-label{font:11px monospace;fill:#64748b}',
        '.unknown{fill:#eee;stroke:#888;stroke-dasharray:4 3}',
        '.dense-clock{fill:' + stroke + ';opacity:.25}'
    ].join('');
    let body = '<g transform="translate(' + labelWidth + ',0)">' + grid(from, to, scale, 0).labels + '</g>';
    project.signals.forEach((s, i) => {
        const y = header + i * ROW;
        body += '<text x="12" y="' + (y + 36) + '" font-family="monospace" font-size="13" fill="#1f2937">' +
            esc(s.name) + '</text><g transform="translate(' + labelWidth + ',0)">' +
            wave(s, y, from, to, scale) + '</g>';
    });
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height +
        '" viewBox="0 0 ' + width + ' ' + height + '"><style>' + style + '</style>' +
        (options.transparent ? '' : '<rect width="100%" height="100%" fill="white"/>') + body + '</svg>';
    return { svg, width, height };
}
/** Compatibility entry point for callers that only need the full SVG. */
export function toSVG(project: Project, mono = false, transparent = false): string {
    return renderDocument(project, { mono, transparent }).svg;
}
