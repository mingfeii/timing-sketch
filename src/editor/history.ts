import type { Project } from '../core/model.js';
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
        if (old && JSON.stringify(old) !== JSON.stringify(this.current)) {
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
