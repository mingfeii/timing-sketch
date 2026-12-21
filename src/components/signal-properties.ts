import { TICKS, type Signal } from '../core/model.js';
import { esc } from '../renderer/waveform.js';
export interface SignalPropertiesActions {
    add(anchor: HTMLElement): void;
    update(change: (signal: Signal) => Signal): void;
    duplicate(): void;
    remove(): void;
    refresh(): void;
}
/** Signal inspector is a view: it emits edits rather than owning project state. */
export function renderSignalProperties(root: HTMLElement, signal: Signal | undefined, actions: SignalPropertiesActions): void {
    const get = <T extends HTMLElement = HTMLElement>(id: string) => root.querySelector('#' + id) as T;
    if (!signal) {
        root.innerHTML = '<h3>No signal selected</h3>' +
            '<p class="hint">Select a signal to edit its properties. Draw paints cells, Select creates intervals, and Edge moves boundaries.</p>' +
            '<button class="outline" id="empty-add">+ Add signal</button>';
        get('empty-add').onclick = () => actions.add(get('empty-add'));
        return;
    }
    const clockFields = signal.type === 'clock' ? `
        <div class="field"><label for="period">Period (cycles)</label><input type="number" id="period" min="0.125" step="0.0625" value="${signal.period / TICKS}"></div>
        <div class="field"><label for="duty">High duty (%)</label><input type="number" id="duty" min="1" max="99" value="${Math.round(signal.high / signal.period * 100)}"></div>
        <div class="field"><label for="phase">Phase (cycles)</label><input type="number" id="phase" min="0" step="0.0625" value="${signal.phase / TICKS}"></div>
        <div class="field"><label for="initial">Start level</label><select id="initial">
            <option value="0" ${signal.initial === '0' ? 'selected' : ''}>Low (0)</option>
            <option value="1" ${signal.initial === '1' ? 'selected' : ''}>High (1)</option>
        </select></div>` : '';
    const hint = signal.type === 'bus'
        ? 'Draw to paint an interval, then enter a label. Select: double-click a label or drag to select. Edge (E) moves boundaries.'
        : signal.type === 'digital'
            ? 'Draw with the chosen logic level. Select (V) creates intervals; Edge (E) moves transitions.'
            : '';
    root.innerHTML = `
        <h3>${esc(signal.name)}</h3>
        <div class="field"><label for="name-edit">Signal name</label><input id="name-edit" type="text" value="${esc(signal.name)}"></div>
        <div class="field"><label>Type</label><span class="badge">${signal.type.toUpperCase()}</span></div>
        ${clockFields}
        ${hint ? '<p class="hint">' + hint + '</p>' : ''}
        <button id="duplicate" class="outline">Duplicate</button>
        <button id="delete-property" class="danger">Delete</button>`;
    get<HTMLInputElement>('name-edit').onchange = e => {
        const name = (e.target as HTMLInputElement).value.trim();
        if (name)
            actions.update(s => ({ ...s, name }));
        else
            actions.refresh();
    };
    if (signal.type === 'clock') {
        const change = () => {
            const period = Math.max(2, Math.round(Number(get<HTMLInputElement>('period').value) * TICKS));
            const high = Math.max(1, Math.min(period - 1, Math.round(period * Number(get<HTMLInputElement>('duty').value) / 100)));
            const phase = Math.max(0, Math.min(period - 1, Math.round(Number(get<HTMLInputElement>('phase').value) * TICKS)));
            const initial = get<HTMLSelectElement>('initial').value as '0' | '1';
            if ([period, high, phase].every(Number.isSafeInteger)) {
                actions.update(s => s.type === 'clock' ? { ...s, period, high, phase, initial } : s);
            }
            else
                actions.refresh();
        };
        for (const id of ['period', 'duty', 'phase', 'initial'])
            get(id).onchange = change;
    }
    get('duplicate').onclick = actions.duplicate;
    get('delete-property').onclick = actions.remove;
}
