import { copyRange, pasteRange, repeatRange, clearRange, expand, updateSignal, setRange, indexAt, valueAt, normalize, type LogicValue, type Transition, type WaveClip, type Project, type Signal } from '../core/model.js';
import { transformMarkers } from '../core/markers.js';
export interface WaveRange {
    id: string;
    start: number;
    end: number;
    ids?: string[];
}
export type RangeClip = {
    type: 'digital';
    clip: WaveClip<LogicValue>;
} | {
    type: 'bus';
    clip: WaveClip<string>;
};
export function captureRange(signal: Signal, range: WaveRange): RangeClip | null {
    if (signal.id !== range.id || range.end <= range.start || signal.type === 'clock')
        return null;
    return signal.type === 'digital' ? { type: 'digital', clip: copyRange(signal.transitions, range.start, range.end) } :
        { type: 'bus', clip: copyRange(signal.transitions, range.start, range.end) };
}
export function pasteClip(project: Project, id: string, start: number, source: RangeClip): Project {
    const target = project.signals.find(s => s.id === id);
    if (!target || target.type !== source.type)
        return project;
    return expand(updateSignal(project, id, s => {
        if (s.type === 'digital' && source.type === 'digital')
            return { ...s, transitions: pasteRange(s.transitions, start, source.clip) };
        if (s.type === 'bus' && source.type === 'bus')
            return { ...s, transitions: pasteRange(s.transitions, start, source.clip) };
        return s;
    }), start + source.clip.duration);
}
export function eraseRange(project: Project, range: WaveRange): Project {
    return updateSignal(project, range.id, s => s.type === 'clock' ? s : s.type === 'digital' ?
        { ...s, transitions: clearRange(s.transitions, range.start, range.end) } :
        { ...s, transitions: clearRange(s.transitions, range.start, range.end) });
}
export function repeatClip(project: Project, id: string, start: number, source: RangeClip, copies: number): Project {
    const target = project.signals.find(s => s.id === id);
    if (!target || target.type !== source.type)
        return project;
    const next = updateSignal(project, id, s => {
        if (s.type === 'digital' && source.type === 'digital')
            return { ...s, transitions: repeatRange(s.transitions, start, source.clip, copies) };
        if (s.type === 'bus' && source.type === 'bus')
            return { ...s, transitions: repeatRange(s.transitions, start, source.clip, copies) };
        return s;
    });
    return expand(next, start + source.clip.duration * copies);
}
export const rangeIds = (range: WaveRange): string[] => range.ids ?? [range.id];
export interface BlockClip {
    duration: number;
    rows: {
        offset: number;
        source: RangeClip;
    }[];
}
export function makeRange(project: Project, first: number, last: number, start: number, end: number): WaveRange | null {
    if (start === end)
        return null;
    const ids = project.signals.slice(Math.min(first, last), Math.max(first, last) + 1).filter(s => s.type !== 'clock').map(s => s.id);
    return ids.length ? { id: ids[0]!, ids, start: Math.min(start, end), end: Math.max(start, end) } : null;
}
export function captureBlock(project: Project, range: WaveRange): BlockClip | null {
    const ids = new Set(rangeIds(range)), first = project.signals.findIndex(s => ids.has(s.id) && s.type !== 'clock');
    if (first < 0 || range.end <= range.start)
        return null;
    const rows: BlockClip['rows'] = [];
    for (let i = first; i < project.signals.length; i++) {
        const s = project.signals[i]!;
        if (!ids.has(s.id))
            continue;
        const source = captureRange(s, { ...range, id: s.id });
        if (source)
            rows.push({ offset: i - first, source });
    }
    return rows.length ? { duration: range.end - range.start, rows } : null;
}
export function blockTargets(project: Project, id: string, clip: BlockClip): string[] | null {
    const row = project.signals.findIndex(s => s.id === id);
    if (row < 0)
        return null;
    const targets = clip.rows.map(r => project.signals[row + r.offset]);
    return targets.every((s, i) => s?.type === clip.rows[i]!.source.type) ? targets.map(s => s!.id) : null;
}
export function pasteBlock(project: Project, id: string, start: number, clip: BlockClip, copies = 1): Project {
    const targets = blockTargets(project, id, clip);
    if (!targets)
        throw new Error('Destination rows must match the selected Digital / Bus types');
    if (!Number.isInteger(copies) || copies < 1 || copies > 10000 || clip.rows.reduce((n, r) => n + r.source.clip.transitions.length, 0) * copies > 200000)
        throw new Error('Repeat range is too large or invalid');
    const targetIndex = new Map(targets.map((tid, idx) => [tid, idx]));
    const signals = project.signals.map(s => {
        const i = targetIndex.get(s.id);
        if (i === undefined)
            return s;
        const source = clip.rows[i]!.source;
        if (s.type === 'digital' && source.type === 'digital')
            return { ...s, transitions: repeatRange(s.transitions, start, source.clip, copies) };
        if (s.type === 'bus' && source.type === 'bus')
            return { ...s, transitions: repeatRange(s.transitions, start, source.clip, copies) };
        return s;
    });
    return expand({ ...project, signals }, start + clip.duration * copies);
}
export function eraseBlock(project: Project, range: WaveRange): Project {
    const ids = new Set(rangeIds(range));
    return { ...project, signals: project.signals.map(s => !ids.has(s.id) || s.type === 'clock' ? s : s.type === 'digital' ? { ...s, transitions: clearRange(s.transitions, range.start, range.end) } : { ...s, transitions: clearRange(s.transitions, range.start, range.end) }) };
}
export function moveBlock(project: Project, range: WaveRange, start: number): Project {
    if (start === range.start)
        return project;
    if (!Number.isSafeInteger(start) || start < 0)
        throw new Error('Invalid destination');
    const clip = captureBlock(project, range);
    if (!clip)
        return project;
    return pasteBlock(eraseBlock(project, range), range.id, start, clip);
}
export function setBlockLevel(project: Project, range: WaveRange, value: LogicValue | 'invert'): Project {
    const ids = new Set(rangeIds(range));
    return { ...project, signals: project.signals.map(s => {
            if (!ids.has(s.id) || s.type !== 'digital')
                return s;
            if (value !== 'invert')
                return { ...s, transitions: setRange(s.transitions, range.start, range.end, value) };
            const clip = copyRange(s.transitions, range.start, range.end);
            const flip = (v: LogicValue): LogicValue => v === '1' ? '0' : v === '0' ? '1' : v;
            return { ...s, transitions: pasteRange(s.transitions, range.start, { ...clip, transitions: clip.transitions.map(t => ({ ...t, value: flip(t.value) })) }) };
        }) };
}
function insertTime<V extends string>(list: readonly Transition<V>[], start: number, length: number): Transition<V>[] {
    const hold = valueAt(list, Math.max(0, start - 1));
    const idx = indexAt(list, start);
    const split = list[idx]!.time < start ? idx + 1 : idx;
    const suffix = list.slice(split).map(t => ({ ...t, time: t.time + length }));
    return normalize([...list.slice(0, split), { time: start, value: hold }, ...suffix]);
}
function deleteTime<V extends string>(list: readonly Transition<V>[], start: number, length: number): Transition<V>[] {
    const end = start + length;
    const left = indexAt(list, start), right = indexAt(list, end);
    const split = list[left]!.time < start ? left + 1 : left;
    const restore = list[right]!;
    const join: Transition<V> = { ...(restore.time === end ? restore : {}), time: start, value: restore.value };
    const suffix = list.slice(right + 1).map(t => ({ ...t, time: t.time - length }));
    return normalize([...list.slice(0, split), join, ...suffix]);
}
export function editTime(project: Project, start: number, length: number, operation: 'insert' | 'delete'): Project {
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(length) || start < 0 || length < 1 || start > project.duration || !Number.isSafeInteger(project.duration + length))
        throw new Error('Invalid time range');
    if (operation === 'delete' && (start + length > project.duration || length === project.duration))
        throw new Error('Keep at least one tick of the project');
    const edit = operation === 'insert' ? insertTime : deleteTime;
    return { ...project, duration: project.duration + (operation === 'insert' ? length : -length), markers: transformMarkers(project.markers, start, length, operation), signals: project.signals.map(s => s.type === 'clock' ? s : s.type === 'digital' ? { ...s, transitions: edit(s.transitions, start, length) } : { ...s, transitions: edit(s.transitions, start, length) }) };
}
