import { expand, TICKS, uid, type Project } from './model.js';

/** Persistent annotations use logical ticks, never viewport pixels. Each has
 * its own lane, ordered independently of the signal list. */
export type Marker =
    | { id: string; type: 'cursor' | 'note'; time: number; label: string }
    | { id: string; type: 'arrow'; start: number; end: number; label: string };
export type MarkerType = Marker['type'];

export function markerStart(marker: Marker): number {
    return marker.type === 'arrow' ? marker.start : marker.time;
}
export function markerEnd(marker: Marker): number {
    return marker.type === 'arrow' ? marker.end : marker.time;
}
export function markerLabel(marker: Marker): string {
    if (marker.label) return marker.label;
    if (marker.type === 'arrow') return 'Δ ' + (marker.end - marker.start) / TICKS + ' cycles';
    return marker.type === 'cursor' ? 't = ' + marker.time / TICKS : 'Note';
}
export function makeMarker(type: MarkerType, start: number, end = start + TICKS): Marker {
    return type === 'arrow'
        ? { id: uid(), type, start: Math.min(start, end), end: Math.max(start, end, Math.min(start, end) + 1), label: '' }
        : { id: uid(), type, time: start, label: type === 'note' ? 'Note' : '' };
}
export function putMarker(project: Project, marker: Marker): Project {
    const start = markerStart(marker), end = markerEnd(marker);
    if (!marker.id || project.signals.some(s => s.id === marker.id) ||
        !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 ||
        (marker.type === 'arrow' && end <= start) || marker.label.length > 500)
        throw new Error('Invalid marker time or label');
    const existing = project.markers.some(m => m.id === marker.id);
    const next = { ...project, markers: existing
        ? project.markers.map(m => m.id === marker.id ? marker : m)
        : [...project.markers, marker] };
    const expanded = end > project.duration ? expand(next, end) : next;
    if (!Number.isSafeInteger(expanded.duration)) throw new Error('Marker time exceeds supported range');
    return expanded;
}
export function removeMarker(project: Project, id: string): Project {
    return { ...project, markers: project.markers.filter(m => m.id !== id) };
}
/** Moving preserves the arrow duration; endpoint resizing cannot invert it. */
export function moveMarker(marker: Marker, delta: number): Marker {
    const shift = Math.max(-markerStart(marker), delta);
    return marker.type === 'arrow'
        ? { ...marker, start: marker.start + shift, end: marker.end + shift }
        : { ...marker, time: marker.time + shift };
}
export function resizeMarker(marker: Marker, endpoint: 'start' | 'end', tick: number): Marker {
    if (marker.type !== 'arrow') return marker;
    return endpoint === 'start'
        ? { ...marker, start: Math.max(0, Math.min(tick, marker.end - 1)) }
        : { ...marker, end: Math.max(marker.start + 1, tick) };
}
/** Absolute timing marks follow the same logical timeline transform as signals.
 * A point swallowed by deletion lands at the deletion boundary; a collapsed
 * interval is removed because it has no measurable duration. */
export function transformMarkers(markers: readonly Marker[], start: number, length: number, operation: 'insert' | 'delete'): Marker[] {
    const map = (tick: number) => operation === 'insert'
        ? tick < start ? tick : tick + length
        : tick < start ? tick : Math.max(start, tick - length);
    return markers.flatMap((m): Marker[] => {
        if (m.type !== 'arrow') return [{ ...m, time: map(m.time) }];
        const a = map(m.start), b = map(m.end);
        return a < b ? [{ ...m, start: a, end: b }] : [];
    });
}
