import { makeMarker, markerStart, moveMarker, resizeMarker, type Marker, type MarkerType } from '../core/markers.js';
import { snapTick } from './coordinates.js';

export interface MarkerGesture {
    source: Marker;
    anchor: number;
    action: 'create' | 'move' | 'start' | 'end';
}
export function createMarkerGesture(type: MarkerType, tick: number, snap: number): MarkerGesture {
    const start = snapTick(tick, snap);
    return { source: makeMarker(type, start, start + snap), anchor: start, action: 'create' };
}
export function editMarkerGesture(marker: Marker, tick: number, scale: number): MarkerGesture {
    let action: MarkerGesture['action'] = 'move';
    if (marker.type === 'arrow') {
        const a = Math.abs(tick - marker.start) * scale, b = Math.abs(tick - marker.end) * scale;
        if (Math.min(a, b) <= 8) action = a <= b ? 'start' : 'end';
    }
    return { source: marker, anchor: tick, action };
}
export function previewMarker(gesture: MarkerGesture, tick: number, snap: number): Marker {
    const { source, anchor, action } = gesture;
    const target = snapTick(tick, snap);
    if (action === 'create') {
        if (source.type !== 'arrow') return { ...source, time: target };
        return { ...source, start: Math.min(anchor, target), end: target === anchor ? anchor + snap : Math.max(anchor, target) };
    }
    if (action === 'move') return moveMarker(source, Math.round((tick - anchor) / snap) * snap);
    // Keep an existing unsnapped edge unchanged on a click with no movement.
    const delta = Math.round((tick - anchor) / snap) * snap;
    const original = source.type === 'arrow' ? (action === 'start' ? source.start : source.end) : markerStart(source);
    return resizeMarker(source, action, Math.max(0, original + delta));
}
