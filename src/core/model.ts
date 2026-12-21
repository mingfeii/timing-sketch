import type { Marker } from './markers.js';
export const TICKS = 16;
export type LogicValue = '0' | '1' | 'X' | 'Z';
export interface Transition<V extends string> {
    time: number;
    value: V;
    /** Explicit word boundary; only Bus uses it, even when labels match. */
    boundary?: true;
}
interface Base {
    id: string;
    name: string;
}
export interface DigitalSignal extends Base {
    type: 'digital';
    transitions: Transition<LogicValue>[];
}
export interface BusSignal extends Base {
    type: 'bus';
    transitions: Transition<string>[];
}
export interface ClockSignal extends Base {
    type: 'clock';
    period: number;
    high: number;
    phase: number;
    initial: '0' | '1';
    /** Periodic phase alignment; missing means the legacy pre-phase hold. */
    periodic?: true;
}
export type Signal = DigitalSignal | BusSignal | ClockSignal;
export interface Project {
    version: 3;
    title: string;
    duration: number;
    signals: Signal[];
    markers: Marker[];
}
export const uid = () => crypto.randomUUID();
export function newSignal(type: Signal['type'], name: string): Signal {
    const base = { id: uid(), name };
    if (type === 'clock')
        return { ...base, type, period: TICKS, high: TICKS / 2, phase: 0, initial: '1', periodic: true };
    if (type === 'bus')
        return { ...base, type, transitions: [{ time: 0, value: 'IDLE' }] };
    return { ...base, type, transitions: [{ time: 0, value: '0' }] };
}
export function blank(): Project {
    return { version: 3, title: 'Untitled', duration: 16 * TICKS, signals: [], markers: [] };
}
export function normalize<V extends string>(input: readonly Transition<V>[]): Transition<V>[] {
    let ordered = true;
    for (let i = 0; i < input.length; i++) {
        const t = input[i]!;
        if (!Number.isSafeInteger(t.time) || t.time < 0) throw new Error('Invalid tick');
        if (i > 0 && input[i - 1]!.time > t.time) ordered = false;
    }
    const sorted = ordered ? input : [...input].sort((a, b) => a.time - b.time);
    const out: Transition<V>[] = [];
    for (let i = 0; i < sorted.length; i++) {
        const tr = sorted[i]!;
        if (sorted[i + 1]?.time === tr.time) continue;
        if (out.at(-1)?.value !== tr.value || tr.boundary) out.push(tr);
    }
    if (out[0]?.time !== 0)
        throw new Error('Signal must begin at tick zero');
    return out;
}
export function indexAt<V extends string>(list: readonly Transition<V>[], time: number): number {
    let l = 0, r = list.length;
    while (l < r) {
        const mid = (l + r) >>> 1;
        if (list[mid]!.time <= time)
            l = mid + 1;
        else
            r = mid;
    }
    return Math.max(0, l - 1);
}
export function valueAt<V extends string>(list: readonly Transition<V>[], time: number): V {
    return list[indexAt(list, time)]!.value;
}
export function setRange<V extends string>(list: readonly Transition<V>[], start: number, end: number, value: V): Transition<V>[] {
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end <= start)
        throw new Error('Invalid range');
    const left = indexAt(list, start), right = indexAt(list, end);
    const out = list.slice(0, list[left]!.time === start ? left : left + 1);
    const append = (t: Transition<V>) => {
        if (!out.length || out.at(-1)!.value !== t.value || t.boundary) out.push(t);
    };
    append({ time: start, value });
    const restore = list[right]!;
    append({ ...(restore.time === end ? restore : {}), time: end, value: restore.value });
    // The untouched suffix was normalized before the edit; only its first
    // transition can meet an equal value at the new seam.
    if (list[right + 1]) append(list[right + 1]!);
    return out.concat(list.slice(right + 2));
}
export function setSegment<V extends string>(list: readonly Transition<V>[], time: number, value: V): Transition<V>[] {
    const idx = indexAt(list, time);
    return normalize(list.map((t, i) => i === idx ? { ...t, value } : t));
}
export function moveTransition<V extends string>(list: readonly Transition<V>[], index: number, target: number): Transition<V>[] {
    if (index <= 0 || index >= list.length)
        return [...list];
    const lower = list[index - 1]!.time + 1, upper = (list[index + 1]?.time ?? Number.MAX_SAFE_INTEGER) - 1;
    return normalize(list.map((t, i) => i === index ? { ...t, time: Math.max(lower, Math.min(upper, Math.round(target))) } : t));
}
export function insertTransition<V extends string>(list: readonly Transition<V>[], time: number, value: V): Transition<V>[] {
    return normalize([...list, { time, value }]);
}
export function deleteTransition<V extends string>(list: readonly Transition<V>[], index: number): Transition<V>[] {
    return index > 0 && index < list.length ? normalize(list.filter((_, i) => i !== index)) : [...list];
}
export interface WaveClip<V extends string> {
    duration: number;
    transitions: Transition<V>[];
}
export function copyRange<V extends string>(list: readonly Transition<V>[], start: number, end: number): WaveClip<V> {
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end <= start)
        throw new Error('Invalid range');
    const first = indexAt(list, start);
    const transitions: Transition<V>[] = [{ ...list[first]!, time: 0, value: list[first]!.value }];
    for (let i = first + 1; i < list.length; i++) {
        const t = list[i]!;
        if (t.time >= end)
            break;
        transitions.push({ ...t, time: t.time - start });
    }
    return { duration: end - start, transitions };
}
export function pasteRange<V extends string>(list: readonly Transition<V>[], start: number, clip: WaveClip<V>): Transition<V>[] {
    const end = start + clip.duration;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end <= start)
        throw new Error('Invalid range');
    const left = indexAt(list, start), right = indexAt(list, end);
    const prefix = list.slice(0, list[left]!.time < start ? left + 1 : left);
    const restore = list[right]!;
    const hasBoundary = clip.transitions.some(t => t.boundary);
    const join: Transition<V> = { ...(hasBoundary ? { boundary: true as const } : {}), ...(restore.time === end ? restore : {}), time: end, value: restore.value };
    return normalize([...prefix, ...clip.transitions.map(t => ({ ...t, time: start + t.time })), join, ...list.slice(right + 1)]);
}
export function repeatRange<V extends string>(list: readonly Transition<V>[], start: number, clip: WaveClip<V>, copies: number): Transition<V>[] {
    const end = start + clip.duration * copies;
    if (!Number.isSafeInteger(start) || start < 0 || !Number.isSafeInteger(end) || !Number.isInteger(copies) || copies < 1 || copies > 10000 || clip.transitions.length * copies > 200000 || end <= start)
        throw new Error('Repeat range is too large or invalid');
    const left = indexAt(list, start), right = indexAt(list, end);
    const prefix = list.slice(0, list[left]!.time < start ? left + 1 : left);
    const restore = list[right]!;
    const hasBoundary = clip.transitions.some(t => t.boundary);
    const join: Transition<V> = { ...(hasBoundary ? { boundary: true as const } : {}), ...(restore.time === end ? restore : {}), time: end, value: restore.value };
    const repeated: Transition<V>[] = [];
    for (let i = 0; i < copies; i++)
        for (const t of clip.transitions)
            repeated.push({ ...t, time: start + i * clip.duration + t.time });
    return normalize([...prefix, ...repeated, join, ...list.slice(right + 1)]);
}
export function clearRange<V extends string>(list: readonly Transition<V>[], start: number, end: number): Transition<V>[] {
    return setRange(list, start, end, valueAt(list, start === 0 ? end : start - 1));
}
export function updateSignal(project: Project, id: string, fn: (s: Signal) => Signal): Project {
    return { ...project, signals: project.signals.map(s => s.id === id ? fn(s) : s) };
}
export function expand(project: Project, tick: number): Project {
    if (tick < project.duration - 2 * TICKS)
        return project;
    return { ...project, duration: Math.max(project.duration + 8 * TICKS, Math.ceil((tick + 4 * TICKS) / (8 * TICKS)) * 8 * TICKS) };
}
export function sample(): Project {
    const p = blank();
    p.title = 'Ready / Valid · Register slice';
    const d = (name: string, points: [
        number,
        LogicValue
    ][]): DigitalSignal => ({ id: uid(), name, type: 'digital', transitions: points.map(([t, value]) => ({ time: t * TICKS, value })) });
    const b = (name: string, points: [
        number,
        string
    ][]): BusSignal => ({ id: uid(), name, type: 'bus', transitions: points.map(([t, value]) => ({ time: t * TICKS, value })) });
    p.signals = [newSignal('clock', 'clk'), d('rst_n', [[0, '0'], [1, '1']]), d('s_valid', [[0, '0'], [2, '1'], [9, '0'], [10, '1'], [12, '0']]), d('s_ready', [[0, '0'], [1, '1'], [5, '0'], [8, '1']]), b('s_data', [[0, '—'], [2, 'D0'], [3, 'D1'], [4, 'D2'], [5, 'D3'], [9, '—'], [10, 'D4'], [11, 'D5'], [12, '—']]), d('m_valid', [[0, '0'], [3, '1'], [10, '0'], [11, '1'], [13, '0']]), d('m_ready', [[0, '0'], [1, '1'], [4, '0'], [7, '1']]), b('m_data', [[0, '—'], [3, 'D0'], [4, 'D1'], [8, 'D2'], [9, 'D3'], [10, '—'], [11, 'D4'], [12, 'D5'], [13, '—']])];
    return p;
}
