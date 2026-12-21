import { TICKS, indexAt, type Signal, type ClockSignal, type Project } from '../core/model.js';
import { ROW } from '../interaction/coordinates.js';
import type { WaveRange } from '../editor/range.js';
export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const f = (n: number) => Math.round(n * 100) / 100;
const path = (d: string, cls: string) => '<path class="' + cls + '" d="' + d + '"/>';
export function clockValue(s: ClockSignal, t: number): '0' | '1' {
    if (!s.periodic && t < s.phase)
        return s.initial;
    const offset = ((t - s.phase) % s.period + s.period) % s.period;
    return s.initial === '1' ? (offset < s.high ? '1' : '0') : (offset < s.period - s.high ? '0' : '1');
}
export function wave(s: Signal, y: number, from: number, to: number, scale: number): string {
    const x = (t: number) => f((t - from) * scale), hi = y + 19, lo = y + 45, mid = y + 32;
    const level = (v: string) => v === '1' ? hi : v === '0' ? lo : mid;
    if (s.type === 'clock') {
        if (s.period * scale < 3)
            return '<rect class="dense-clock" x="0" y="' + hi + '" width="' + x(to) + '" height="' + (lo - hi) + '"/>';
        const before = clockValue(s, from - 0.001), now = clockValue(s, from);
        let d = s.periodic && from === 0 && before !== now ? 'M 0 ' + level(before) + ' V ' + level(now) : 'M 0 ' + level(now);
        let k = Math.floor((from - s.phase) / s.period);
        if (!s.periodic) k = Math.max(0, k);
        const a = s.initial === '1' ? s.high : s.period - s.high;
        for (; s.phase + k * s.period <= to; k++) {
            for (const t of [s.phase + k * s.period, s.phase + k * s.period + a])
                if (t > from && t < to)
                    d += ' H ' + x(t) + ' V ' + level(clockValue(s, t));
        }
        return path(d + ' H ' + x(to), 'wave clock');
    }
    const list = s.transitions;
    const i = indexAt(list, from);
    let result = '', d = '';
    if (s.type === 'digital') {
        for (let j = i; j < list.length; j++) {
            const t = list[j]!;
            if (t.time >= to)
                break;
            const start = Math.max(from, t.time), end = Math.min(to, list[j + 1]?.time ?? to);
            if (end <= start)
                continue;
            const yy = level(t.value);
            d += (d ? ' V ' : 'M ' + x(start) + ' ') + yy + ' H ' + x(end);
            if (t.value === 'X' || t.value === 'Z')
                result += '<rect class="unknown" x="' + x(start) + '" y="' + hi + '" width="' + (x(end) - x(start)) + '" height="' + (lo - hi) + '"/><text class="bus-label" x="' + (x(start) + x(end)) / 2 + '" y="' + (mid + 4) + '">' + t.value + '</text>';
        }
        return result + path(d, 'wave digital');
    }
    for (let j = i; j < list.length; j++) {
        const t = list[j]!;
        if (t.time >= to)
            break;
        const start = Math.max(from, t.time), end = Math.min(to, list[j + 1]?.time ?? to);
        if (end <= start)
            continue;
        const l = x(start), r = x(end), bevel = Math.min(7, (r - l) / 2);
        const left = t.time < from ? 0 : bevel, right = (list[j + 1]?.time ?? Infinity) > to ? 0 : bevel;
        result += '<path class="bus-shape" d="M ' + l + ' ' + mid + ' L ' + (l + left) + ' ' + hi + ' H ' + (r - right) + ' L ' + r + ' ' + mid + ' L ' + (r - right) + ' ' + lo + ' H ' + (l + left) + ' Z"/>';
        if (r - l > 20) {
            const max = Math.max(1, Math.floor((r - l - 12) / 7));
            const label = t.value.length > max ? t.value.slice(0, Math.max(0, max - 1)) + '…' : t.value;
            result += '<text class="bus-label" x="' + ((l + r) / 2) + '" y="' + (mid + 4) + '">' + esc(label) + '</text>';
        }
    }
    return result;
}
export function grid(from: number, to: number, scale: number, height: number): {
    paths: string;
    labels: string;
} {
    let step = TICKS;
    while (step * scale < 38)
        step *= 2;
    let major = '', minor = '', labels = '';
    const x = (t: number) => f((t - from) * scale);
    if (TICKS * scale >= 32) {
        for (let t = Math.ceil(from / (TICKS / 2)) * TICKS / 2; t <= to; t += TICKS / 2)
            if (t % TICKS !== 0)
                minor += 'M ' + x(t) + ' 0 V ' + height + ' ';
    }
    for (let t = Math.ceil(from / step) * step; t <= to; t += step) {
        major += 'M ' + x(t) + ' 0 V ' + height + ' ';
        labels += '<text class="axis-label" x="' + (x(t) + 5) + '" y="22">' + (t / TICKS) + '</text>';
    }
    return { paths: path(minor, 'grid minor') + path(major, 'grid major'), labels };
}
export function renderViewport(project: Project, from: number, to: number, scale: number, top: number, height: number, selected: string | null, showGrid = true): string {
    const first = Math.max(0, Math.floor(top / ROW)), last = Math.min(project.signals.length, Math.ceil((top + height) / ROW));
    let out = '';
    if (showGrid)
        out += grid(from, to, scale, height).paths;
    for (let i = first; i < last; i++) {
        const s = project.signals[i]!, y = i * ROW - top;
        if (s.id === selected)
            out += '<rect class="selected-wave" x="0" y="' + y + '" width="' + xWidth(from, to, scale) + '" height="' + ROW + '"/>';
        out += path('M 0 ' + (y + ROW) + ' H ' + xWidth(from, to, scale), 'row-divider') + wave(s, y, from, to, scale);
    }
    return out;
}
const xWidth = (from: number, to: number, scale: number) => f((to - from) * scale);
export function renderEditOverlay(project: Project, from: number, to: number, scale: number, top: number, height: number, selected: string | null, range: WaveRange | null, cursor: number | null, controls = true, edgeControls = true): string {
    const x = (t: number) => f((t - from) * scale);
    let out = '';
    const ids = range?.ids ?? (range ? [range.id] : []);
    const rows = project.signals.map((s, i) => ({ s, i })).filter(({ s }) => ids.includes(s.id) && s.type !== 'clock');
    if (range && rows.length && range.end > from && range.start < to) {
        const a = x(Math.max(from, range.start)), b = x(Math.min(to, range.end));
        for (const { i } of rows) {
            const y = i * ROW - top;
            if (y >= height || y + ROW <= 0)
                continue;
            out += '<rect class="range-selection" x="' + a + '" y="' + (y + 2) + '" width="' + (b - a) + '" height="' + (ROW - 4) + '"/>';
        }
        const bottom = (rows.at(-1)!.i + 1) * ROW - top - 5;
        const moveX = x((range.start + range.end) / 2), moveY = rows[0]!.i * ROW - top + 5;
        if (controls && (range.end - range.start) * scale >= 24 && moveX >= 10 && moveX <= x(to) - 10 && moveY >= 0 && moveY <= height)
            out += '<rect class="move-handle" x="' + (moveX - 10) + '" y="' + (moveY - 4) + '" width="20" height="8" rx="3"/>';
        if (controls && range.end >= from && range.end <= to && bottom >= 0 && bottom <= height)
            out += '<rect class="fill-handle" x="' + (x(range.end) - 5) + '" y="' + (bottom - 5) + '" width="10" height="10" rx="1"/>';
    }
    if (!controls)
        return out;
    const row = project.signals.findIndex(s => s.id === selected), s = project.signals[row];
    if (!s || s.type === 'clock')
        return out;
    const y = row * ROW - top;
    if (y >= height || y + ROW <= 0)
        return out;
    if (cursor !== null && cursor >= from && cursor <= to)
        out += path('M ' + x(cursor) + ' ' + (y + 3) + ' V ' + (y + ROW - 3), 'edit-cursor');
    if (range || !edgeControls)
        return out;
    let previous = -Infinity;
    for (let i = Math.max(1, indexAt(s.transitions, from)); i < s.transitions.length; i++) {
        const t = s.transitions[i]!.time;
        if (t > to)
            break;
        if (t < from || x(t) - previous < 10)
            continue;
        previous = x(t);
        out += '<rect class="edge-handle" x="' + (x(t) - 3) + '" y="' + (y + 29) + '" width="6" height="6" rx="1"/>';
    }
    return out;
}
