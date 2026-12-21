import { markerLabel, markerStart, type Marker } from '../core/markers.js';
import { TICKS } from '../core/model.js';
import { esc } from '../renderer/waveform.js';
import { markerTypeLabel } from '../renderer/markers.js';

export interface MarkerActions {
    update(marker: Marker): void;
    remove(): void;
    refresh(): void;
}

/** Inspector delegates validated logical-time changes to the editor command. */
export function renderMarkerProperties(root: HTMLElement, marker: Marker, actions: MarkerActions): void {
    root.innerHTML = `
      <h3>${markerTypeLabel(marker)}</h3>
      <div class="field"><label for="marker-label">Label (blank = automatic)</label><input id="marker-label" type="text" maxlength="500" value="${esc(marker.label)}" placeholder="${esc(markerLabel(marker))}"></div>
      <div class="field"><label for="marker-start">${marker.type === 'arrow' ? 'Start' : 'Time'} (cycles)</label><input id="marker-start" type="number" min="0" step="0.0625" value="${markerStart(marker)/TICKS}"></div>
      ${marker.type === 'arrow' ? '<div class="field"><label for="marker-end">End (cycles)</label><input id="marker-end" type="number" min="0" step="0.0625" value="'+marker.end/TICKS+'"></div>' : ''}
      <p class="hint">Drag the marker lane to move it. Drag the ends of a timing arrow to resize it.</p>
      <button id="marker-delete" class="danger">Delete marker</button>`;
    const get = <T extends HTMLElement>(id: string) => root.querySelector('#' + id) as T;
    const change = () => {
        const label = get<HTMLInputElement>('marker-label').value.trim();
        const rawStart = get<HTMLInputElement>('marker-start').value;
        const start = Number(rawStart)*TICKS;
        if (!rawStart || !Number.isSafeInteger(start) || start < 0) { actions.refresh(); return; }
        if (marker.type === 'arrow') {
            const rawEnd = get<HTMLInputElement>('marker-end').value;
            const end = Number(rawEnd)*TICKS;
            if (!rawEnd || !Number.isSafeInteger(end) || end <= start) { actions.refresh(); return; }
            actions.update({...marker,start,end,label});
        } else actions.update({...marker,time:start,label});
    };
    for (const id of ['marker-label','marker-start', ...(marker.type === 'arrow' ? ['marker-end'] : [])]) get<HTMLInputElement>(id).onchange = change;
    get<HTMLButtonElement>('marker-delete').onclick = actions.remove;
}
