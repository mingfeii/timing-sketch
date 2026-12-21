import type { Project } from '../core/model.js';
// Immutable snapshots share untouched rows; compare only changed objects.
function sameRows<T>(a: readonly T[], b: readonly T[]): boolean {
    return a === b || (a.length === b.length && a.every((item, i) => item === b[i] || JSON.stringify(item) === JSON.stringify(b[i])));
}
function sameProject(a: Project, b: Project): boolean {
    return a === b || (a.title === b.title && a.version === b.version && a.duration === b.duration &&
        sameRows(a.signals, b.signals) && sameRows(a.markers, b.markers));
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
