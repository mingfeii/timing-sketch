import { TICKS } from '../core/model.js';
export const ROW = 64, DEFAULT_SCALE = 64 / TICKS, MIN_SCALE = 0.5, MAX_SCALE = 16;
export const DEFAULT_SNAP = TICKS / 2;
export const timeAt = (x: number, scroll: number, scale: number) => Math.max(0, (x + scroll) / scale);
export const snapTick = (time: number, step: number) => Math.max(0, Math.round(time / Math.max(1, step)) * Math.max(1, step));
export const cellAt = (time: number, step: number) => Math.max(0, Math.floor(time / Math.max(1, step)) * Math.max(1, step));
export const zoomAround = (oldScale: number, newScale: number, scroll: number, x: number) => Math.max(0, (scroll + x) * newScale / oldScale - x);
export function nearestEdge(times: readonly {
    time: number;
}[], tick: number, scale: number, radius = 8): number | null {
    let best: number | null = null, distance = radius;
    let lo = 1, hi = times.length;
    while (lo < hi) {
        const m = (lo + hi) >>> 1;
        if (times[m]!.time < tick)
            lo = m + 1;
        else
            hi = m;
    }
    for (const i of [lo - 1, lo]) {
        if (i < 1 || i >= times.length)
            continue;
        const d = Math.abs(times[i]!.time - tick) * scale;
        if (d <= distance) {
            best = i;
            distance = d;
        }
    }
    return best;
}
export function edgeTarget(times: readonly {
    time: number;
}[], index: number, tick: number, step: number): number {
    const low = Math.ceil((times[index - 1]!.time + 1) / step) * step;
    const high = Math.floor(((times[index + 1]?.time ?? Number.MAX_SAFE_INTEGER) - 1) / step) * step;
    return low <= high ? Math.max(low, Math.min(high, snapTick(tick, step))) : times[index]!.time;
}
