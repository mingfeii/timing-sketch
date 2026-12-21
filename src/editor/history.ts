import type { Project, Signal, Transition } from '../core/model.js';
import type { Marker } from '../core/markers.js';
function sameTransitions<V extends string>(a: readonly Transition<V>[], b: readonly Transition<V>[]): boolean {
    if (a === b) return true;
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
        const x = a[i]!, y = b[i]!;
        if (x !== y && (x.time !== y.time || x.value !== y.value || x.boundary !== y.boundary))
            return false;
    }
    return true;
}
function sameSignal(a: Signal, b: Signal): boolean {
    if (a === b) return true;
    if (a.id !== b.id || a.name !== b.name || a.type !== b.type) return false;
    if (a.type === 'clock' && b.type === 'clock')
        return a.period === b.period && a.high === b.high && a.phase === b.phase && a.initial === b.initial && a.periodic === b.periodic;
    if (a.type === 'digital' && b.type === 'digital')
        return sameTransitions(a.transitions, b.transitions);
    if (a.type === 'bus' && b.type === 'bus')
        return sameTransitions(a.transitions, b.transitions);
    return false;
}
function sameMarker(a: Marker, b: Marker): boolean {
    if (a === b) return true;
    if (a.id !== b.id || a.label !== b.label || a.type !== b.type) return false;
    return a.type === 'arrow' && b.type === 'arrow' ? a.start === b.start && a.end === b.end : a.type !== 'arrow' && b.type !== 'arrow' && a.time === b.time;
}
// Immutable snapshots share untouched rows; compare only changed objects.
function sameRows<T>(a: readonly T[], b: readonly T[], eq: (x: T, y: T) => boolean): boolean {
    if (a === b) return true;
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++)
        if (!eq(a[i]!, b[i]!)) return false;
    return true;
}
function sameProject(a: Project, b: Project): boolean {
    return a === b || (a.title === b.title && a.version === b.version && a.duration === b.duration &&
        sameRows(a.signals, b.signals, sameSignal) && sameRows(a.markers, b.markers, sameMarker));
}
export class History {
    private past: Project[] = [];
    private future: Project[] = [];
    private start: Project | null = null;
    current: Project;
    constructor(initial: Project) {
        this.current = initial;
    }
    get canUndo() {
        return this.past.length > 0;
    }
    get canRedo() {
        return this.future.length > 0;
    }
    begin() {
        if (!this.start)
            this.start = this.current;
    }
    preview(next: Project) {
        this.current = next;
    }
    commit() {
        const old = this.start;
        this.start = null;
        if (old && !sameProject(old, this.current)) {
            this.past.push(old);
            if (this.past.length > 100)
                this.past.shift();
            this.future = [];
        }
    }
    cancel() {
        if (this.start)
            this.current = this.start;
        this.start = null;
    }
    apply(next: Project) {
        this.begin();
        this.preview(next);
        this.commit();
    }
    undo() {
        const p = this.past.pop();
        if (p) {
            this.future.push(this.current);
            this.current = p;
        }
    }
    redo() {
        const p = this.future.pop();
        if (p) {
            this.past.push(this.current);
            this.current = p;
        }
    }
}
