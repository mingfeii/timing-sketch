import { blank, normalize, type Project, type Signal, type LogicValue } from '../core/model.js';
import type { Marker } from '../core/markers.js';
const KEY = 'timingsketch.project.v3';
const PREVIOUS_KEY = 'timingsketch.project.v2';
const LEGACY_KEY = 'timingsketch.project.v1';
const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const integer = (v: unknown, min = 0): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= min;
export function parseProject(text: string): Project {
    const p: unknown = JSON.parse(text);
    if (!obj(p) || (p.version !== 1 && p.version !== 2 && p.version !== 3) || typeof p.title !== 'string' || !integer(p.duration, 1) || !Array.isArray(p.signals))
        throw new Error('Invalid or unsupported project');
    const duration = p.duration;
    const ids = new Set<string>();
    const signals: Signal[] = p.signals.map((s: unknown): Signal => {
        if (!obj(s) || typeof s.id !== 'string' || !s.id || ids.has(s.id) || typeof s.name !== 'string' || !s.name)
            throw new Error('Invalid signal');
        ids.add(s.id);
        const base = { id: s.id, name: s.name };
        if (s.type === 'clock') {
            if (!integer(s.period, 2) || !integer(s.high, 1) || s.high >= s.period || !integer(s.phase) || s.phase >= s.period || (s.initial !== '0' && s.initial !== '1'))
                throw new Error('Invalid clock');
            if (s.periodic !== undefined && s.periodic !== true) throw new Error('Invalid clock alignment');
            return { ...base, type: 'clock', period: s.period, high: s.high, phase: s.phase, initial: s.initial, ...(s.periodic === true ? {periodic: true as const} : {}) };
        }
        if ((s.type !== 'digital' && s.type !== 'bus') || !Array.isArray(s.transitions) || !s.transitions.length)
            throw new Error('Invalid waveform');
        const transitions = s.transitions.map((t: unknown) => {
            if (!obj(t) || !integer(t.time) || t.time > duration || typeof t.value !== 'string' || (s.type === 'digital' && !['0', '1', 'X', 'Z'].includes(t.value)))
                throw new Error('Invalid transition');
            if (t.boundary !== undefined && (s.type !== 'bus' || t.boundary !== true)) throw new Error('Invalid word boundary');
            return { time: t.time, value: t.value, ...(t.boundary === true ? {boundary: true as const} : {}) };
        });
        if (s.type === 'digital')
            return { ...base, type: 'digital', transitions: normalize(transitions.map(t => ({ ...t, value: t.value as LogicValue }))) };
        return { ...base, type: 'bus', transitions: normalize(transitions) };
    });
    const rawMarkers = p.version === 1 ? [] : p.markers;
    if (!Array.isArray(rawMarkers)) throw new Error('Invalid marker list');
    const markers: Marker[] = rawMarkers.map((m: unknown): Marker => {
        if (!obj(m) || typeof m.id !== 'string' || !m.id || ids.has(m.id) || typeof m.label !== 'string' || m.label.length > 500)
            throw new Error('Invalid marker');
        ids.add(m.id);
        const base = { id: m.id, label: m.label };
        if (m.type === 'arrow') {
            if (!integer(m.start) || !integer(m.end) || m.start >= m.end || m.end > duration) throw new Error('Invalid timing arrow');
            return { ...base, type: 'arrow', start: m.start, end: m.end };
        }
        if ((m.type !== 'cursor' && m.type !== 'note') || !integer(m.time) || m.time > duration)
            throw new Error('Invalid marker time');
        return { ...base, type: m.type, time: m.time };
    });
    return { ...blank(), title: p.title, duration: p.duration, signals, markers };
}
export function restore(): Project | null {
    try {
        const data = localStorage.getItem(KEY) ?? localStorage.getItem(PREVIOUS_KEY) ?? localStorage.getItem(LEGACY_KEY);
        return data ? parseProject(data) : null;
    }
    catch {
        return null;
    }
}
let lastSaved: Project | null = null;
export function autosave(p: Project) {
    if (p === lastSaved)
        return;
    try {
        localStorage.setItem(KEY, JSON.stringify(p));
        lastSaved = p;
    }
    catch { /* private mode or quota */
    }
}
export function download(content: Blob, name: string) {
    const url = URL.createObjectURL(content);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function save(p: Project) {
    download(new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' }), p.title.replace(/[^\p{L}\p{N} _-]/gu, '_') + '.timingsketch.json');
}
