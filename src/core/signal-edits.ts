import { expand, indexAt, normalize, pasteRange, TICKS, type Project, type Signal, type Transition } from './model.js';

/** Shift a full row in logical time. Digital/Bus hold the first value when
 * delayed, and clip at zero when advanced. A periodic clock wraps its phase. */
export function shiftSignals(project: Project, ids: readonly string[], delta: number): Project {
    if (!Number.isSafeInteger(delta) || !Number.isSafeInteger(project.duration + Math.max(0, delta)))
        throw new Error('Invalid phase shift');
    if (!delta) return project;
    const targets = new Set(ids);
    let last = 0;
    function shift<V extends string>(list: Transition<V>[]): Transition<V>[] {
        if (delta > 0) {
            const shifted = [{ time: 0, value: list[0]!.value }, ...list.map(t => ({ ...t, time: t.time + delta }))];
            last = Math.max(last, shifted.at(-1)!.time);
            return normalize(shifted);
        }
        const i = indexAt(list, -delta);
        const shifted = [{ ...list[i]!, time: 0 }, ...list.slice(i + 1).map(t => ({ ...t, time: t.time + delta }))];
        last = Math.max(last, shifted.at(-1)!.time);
        return normalize(shifted);
    }
    const signals = project.signals.map((s): Signal => {
        if (!targets.has(s.id)) return s;
        if (s.type === 'clock') return { ...s, periodic: true, phase: ((s.phase + delta) % s.period + s.period) % s.period };
        return s.type === 'digital' ? { ...s, transitions: shift(s.transitions) } : { ...s, transitions: shift(s.transitions) };
    });
    const next = { ...project, signals };
    return last > project.duration ? expand(next, last) : next;
}

export const MAX_BUS_CELLS = 10000;
const sequence = /^([a-zA-Z]*)([0-9]+):\$$/;
export function isBusSequence(value: string): boolean {
    return sequence.test(value.trim());
}

/** Fill a bounded interval with explicit word boundaries. Equal consecutive
 * labels are independent words only when a cell spacing is requested. */
export function fillBus(project: Project, ids: readonly string[], start: number, end: number, value: string, unit: number): Project {
    value = value.trim();
    if (!value || value.length > 500 || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
        start < 0 || end <= start || ![0, TICKS / 2, TICKS].includes(unit))
        throw new Error('Invalid bus fill');
    const match = sequence.exec(value);
    const step = unit || (match ? TICKS : end - start);
    const count = Math.ceil((end - start) / step);
    if (count > MAX_BUS_CELLS || count * ids.length > 200000) throw new Error('Fill is limited to ' + MAX_BUS_CELLS + ' words');
    const startNumber = match ? BigInt(match[2]!) : 0n;
    const transitions = Array.from({length: count}, (_, i): Transition<string> => ({
        time: i * step,
        value: match ? match[1]! + (startNumber + BigInt(i)).toString().padStart(match[2]!.length, '0') : value,
        ...(unit || match ? {boundary: true as const} : {})
    }));
    const targets = new Set(ids);
    const signals = project.signals.map((s): Signal => {
        if (s.type !== 'bus' || !targets.has(s.id)) return s;
        return { ...s, transitions: pasteRange(s.transitions, start, {duration: end - start, transitions}) };
    });
    return expand({ ...project, signals }, end);
}
