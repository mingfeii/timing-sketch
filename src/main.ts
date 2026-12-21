import { TICKS, blank, sample, newSignal, uid, updateSignal, expand, valueAt, setRange, setSegment, moveTransition, insertTransition, deleteTransition, type Signal, type Project, type LogicValue } from './core/model.js';
import { shiftSignals, fillBus, isBusSequence, MAX_BUS_CELLS } from './core/signal-edits.js';
import { History } from './editor/history.js';
import { markerLabel, putMarker, removeMarker, type Marker, type MarkerType } from './core/markers.js';
import { renderMarkers, markerTypeLabel } from './renderer/markers.js';
import { renderMarkerProperties } from './components/marker-properties.js';
import { createMarkerGesture, editMarkerGesture, previewMarker, type MarkerGesture } from './interaction/marker-gesture.js';
import { rangeIds, makeRange, captureBlock, blockTargets, pasteBlock, eraseBlock, moveBlock, setBlockLevel, editTime, type WaveRange, type BlockClip } from './editor/range.js';
import { makePorts } from './core/ports.js';
import { ROW, DEFAULT_SCALE, DEFAULT_SNAP, MIN_SCALE, MAX_SCALE, timeAt, snapTick, zoomAround, nearestEdge, edgeTarget } from './interaction/coordinates.js';
import { grid, wave, renderEditOverlay, esc } from './renderer/waveform.js';
import { autosave, restore, save, parseProject } from './persistence/project.js';
import { openExportDialog } from './components/export-dialog.js';
import { layout } from './components/layout.js';
import { renderSignalProperties } from './components/signal-properties.js';
const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
get('app').innerHTML = layout();
const svg = document.getElementById('wave-svg') as unknown as SVGSVGElement, axis = document.getElementById('axis-svg') as unknown as SVGSVGElement;
const scroll = get('scroll'), spacer = get('canvas-spacer'), inner = get('signal-inner'), props = get('properties'), menu = get('menu'), title = get<HTMLInputElement>('title');
const toastEl = get('toast'), modeStatusEl = get('mode-status'), timeStatusEl = get('time-status');
const emptyEl = get('empty'), zoomResetEl = get('zoom-reset'), countStatusEl = get('count-status'), selectionStatusEl = get('selection-status');
const repeatBtn = get<HTMLButtonElement>('repeat'), busFillBtn = get<HTMLButtonElement>('bus-fill');
const undoBtn = get<HTMLButtonElement>('undo'), redoBtn = get<HTMLButtonElement>('redo'), levelSelect = get<HTMLSelectElement>('level');
// Ephemeral editor state. Only History.current is serialized.
type Mode = 'select' | 'edge' | 'draw' | 'pan' | 'mark';
let mode: Mode = 'draw';
let scale = DEFAULT_SCALE;
let selected: string | null = null;
let selectedMarker: string | null = null, markerTool: MarkerType = 'cursor';
let snap = DEFAULT_SNAP;
let pointerTick: number | null = null;
let space = false;
let clipboard: Signal | null = null;
let rangeClip: BlockClip | null = null;
let range: WaveRange | null = null;
let cursor: number | null = null;
let dragId: string | null = null;
let history = new History(restore() ?? sample());
let toastTimer = 0, lastBusLabel = 'DATA', lastBusUnit = 0;
const p = () => history.current, signal = () => p().signals.find(s => s.id === selected);
function toast(message: string) {
    toastEl.textContent = message;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.add('hidden'), 2400);
}
function modeSet(m: Mode) {
    mode = m;
    for (const name of ['select', 'edge', 'draw', 'pan', 'mark'])
        get(name).classList.toggle('active', name === mode);
    svg.setAttribute('class', 'wave-svg ' + m);
    modeStatusEl.textContent = m === 'draw' ? 'Draw · drag to paint' : m === 'select' ? 'Select · drag to select; Alt+drag to move' : m === 'edge' ? 'Edge · drag transitions' : 'Pan · drag canvas';
    if (m !== 'select') {
        range = null;
        cursor = null;
    }
    if (m === 'mark') modeStatusEl.textContent = 'Mark: ' + markerTool + ' — click or drag to place';
    renderCanvas();
    renderStatus();
}
// Stable SVG layers: mouse guide, selection highlight and per-row wave groups avoid full rebuilds.
const SVG_NS = 'http://www.w3.org/2000/svg';
svg.innerHTML = '<g data-layer="grid"></g><rect class="selected-wave" x="0" y="0" width="0" height="' + ROW + '" visibility="hidden"/><path class="row-divider" d=""/><g data-layer="waves"></g><g data-layer="markers"></g><g data-layer="selection"></g><g data-layer="placement"></g><path class="pointer-line" visibility="hidden"/>';
const gridLayer = svg.querySelector<SVGGElement>('[data-layer="grid"]')!;
const selectedWaveRect = svg.querySelector<SVGRectElement>('.selected-wave')!;
const rowDividerPath = svg.querySelector<SVGPathElement>('.row-divider')!;
const waveLayer = svg.querySelector<SVGGElement>('[data-layer="waves"]')!;
const markerLayer = svg.querySelector<SVGGElement>('[data-layer="markers"]')!;
const selectionLayer = svg.querySelector<SVGGElement>('[data-layer="selection"]')!;
const placementLayer = svg.querySelector<SVGGElement>('[data-layer="placement"]')!;
const guide = svg.querySelector<SVGPathElement>('.pointer-line')!;
type WaveRowEntry = { g: SVGGElement; signal: Signal; xKey: string; y: number };
const waveRows = new Map<string, WaveRowEntry>();
let gridKey = '', axisKey = '', dividerKey = '', overlayKey = '', markerKey = '';
let spacerW = 0, spacerH = 0, lastTop = -1, canvasRaf = 0;
let svgRect: DOMRect | null = null;
let drawnMarkers: Project['markers'] | null = null;
let drawnSelectionSignals: Project['signals'] | null = null;
let drawnRange: WaveRange | null = null;
const getSvgRect = () => svgRect ?? (svgRect = svg.getBoundingClientRect());
function setAttr(el: Element, name: string, value: string) {
    if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}
function syncSpacer(w: number, h: number) {
    const nextW = Math.max(w, Math.ceil(p().duration * scale));
    const nextH = Math.max(h, (p().signals.length + p().markers.length) * ROW);
    if (nextW !== spacerW) {
        spacerW = nextW;
        spacer.style.width = nextW + 'px';
    }
    if (nextH !== spacerH) {
        spacerH = nextH;
        spacer.style.height = nextH + 'px';
    }
}
function renderGuide() {
    const x = pointerTick === null ? -1 : pointerTick * scale - scroll.scrollLeft;
    const visible = pointerTick !== null && pointerTick <= p().duration && x >= 0 && x <= scroll.clientWidth;
    setAttr(guide, 'visibility', visible ? 'visible' : 'hidden');
    if (visible) setAttr(guide, 'd', 'M ' + x + ' 0 V ' + scroll.clientHeight);
}
function renderStatus() {
    const proj = p();
    emptyEl.classList.toggle('hidden', proj.signals.length + proj.markers.length !== 0 || mode === 'mark');
    zoomResetEl.textContent = Math.round(scale / DEFAULT_SCALE * 100) + '%';
    countStatusEl.textContent = proj.signals.length + ' signals · ' + Number((proj.duration / TICKS).toFixed(2)) + ' cycles';
    repeatBtn.disabled = mode !== 'select' || !range;
    busFillBtn.disabled = mode !== 'select' || !selectedBusIds().length;
    const marker = selectedMarker ? proj.markers.find(m => m.id === selectedMarker) : undefined;
    selectionStatusEl.textContent = (marker ? markerTypeLabel(marker) : signal()?.name ?? '—') + (range ? ' · ' + rangeIds(range).length + ' row(s) · ' + range.start / TICKS + '–' + range.end / TICKS + ' cycles' : '');
}
function scheduleRenderCanvas() {
    if (!canvasRaf) {
        canvasRaf = requestAnimationFrame(() => {
            canvasRaf = 0;
            renderCanvas();
        });
    }
}
// Viewport rendering: scrolling never mutates the project.
function renderCanvas() {
    const proj = p();
    const w = scroll.clientWidth, h = scroll.clientHeight, scrollLeft = scroll.scrollLeft, top = scroll.scrollTop;
    syncSpacer(w, h);
    const from = scrollLeft / scale, to = Math.min(proj.duration, from + w / scale);
    const view = [w, h, from, to, scale, top].join(':');
    setAttr(svg, 'width', String(w));
    setAttr(svg, 'height', String(h));
    setAttr(svg, 'viewBox', '0 0 ' + w + ' ' + h);
    const nextGridKey = [from, to, scale, h].join(':');
    const nextAxisKey = [w, from, to, scale].join(':');
    if (gridKey !== nextGridKey || axisKey !== nextAxisKey) {
        const g = grid(from, to, scale, h);
        if (gridKey !== nextGridKey) {
            gridLayer.innerHTML = g.paths;
            gridKey = nextGridKey;
        }
        if (axisKey !== nextAxisKey) {
            setAttr(axis, 'width', String(w));
            setAttr(axis, 'viewBox', '0 0 ' + w + ' 37');
            axis.innerHTML = g.labels;
            axisKey = nextAxisKey;
        }
    }
    const signals = proj.signals;
    const first = Math.max(0, Math.floor(top / ROW)), last = Math.min(signals.length, Math.ceil((top + h) / ROW));
    const width = Math.round((to - from) * scale * 100) / 100;
    const nextDividerKey = [first, last, top, width].join(':');
    if (dividerKey !== nextDividerKey) {
        let dividers = '';
        for (let i = first; i < last; i++)
            dividers += 'M 0 ' + (i * ROW - top + ROW) + ' H ' + width + ' ';
        setAttr(rowDividerPath, 'd', dividers);
        dividerKey = nextDividerKey;
    }
    let selectedY = -1;
    const xKey = from + ':' + to + ':' + scale;
    const visibleIds = new Set<string>();
    for (let i = first; i < last; i++) {
        const s = signals[i]!, y = i * ROW - top;
        visibleIds.add(s.id);
        if (s.id === selected) selectedY = y;
        let entry = waveRows.get(s.id);
        if (!entry) {
            const g = document.createElementNS(SVG_NS, 'g');
            g.setAttribute('transform', 'translate(0,' + y + ')');
            g.innerHTML = wave(s, 0, from, to, scale);
            waveLayer.appendChild(g);
            waveRows.set(s.id, { g, signal: s, xKey, y });
        } else {
            if (entry.signal !== s || entry.xKey !== xKey) {
                entry.g.innerHTML = wave(s, 0, from, to, scale);
                entry.signal = s;
                entry.xKey = xKey;
            }
            if (entry.y !== y) {
                entry.g.setAttribute('transform', 'translate(0,' + y + ')');
                entry.y = y;
            }
        }
    }
    for (const [id, entry] of waveRows) {
        if (!visibleIds.has(id)) {
            entry.g.remove();
            waveRows.delete(id);
        }
    }
    if (selectedY >= 0) {
        setAttr(selectedWaveRect, 'y', String(selectedY));
        setAttr(selectedWaveRect, 'width', String(width));
        setAttr(selectedWaveRect, 'visibility', 'visible');
    } else {
        setAttr(selectedWaveRect, 'visibility', 'hidden');
    }
    const nextMarkerKey = view + ':' + selectedMarker + ':' + signals.length;
    if (drawnMarkers !== proj.markers || markerKey !== nextMarkerKey) {
        markerLayer.innerHTML = renderMarkers(proj, from, to, scale, top, h, selectedMarker);
        markerKey = nextMarkerKey;
        drawnMarkers = proj.markers;
    }
    const nextOverlay = view + ':' + mode + ':' + selected + ':' + cursor;
    if (drawnSelectionSignals !== signals || overlayKey !== nextOverlay || drawnRange !== range) {
        selectionLayer.innerHTML = mode === 'select' || mode === 'edge' || (mode === 'draw' && range !== null)
            ? renderEditOverlay(proj, from, to, scale, top, h, selected, range, cursor, mode !== 'draw', mode === 'edge') : '';
        overlayKey = nextOverlay;
        drawnSelectionSignals = signals;
        drawnRange = range;
    }
    renderGuide();
    if (top !== lastTop) {
        lastTop = top;
        inner.style.transform = 'translateY(' + (-top) + 'px)';
    }
    let placement = '';
    if (drag?.kind === 'marker' && drag.gesture.action === 'create' && drag.latest.type === 'arrow') {
        const x1 = (drag.latest.start - from) * scale, x2 = (drag.latest.end - from) * scale;
        placement = '<path class="marker-placement" d="M ' + x1 + ' 0 V ' + h + ' M ' + x2 + ' 0 V ' + h + ' M ' + x1 + ' 12 H ' + x2 + '"/>';
    }
    if (placementLayer.innerHTML !== placement) placementLayer.innerHTML = placement;
}
function syncListSelection() {
    for (const el of inner.children) {
        const node = el as HTMLElement;
        if (node.dataset.id !== undefined)
            node.classList.toggle('selected', node.dataset.id === selected);
        else if (node.dataset.markerRow !== undefined)
            node.classList.toggle('selected', node.dataset.markerRow === selectedMarker);
    }
}
function renderList() {
    inner.innerHTML = p().signals.map(s => '<div class="signal-row ' + (s.id === selected ? 'selected' : '') + '" draggable="true" data-id="' + esc(s.id) + '"><span class="grip">⠿</span><div class="signal-detail"><div class="signal-name">' + esc(s.name) + '</div><div class="signal-type">' + s.type + '</div></div><button data-delete="' + esc(s.id) + '" title="Delete signal">×</button></div>').join('');
    inner.insertAdjacentHTML('beforeend', p().markers.map(m => '<div class="marker-row '+(m.id===selectedMarker?'selected':'')+'" data-marker-row="'+esc(m.id)+'"><div class="signal-detail"><div class="signal-name">'+esc(markerLabel(m))+'</div><div class="signal-type">'+markerTypeLabel(m)+'</div></div><button data-marker-delete="'+esc(m.id)+'" title="Delete marker">×</button></div>').join(''));
}
function renderProps() {
    const marker = p().markers.find(m => m.id === selectedMarker);
    if (marker) {
        renderMarkerProperties(props, marker, {
            update: m => { try { apply(putMarker(p(), m)); } catch (error) { toast(String(error)); renderProps(); } },
            remove: () => deleteMarker(marker.id), refresh: renderProps
        });
        return;
    }
    const current = signal();
    renderSignalProperties(props, current, {
        add: addMenu,
        update: change => {
            if (current)
                apply(updateSignal(p(), current.id, change));
        },
        duplicate: () => {
            if (current)
                duplicate(current);
        },
        remove: () => {
            if (current)
                remove(current.id);
        },
        refresh: renderProps
    });
}
function refresh() {
    if (!p().markers.some(m => m.id === selectedMarker)) selectedMarker = null;
    title.value = p().title;
    if (!signal()) {
        selected = null;
        range = null;
        cursor = null;
    }
    if (range && (range.end > p().duration || rangeIds(range).some(id => !p().signals.some(s => s.id === id))))
        range = null;
    renderList();
    renderProps();
    renderCanvas();
    renderStatus();
    undoBtn.disabled = !history.canUndo;
    redoBtn.disabled = !history.canRedo;
}
function apply(next: Project) {
    history.apply(next);
    autosave(p());
    refresh();
}
function choose(id: string | null) {
    if (selected === id && !selectedMarker)
        return;
    selectedMarker = null;
    selected = id;
    range = null;
    cursor = null;
    syncListSelection();
    renderProps();
    renderCanvas();
    renderStatus();
}
function chooseMarker(id: string) {
    selectedMarker = id; selected = null; range = null; cursor = null;
    syncListSelection(); renderProps(); renderCanvas(); renderStatus();
}
function deleteMarker(id: string) {
    if (selectedMarker === id) selectedMarker = null;
    apply(removeMarker(p(), id));
}
function revealMarker(id: string) {
    const index = p().markers.findIndex(m => m.id === id);
    if (index >= 0) {
        const y = (p().signals.length + index) * ROW;
        if (y < scroll.scrollTop || y + ROW > scroll.scrollTop + scroll.clientHeight)
            scroll.scrollTop = Math.max(0, y + ROW - scroll.clientHeight);
        renderCanvas();
    }
}
function remove(id: string) {
    if (selected === id) {
        selected = null;
        range = null;
        cursor = null;
    }
    apply({ ...p(), signals: p().signals.filter(s => s.id !== id) });
}
function duplicate(s: Signal) {
    const copy = { ...structuredClone(s), id: uid(), name: s.name + '_copy' };
    selectedMarker = null;
    selected = copy.id;
    range = null;
    cursor = null;
    apply({ ...p(), signals: [...p().signals, copy] });
}
function add(type: Signal['type']) {
    const s = newSignal(type, type === 'clock' ? 'clk_' + (p().signals.length + 1) : type === 'bus' ? 'data_' + (p().signals.length + 1) : 'signal_' + (p().signals.length + 1));
    selectedMarker = null;
    selected = s.id;
    range = null;
    cursor = null;
    apply({ ...p(), signals: [...p().signals, s] });
    scroll.scrollTop = scroll.scrollHeight;
}
function showMenu(x: number, y: number, items: [
    string,
    () => void
][]) {
    menu.innerHTML = '';
    for (const [name, fn] of items) {
        const b = document.createElement('button');
        b.textContent = name;
        b.onclick = () => {
            menu.hidden = true;
            fn();
        };
        menu.append(b);
    }
    menu.hidden = false;
    menu.style.left = Math.min(x, window.innerWidth - menu.offsetWidth - 8) + 'px';
    menu.style.top = Math.min(y, window.innerHeight - menu.offsetHeight - 8) + 'px';
}
function addMenu(el: HTMLElement) {
    const r = el.getBoundingClientRect();
    showMenu(r.left, r.bottom + 4, [['Clock', () => add('clock')], ['Digital', () => add('digital')], ['Bus', () => add('bus')], ['Import RTL ports…', importPorts]]);
}
function bindModal(dialog: HTMLDialogElement, onDone: (ok: boolean) => void) {
    let done = false;
    const finishDialog = (ok: boolean) => {
        if (done) return;
        done = true;
        onDone(ok);
    };
    const form = dialog.querySelector('form');
    if (form) {
        form.onsubmit = e => {
            const submitter = (e as SubmitEvent).submitter as HTMLButtonElement | null;
            finishDialog((submitter?.value ?? dialog.returnValue) === 'ok');
        };
    }
    dialog.onclose = () => finishDialog(dialog.returnValue === 'ok');
}
function promptEdit(text: string, initial: string, callback: (v: string) => void, onCancel?: () => void) {
    const dialog = get<HTMLDialogElement>('edit-dialog'), input = get<HTMLInputElement>('edit-value');
    get('bus-fill-options').hidden = true;
    input.oninput = null;
    get('edit-heading').textContent = text;
    input.value = initial;
    dialog.returnValue = '';
    bindModal(dialog, ok => {
        if (ok && input.value.trim())
            callback(input.value.trim());
        else
            onCancel?.();
    });
    dialog.showModal();
    input.select();
}
function selectedBusIds(): string[] {
    if (!range) return [];
    const ids = new Set(rangeIds(range));
    return p().signals.filter(s => s.type === 'bus' && ids.has(s.id)).map(s => s.id);
}
function promptBusFill(r: WaveRange, commit: (v: string, unit: number) => void, discard?: () => void) {
    const unit = get<HTMLSelectElement>('bus-unit'), input = get<HTMLInputElement>('edit-value');
    promptEdit('Fill Bus — ' + r.start / TICKS + ' to ' + r.end / TICKS + ' cycles', lastBusLabel, v => {
        const step = Number(unit.value);
        lastBusLabel = v;
        lastBusUnit = step;
        commit(v, step);
    }, discard);
    get('bus-fill-options').hidden = false;
    unit.value = String(lastBusUnit);
    const preview = () => {
        if (isBusSequence(input.value) && unit.value === '0') unit.value = '16';
        const step = Number(unit.value) || r.end - r.start;
        const count = Math.ceil((r.end - r.start) / step);
        get('bus-fill-preview').textContent = count + ' word(s)' + (count > MAX_BUS_CELLS ? ' — exceeds limit' : '');
    };
    unit.onchange = preview;
    input.oninput = preview;
    preview();
}
function fillSelectedBuses() {
    const r = range, ids = selectedBusIds();
    if (!r || !ids.length) return;
    promptBusFill(r, (v, step) => {
        try { apply(fillBus(p(), ids, r.start, r.end, v, step)); }
        catch (error) { toast(String(error)); }
    });
}
function shiftSelectedRows(delta: number) {
    const ids = range ? rangeIds(range) : selected ? [selected] : [];
    if (!ids.length) return;
    try {
        const next = shiftSignals(p(), ids, delta);
        if (range) {
            const start = Math.max(0, range.start + delta), end = Math.min(next.duration, range.end + delta);
            range = end > start ? {...range, start, end} : null;
        }
        cursor = range?.start ?? null;
        apply(next);
        toast('Shifted ' + (delta / TICKS) + ' cycle(s)');
    } catch (error) { toast(String(error)); }
}
function editBus(s: Signal, tick: number) {
    if (s.type !== 'bus')
        return;
    promptEdit('Bus data label', valueAt(s.transitions, tick), v => apply(updateSignal(p(), s.id, x => x.type === 'bus' ? { ...x, transitions: setSegment(x.transitions, tick, v) } : x)));
}
function zoom(next: number, x = scroll.clientWidth / 2) {
    const old = scale;
    scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, next));
    const newScroll = zoomAround(old, scale, scroll.scrollLeft, x);
    syncSpacer(scroll.clientWidth, scroll.clientHeight);
    scroll.scrollLeft = newScroll;
    renderCanvas();
    renderStatus();
}
function point(e: PointerEvent | MouseEvent) {
    const r = getSvgRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, tick: timeAt(e.clientX - r.left, scroll.scrollLeft, scale), row: Math.floor((e.clientY - r.top + scroll.scrollTop) / ROW) };
}
// Drag transaction: each preview is based on the original project snapshot.
type Drag = {
    kind: 'paint';
    id: string;
    start: number;
    value: LogicValue;
    original: Project;
} | {
    kind: 'edge';
    id: string;
    index: number;
    original: Project;
    offset: number;
} | {
    kind: 'bus';
    id: string;
    start: number;
    original: Project;
} | {
    kind: 'range';
    row: number;
    start: number;
} | {
    kind: 'move';
    original: Project;
    source: WaveRange;
    anchor: number;
    last: number;
} | {
    kind: 'fill';
    original: Project;
    source: WaveRange;
    clip: BlockClip;
    last: number;
} | {
    kind: 'marker';
    original: Project;
    gesture: MarkerGesture;
    latest: Marker;
} | {
    kind: 'pan';
    x: number;
    y: number;
    left: number;
    top: number;
};
let drag: Drag | null = null, lastPointer: {
    clientX: number;
    clientY: number;
} | null = null, raf = 0;
let pointerPending = false, lastPaintTick: number | null = null;
function updateDrag(x: number, y: number) {
    if (!drag)
        return;
    const r = getSvgRect();
    if (drag.kind === 'pan') {
        scroll.scrollLeft = drag.left + drag.x - x;
        scroll.scrollTop = drag.top + drag.y - y;
        return;
    }
    const tick = timeAt(Math.max(0, Math.min(scroll.clientWidth, x - r.left)), scroll.scrollLeft, scale);
    pointerTick = snapTick(tick, snap);
    if (drag.kind === 'paint' || drag.kind === 'bus') {
        if (lastPaintTick === pointerTick) { renderCanvas(); return; }
        lastPaintTick = pointerTick;
    }
    if (drag.kind === 'range') {
        const end = Math.min(p().duration, snapTick(tick, snap)), row = Math.max(0, Math.min(p().signals.length - 1, Math.floor((y - r.top + scroll.scrollTop) / ROW)));
        range = makeRange(p(), drag.row, row, drag.start, end);
        cursor = range?.start ?? end;
    }
    else if (drag.kind === 'move') {
        const d = drag, start = Math.max(0, d.source.start + Math.round((tick - d.anchor) / snap) * snap);
        if (start !== d.last) {
            try {
                const next = moveBlock(d.original, d.source, start);
                d.last = start;
                range = { ...d.source, start, end: start + d.source.end - d.source.start };
                cursor = start;
                history.preview(next);
            }
            catch { /* keep last valid preview */
            }
        }
    }
    else if (drag.kind === 'fill') {
        const d = drag, span = d.clip.duration, count = Math.max(0, Math.min(10000, Math.floor((tick - d.source.end + span / 2) / span)));
        if (count !== d.last) {
            try {
                const next = count ? pasteBlock(d.original, d.source.id, d.source.end, d.clip, count) : d.original;
                d.last = count;
                range = { ...d.source, end: d.source.end + count * span };
                history.preview(next);
            }
            catch { /* keep last valid preview */
            }
        }
    }
    else if (drag.kind === 'marker') {
        const d = drag;
        d.latest = previewMarker(d.gesture, tick, snap);
        const next = putMarker(d.original, d.latest);
        history.preview({...next, duration: Math.max(next.duration, p().duration)});
    }
    else if (drag.kind === 'bus') {
        const d = drag, end = snapTick(tick, snap), a = Math.min(d.start, end), b = end === d.start ? d.start + snap : Math.max(d.start, end);
        range = { id: d.id, start: a, end: b };
        history.preview(expand(p(), b));
    }
    else if (drag.kind === 'paint') {
        const d = drag;
        const end = snapTick(tick, snap), a = Math.min(d.start, end), b = Math.max(d.start, end) + snap;
        const next = updateSignal(d.original, d.id, s => s.type === 'digital' ? { ...s, transitions: setRange(s.transitions, a, b, d.value) } : s);
        history.preview(expand({ ...next, duration: Math.max(next.duration, p().duration) }, b));
    }
    else {
        const d = drag;
        let target = 0;
        const next = updateSignal(d.original, d.id, s => {
            if (s.type === 'clock')
                return s;
            target = edgeTarget(s.transitions, d.index, tick + d.offset, snap);
            return s.type === 'digital' ? { ...s, transitions: moveTransition(s.transitions, d.index, target) } : { ...s, transitions: moveTransition(s.transitions, d.index, target) };
        });
        cursor = target;
        history.preview(expand({ ...next, duration: Math.max(next.duration, p().duration) }, target));
    }
    renderCanvas();
    renderStatus();
}
function autoscroll() {
    if (!drag || !lastPointer) return;
    if (drag.kind === 'pan') {
        if (pointerPending) updateDrag(lastPointer.clientX, lastPointer.clientY);
        pointerPending = false;
        raf = requestAnimationFrame(autoscroll);
        return;
    }
    const r = scroll.getBoundingClientRect(), dx = lastPointer.clientX > r.right - 25 ? 14 : lastPointer.clientX < r.left + 25 ? -14 : 0;
    const dy = drag.kind === 'range' ? (lastPointer.clientY > r.bottom - 25 ? 14 : lastPointer.clientY < r.top + 25 ? -14 : 0) : 0;
    if (dx || dy) {
        const before = scroll.scrollLeft;
        scroll.scrollLeft += dx;
        scroll.scrollTop += dy;
        if (dx > 0 && before === scroll.scrollLeft && drag.kind !== 'range') {
            history.preview(expand(p(), p().duration));
            renderCanvas();
            scroll.scrollLeft += dx;
        }
        pointerPending = true;
    }
    if (pointerPending) updateDrag(lastPointer.clientX, lastPointer.clientY);
    pointerPending = false;
    raf = requestAnimationFrame(autoscroll);
}
function selectionHit(pos: {
    tick: number;
    row: number;
    x: number;
    y: number;
}, alt = false): 'fill' | 'move' | null {
    if (mode !== 'select' || !range)
        return null;
    const idSet = new Set(rangeIds(range));
    const signals = p().signals;
    let minRow = signals.length, maxRow = -1, hitRow = false;
    for (let i = 0; i < signals.length; i++) {
        if (!idSet.has(signals[i]!.id)) continue;
        if (i < minRow) minRow = i;
        if (i > maxRow) maxRow = i;
        if (i === pos.row) hitRow = true;
    }
    if (maxRow < 0)
        return null;
    const bottom = (maxRow + 1) * ROW - scroll.scrollTop - 5;
    if (Math.abs((pos.tick - range.end) * scale) <= 8 && Math.abs(pos.y - bottom) <= 8)
        return 'fill';
    const top = minRow * ROW - scroll.scrollTop + 5;
    if ((range.end - range.start) * scale >= 24 && Math.abs((pos.tick - (range.start + range.end) / 2) * scale) <= 10 && Math.abs(pos.y - top) <= 6)
        return 'move';
    if (alt && hitRow && pos.tick >= range.start && pos.tick < range.end)
        return 'move';
    return null;
}
svg.addEventListener('pointerdown', e => {
    if (e.button === 2 || drag)
        return;
    menu.hidden = true;
    lastPaintTick = null;
    pointerPending = false;
    svgRect = svg.getBoundingClientRect();
    const pos = point(e);
    if (e.button === 1 || space || mode === 'pan') {
        drag = { kind: 'pan', x: e.clientX, y: e.clientY, left: scroll.scrollLeft, top: scroll.scrollTop };
    }
    else if (e.button === 0 && (mode === 'mark' || p().markers[pos.row - p().signals.length])) {
        const marker = mode === 'mark' ? undefined : p().markers[pos.row - p().signals.length];
        const original = p();
        const gesture = marker ? editMarkerGesture(marker, pos.tick, scale) : createMarkerGesture(markerTool, pos.tick, snap);
        history.begin();
        const latest = gesture.source;
        history.preview(putMarker(original, latest));
        drag = {kind: 'marker', original, gesture, latest};
        chooseMarker(latest.id);
    }
    else if (e.button === 0) {
        const s = p().signals[pos.row];
        if (!s)
            return;
        const hit = e.shiftKey ? null : selectionHit(pos, e.altKey);
        if (hit === 'fill' && range) {
            const clip = captureBlock(p(), range);
            if (clip) {
                history.begin();
                drag = { kind: 'fill', original: p(), source: range, clip, last: 0 };
            }
        }
        else if (hit === 'move' && range) {
            history.begin();
            drag = { kind: 'move', original: p(), source: range, anchor: pos.tick, last: range.start };
        }
        else {
            choose(s.id);
            if (mode === 'select') {
                range = null;
                cursor = Math.min(p().duration, snapTick(pos.tick, snap));
                drag = { kind: 'range', row: pos.row, start: cursor };
                renderCanvas();
            }
            else if (mode === 'edge') {
                range = null;
                cursor = Math.min(p().duration, snapTick(pos.tick, snap));
                if (s.type !== 'clock') {
                    const edge = nearestEdge(s.transitions, pos.tick, scale);
                    if (edge !== null) {
                        history.begin();
                        drag = { kind: 'edge', id: s.id, index: edge, original: p(), offset: s.transitions[edge]!.time - pos.tick };
                        cursor = s.transitions[edge]!.time;
                    }
                }
                renderCanvas();
            }
            else if (s.type === 'bus') {
                const start = snapTick(pos.tick, snap);
                history.begin();
                drag = { kind: 'bus', id: s.id, start, original: p() };
                range = { id: s.id, start, end: start + snap };
                history.preview(expand(p(), start + snap));
                renderCanvas();
            }
            else if (s.type === 'digital') {
                const start = snapTick(pos.tick, snap);
                const val = levelSelect.value;
                const value = (val === 'toggle' ? (valueAt(s.transitions, start) === '1' ? '0' : '1') : val) as LogicValue;
                history.begin();
                drag = { kind: 'paint', id: s.id, start, value, original: p() };
                updateDrag(e.clientX, e.clientY);
            }
        }
    }
    if (drag) {
        e.preventDefault();
        if (document.activeElement instanceof HTMLElement)
            document.activeElement.blur();
        svg.setPointerCapture(e.pointerId);
        lastPointer = { clientX: e.clientX, clientY: e.clientY };
        raf = requestAnimationFrame(autoscroll);
    }
});
svg.addEventListener('pointermove', e => {
    const pos = point(e);
    pointerTick = snapTick(pos.tick, snap);
    timeStatusEl.textContent = String(pointerTick / TICKS) + ' cycles';
    const hit = e.shiftKey ? null : selectionHit(pos, e.altKey);
    svg.classList.toggle('fill-hover', hit === 'fill');
    svg.classList.toggle('move-hover', hit === 'move');
    const s = p().signals[pos.row];
    svg.classList.toggle('edge-hover', mode === 'edge' && !!s && s.type !== 'clock' && nearestEdge(s.transitions, pos.tick, scale) !== null);
    if (drag) {
        lastPointer = { clientX: e.clientX, clientY: e.clientY };
        pointerPending = true;
    }
    else
        renderGuide();
});
function finish(cancel = false) {
    if (!drag)
        return;
    cancelAnimationFrame(raf);
    if (!cancel && pointerPending && lastPointer) updateDrag(lastPointer.clientX, lastPointer.clientY);
    pointerPending = false;
    lastPaintTick = null;
    const current = drag, kind = current.kind;
    drag = null;
    lastPointer = null;
    if (kind === 'marker') {
        const discard = () => { history.cancel(); refresh(); };
        const commit = (marker: Marker) => {
            try {
                history.preview(putMarker(current.original, marker));
                history.commit(); autosave(p()); refresh();
                if (current.gesture.action === 'create') {
                    modeSet('select');
                    revealMarker(marker.id);
                }
            } catch (error) { discard(); toast(String(error)); }
        };
        if (cancel) discard();
        else if (current.gesture.action === 'create' && current.latest.type === 'note')
            promptEdit('Note', current.latest.label, label => commit({...current.latest, label: label.slice(0,500)}), discard);
        else commit(current.latest);
        return;
    }
    if (kind === 'bus') {
        const r = range;
        const discard = () => {
            history.cancel();
            range = null;
            refresh();
        };
        if (cancel || !r) {
            discard();
            return;
        }
        renderCanvas();
        promptBusFill(r, (v, step) => {
            try {
                const next = fillBus(current.original, [r.id], r.start, r.end, v, step);
                range = null;
                history.preview(next);
                history.commit();
                autosave(p());
                refresh();
            } catch (error) { discard(); toast(String(error)); }
        }, discard);
        return;
    }
    if (kind === 'range') {
        if (cancel) {
            range = null;
            cursor = null;
        }
        else if (range) {
            selected = range.id;
            syncListSelection();
            renderProps();
        }
        renderCanvas();
        renderStatus();
        return;
    }
    if (kind === 'move' || kind === 'fill') {
        if (cancel) {
            history.cancel();
            range = current.source;
        }
        else {
            if (kind === 'fill') {
                history.preview(current.last ? pasteBlock(current.original, current.source.id, current.source.end, current.clip, current.last) : current.original);
                if (current.last > 0) {
                    const end = current.source.end + current.clip.duration * current.last;
                    range = { ...current.source, start: end - current.clip.duration, end };
                }
            }
            else
                history.preview(moveBlock(current.original, current.source, current.last));
            history.commit();
            autosave(p());
        }
        cursor = range?.start ?? null;
        refresh();
        return;
    }
    if (kind !== 'pan') {
        if (cancel)
            history.cancel();
        else {
            history.commit();
            autosave(p());
        }
        refresh();
    }
}
svg.addEventListener('pointerup', e => {
    if (drag && lastPointer && (e.clientX !== lastPointer.clientX || e.clientY !== lastPointer.clientY)) {
        lastPointer = {clientX: e.clientX, clientY: e.clientY}; pointerPending = true;
    }
    finish();
});
svg.addEventListener('pointercancel', () => finish(true));
svg.addEventListener('lostpointercapture', () => finish());
svg.addEventListener('pointerleave', () => {
    if (!drag) {
        pointerTick = null;
        renderGuide();
    }
});
svg.addEventListener('dblclick', e => {
    const pos = point(e), s = p().signals[pos.row];
    const marker = p().markers[pos.row - p().signals.length];
    if (marker) {
        chooseMarker(marker.id);
        get<HTMLInputElement>('marker-label')?.focus();
        get<HTMLInputElement>('marker-label')?.select();
    }
    else if (s && mode === 'select')
        editBus(s, pos.tick);
});
// Commands shared by toolbar, context menu and keyboard shortcuts.
function copySelection() {
    const s = signal();
    if (!s)
        return;
    if (range) {
        const clip = captureBlock(p(), range);
        if (clip) {
            rangeClip = clip;
            clipboard = null;
            toast('Selected intervals copied');
            return;
        }
    }
    clipboard = structuredClone(s);
    rangeClip = null;
    toast('Signal copied');
}
function pasteSelection() {
    if (rangeClip) {
        const s = signal();
        if (!s || cursor === null) {
            toast('Select a destination waveform');
            return;
        }
        const targets = blockTargets(p(), s.id, rangeClip);
        if (!targets) {
            toast('Destination rows must match the copied signal types');
            return;
        }
        const start = cursor;
        try {
            const next = pasteBlock(p(), s.id, start, rangeClip);
            range = { id: s.id, ids: targets, start, end: start + rangeClip.duration };
            apply(next);
        }
        catch (error) {
            toast(String(error));
        }
    }
    else if (clipboard)
        duplicate(clipboard);
}
function repeatSelection(copies?: number) {
    const r = range;
    if (!r)
        return;
    const source = captureBlock(p(), r);
    if (!source)
        return;
    const repeat = (count: number) => {
        try {
            const next = pasteBlock(p(), r.id, r.end, source, count);
            const end = r.end + source.duration * count;
            range = { ...r, start: end - source.duration, end };
            cursor = range.start;
            apply(next);
            scroll.scrollLeft = Math.max(scroll.scrollLeft, end * scale - scroll.clientWidth + 40);
            renderCanvas();
            toast('Repeated ' + count + ' times');
        }
        catch (error) {
            toast(error instanceof Error ? error.message : 'Unable to repeat interval');
        }
    };
    if (copies !== undefined) {
        repeat(copies);
        return;
    }
    const dialog = get<HTMLDialogElement>('repeat-dialog'), input = get<HTMLInputElement>('repeat-count');
    get('repeat-info').textContent = 'Append copies of the ' + source.duration / TICKS + '-cycle interval across ' + source.rows.length + ' signal(s). Destination data will be replaced.';
    input.value = '4';
    dialog.returnValue = '';
    bindModal(dialog, ok => {
        if (ok)
            repeat(Number(input.value));
    });
    dialog.showModal();
    input.select();
}
function deleteSelection() {
    if (selectedMarker) deleteMarker(selectedMarker);
    else if (range) {
        apply(eraseBlock(p(), range));
        range = null;
        renderCanvas();
        renderStatus();
    }
    else if (selected)
        remove(selected);
}
function nudge(delta: number) {
    if (!range)
        return;
    const old = range, start = Math.max(0, old.start + delta);
    if (start === old.start)
        return;
    try {
        const next = moveBlock(p(), old, start);
        range = { ...old, start, end: start + old.end - old.start };
        cursor = start;
        apply(next);
    }
    catch (error) {
        toast(String(error));
    }
}
function timeDialog(operation: 'insert' | 'delete' = 'insert', at = range?.start ?? cursor ?? pointerTick ?? 0) {
    const dialog = get<HTMLDialogElement>('time-dialog'), start = get<HTMLInputElement>('time-start'), len = get<HTMLInputElement>('time-length'), op = get<HTMLSelectElement>('time-operation');
    start.value = String(Math.min(p().duration, snapTick(at, snap)) / TICKS);
    len.value = String(range ? (range.end - range.start) / TICKS : 1);
    op.value = operation;
    dialog.returnValue = '';
    bindModal(dialog, ok => {
        if (!ok)
            return;
        try {
            const a = Number(start.value) * TICKS, n = Number(len.value) * TICKS;
            const next = editTime(p(), a, n, op.value as 'insert' | 'delete');
            range = null;
            cursor = a;
            apply(next);
        }
        catch (error) {
            toast(error instanceof Error ? error.message : 'Invalid time range');
        }
    });
    dialog.showModal();
    len.select();
}
function importPorts() {
    const dialog = get<HTMLDialogElement>('ports-dialog'), input = get<HTMLTextAreaElement>('ports-text');
    input.value = '';
    dialog.returnValue = '';
    bindModal(dialog, ok => {
        if (!ok)
            return;
        const signals = makePorts(input.value, p().signals);
        if (!signals.length) {
            toast('No new supported ports found');
            return;
        }
        selectedMarker = null;
        selected = signals[0]!.id;
        range = null;
        cursor = null;
        apply({ ...p(), signals: [...p().signals, ...signals] });
        toast('Added ' + signals.length + ' signals');
    });
    dialog.showModal();
    input.focus();
}
axis.addEventListener('pointermove', e => {
    pointerTick = Math.min(p().duration, snapTick(timeAt(e.clientX - axis.getBoundingClientRect().left, scroll.scrollLeft, scale), snap));
    timeStatusEl.textContent = String(pointerTick / TICKS) + ' cycles';
    renderGuide();
});
axis.addEventListener('click', e => {
    cursor = Math.min(p().duration, snapTick(timeAt(e.clientX - axis.getBoundingClientRect().left, scroll.scrollLeft, scale), snap));
    range = null;
    renderCanvas();
    renderStatus();
});
axis.addEventListener('pointerleave', () => {
    pointerTick = null;
    renderGuide();
});
axis.addEventListener('contextmenu', e => {
    e.preventDefault();
    const tick = Math.min(p().duration, snapTick(timeAt(e.clientX - axis.getBoundingClientRect().left, scroll.scrollLeft, scale), snap));
    showMenu(e.clientX, e.clientY, [['Insert time…', () => timeDialog('insert', tick)], ['Delete time…', () => timeDialog('delete', tick)]]);
});
svg.addEventListener('contextmenu', e => {
    e.preventDefault();
    const pos = point(e), s = p().signals[pos.row];
    if (!s)
        return;
    if (!range || !rangeIds(range).includes(s.id) || pos.tick < range.start || pos.tick >= range.end)
        choose(s.id);
    const actions: [
        string,
        () => void
    ][] = [];
    const tick = Math.min(p().duration, snapTick(pos.tick, snap));
    if (range && rangeIds(range).includes(s.id) && pos.tick >= range.start && pos.tick < range.end) {
        if (selectedBusIds().length) actions.push(['Fill Bus… (B)', fillSelectedBuses]);
        actions.push(['Copy interval', copySelection], ['Repeat interval…', () => repeatSelection()], ['Clear interval', deleteSelection]);
    }
    else {
        range = null;
        cursor = tick;
        renderCanvas();
        renderStatus();
    }
    if (rangeClip && blockTargets(p(), s.id, rangeClip))
        actions.push(['Paste interval here', () => {
                modeSet('select');
                choose(s.id);
                cursor = tick;
                pasteSelection();
            }]);
    if (s.type !== 'clock') {
        const edge = nearestEdge(s.transitions, pos.tick, scale);
        if (edge !== null)
            actions.push(['Delete boundary', () => apply(updateSignal(p(), s.id, x => x.type === 'clock' ? x : x.type === 'digital' ? { ...x, transitions: deleteTransition(x.transitions, edge) } : { ...x, transitions: deleteTransition(x.transitions, edge) }))]);
        if (s.type === 'bus')
            actions.push(['Paint one cell…', () => {
                    const start = snapTick(pos.tick, snap);
                    const r = {id:s.id, start, end:start + snap};
                    promptBusFill(r, (value, unit) => {
                        try { apply(fillBus(p(), [s.id], r.start, r.end, value, unit)); }
                        catch (error) { toast(String(error)); }
                    });
                }], ['Edit label', () => editBus(s, pos.tick)], ['Insert boundary…', () => promptEdit('New bus segment', 'DATA', v => apply(expand(updateSignal(p(), s.id, x => x.type === 'bus' ? { ...x, transitions: insertTransition(x.transitions, tick, v) } : x), tick)))]);
        else {
            const value = valueAt(s.transitions, tick) === '1' ? '0' : '1';
            actions.push(['Insert transition (' + value + ')', () => apply(expand(updateSignal(p(), s.id, x => x.type === 'digital' ? { ...x, transitions: insertTransition(x.transitions, tick, value) } : x), tick))]);
            for (const val of ['0', '1', 'X', 'Z'] as LogicValue[])
                actions.push(['Paint ' + val, () => {
                        const start = snapTick(pos.tick, snap);
                        apply(expand(updateSignal(p(), s.id, x => x.type === 'digital' ? { ...x, transitions: setRange(x.transitions, start, start + snap, val) } : x), start + snap));
                    }]);
        }
    }
    actions.push(['Copy signal', () => {
            clipboard = structuredClone(s);
            rangeClip = null;
            toast('Signal copied');
        }], ['Duplicate signal', () => duplicate(s)], ['Delete signal', () => remove(s.id)]);
    showMenu(e.clientX, e.clientY, actions);
});
scroll.addEventListener('scroll', scheduleRenderCanvas, { passive: true });
scroll.addEventListener('wheel', e => {
    if (e.ctrlKey) {
        e.preventDefault();
        zoom(scale * Math.exp(-e.deltaY * .002), e.clientX - scroll.getBoundingClientRect().left);
    }
}, { passive: false });
inner.addEventListener('click', e => {
    const el = e.target as HTMLElement, del = el.closest<HTMLElement>('[data-delete]');
    if (del) {
        remove(del.dataset.delete!);
        return;
    }
    const markerDelete = el.closest<HTMLElement>('[data-marker-delete]');
    if (markerDelete) { deleteMarker(markerDelete.dataset.markerDelete!); return; }
    const markerRow = el.closest<HTMLElement>('[data-marker-row]');
    if (markerRow) { chooseMarker(markerRow.dataset.markerRow!); return; }
    const row = el.closest<HTMLElement>('[data-id]');
    if (row)
        choose(row.dataset.id!);
});
inner.addEventListener('dblclick', e => {
    const row = (e.target as HTMLElement).closest<HTMLElement>('[data-id]');
    if (row) {
        choose(row.dataset.id!);
        get<HTMLInputElement>('name-edit')?.focus();
        get<HTMLInputElement>('name-edit')?.select();
    }
});
inner.addEventListener('dragstart', e => {
    dragId = (e.target as HTMLElement).closest<HTMLElement>('[data-id]')?.dataset.id ?? null;
    if (dragId)
        e.dataTransfer?.setData('text/plain', dragId);
});
inner.addEventListener('dragover', e => e.preventDefault());
inner.addEventListener('drop', e => {
    e.preventDefault();
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-id]')?.dataset.id;
    if (!dragId || !target || dragId === target)
        return;
    const list = [...p().signals], i = list.findIndex(s => s.id === dragId), j = list.findIndex(s => s.id === target);
    if (i < 0 || j < 0)
        return;
    const moved = list.splice(i, 1)[0]!;
    list.splice(j, 0, moved);
    apply({ ...p(), signals: list });
    dragId = null;
});
// Bind static controls after the markup has been installed.
const click = (id: string, fn: () => void) => get(id).onclick = fn;
click('add', () => addMenu(get('add')));
click('mark', () => {
    const r = get('mark').getBoundingClientRect();
    showMenu(r.left,r.bottom+4, ([['Reference line','cursor'],['Text note','note'],['Timing arrow','arrow']] as [string, MarkerType][]).map(([label,type]) => [label, () => {markerTool=type; modeSet('mark');}]));
});
click('repeat', () => repeatSelection());
click('bus-fill', fillSelectedBuses);
click('time-edit', () => timeDialog());
for (const m of ['draw', 'select', 'edge', 'pan'] as Mode[])
    click(m, () => modeSet(m));
get<HTMLSelectElement>('snap').onchange = e => {
    snap = Number((e.target as HTMLSelectElement).value);
    if (pointerTick !== null)
        pointerTick = snapTick(pointerTick, snap);
    renderCanvas();
};
title.onchange = () => apply({ ...p(), title: title.value.trim() || 'Untitled' });
click('undo', () => {
    history.undo();
    autosave(p());
    refresh();
});
click('redo', () => {
    history.redo();
    autosave(p());
    refresh();
});
function replace(next: Project) {
    history = new History(next);
    selectedMarker = null;
    selected = null;
    range = null;
    cursor = null;
    scroll.scrollLeft = 0;
    scroll.scrollTop = 0;
    scale = DEFAULT_SCALE;
    autosave(p());
    refresh();
}
click('new', () => {
    if (confirm('Create a new project? Save the current one first if needed.'))
        replace(blank());
});
click('sample', () => {
    if (confirm('Load the register slice example? This replaces the current project.'))
        replace(sample());
});
click('save', () => {
    save(p());
    toast('Project saved');
});
click('open', () => get<HTMLInputElement>('file').click());
get<HTMLInputElement>('file').onchange = async (e) => {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    if (f)
        try {
            replace(parseProject(await f.text()));
            toast('Project opened');
        }
        catch (error) {
            toast(error instanceof Error ? error.message : 'Unable to open project');
        }
    input.value = '';
};
click('export', () => openExportDialog(p(), range, toast));
click('zoom-in', () => zoom(scale * 1.25));
click('zoom-out', () => zoom(scale / 1.25));
click('zoom-reset', () => zoom(DEFAULT_SCALE));
click('fit', () => {
    zoom(scroll.clientWidth / p().duration, 0);
    scroll.scrollLeft = 0;
    renderCanvas();
});
function properties() {
    get('workspace').classList.toggle('no-properties');
    svgRect = null;
    scheduleRenderCanvas();
}
click('properties-toggle', properties);
click('close-properties', properties);
click('theme', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
        localStorage.setItem('timingsketch.theme', next);
    }
    catch {
    }
});
try {
    document.documentElement.dataset.theme = localStorage.getItem('timingsketch.theme') ?? 'light';
}
catch {
}
document.addEventListener('pointerdown', e => {
    if (!menu.contains(e.target as Node) && !(e.target as HTMLElement).closest('#add,#empty-add'))
        menu.hidden = true;
});
document.addEventListener('keydown', e => {
    if ((e.target as HTMLElement).matches('input,select,textarea') || (get<HTMLDialogElement>('edit-dialog').open || get<HTMLDialogElement>('repeat-dialog').open || get<HTMLDialogElement>('time-dialog').open || get<HTMLDialogElement>('ports-dialog').open || get<HTMLDialogElement>('export-dialog').open))
        return;
    if (drag && e.key !== 'Escape')
        return;
    if (e.code === 'Space') {
        space = true;
        e.preventDefault();
    }
    const mod = e.ctrlKey || e.metaKey, key = e.key.toLowerCase();
    if (mod && key === 'z') {
        e.preventDefault();
        get(e.shiftKey ? 'redo' : 'undo').click();
    }
    else if (mod && key === 'y') {
        e.preventDefault();
        get('redo').click();
    }
    else if (mod && key === 's') {
        e.preventDefault();
        save(p());
    }
    else if (mod && key === 'c' && signal()) {
        e.preventDefault();
        copySelection();
    }
    else if (mod && key === 'v' && (clipboard || rangeClip)) {
        e.preventDefault();
        pasteSelection();
    }
    else if (mod && key === 'd' && range) {
        e.preventDefault();
        repeatSelection(1);
    }
    else if (!mod && key === 'r' && range) {
        e.preventDefault();
        repeatSelection();
    }
    else if (!mod && e.shiftKey && (selected || range) && ['arrowleft', 'arrowright'].includes(key)) {
        e.preventDefault();
        shiftSelectedRows((key === 'arrowleft' ? -1 : 1) * snap);
    }
    else if (!mod && range && ['arrowleft', 'arrowright'].includes(key)) {
        e.preventDefault();
        nudge((key === 'arrowleft' ? -1 : 1) * snap);
    }
    else if (!mod && key === 'b' && selectedBusIds().length) {
        e.preventDefault();
        fillSelectedBuses();
    }
    else if (!mod && range && ['0', '1', 'x', 'z', 'i'].includes(key)) {
        e.preventDefault();
        apply(setBlockLevel(p(), range, key === 'i' ? 'invert' : key.toUpperCase() as LogicValue));
    }
    else if (!mod && key === 'f') {
        e.preventDefault();
        get('fit').click();
    }
    else if (!mod && key === 'tab' && selected && document.activeElement === document.body) {
        e.preventDefault();
        const i = p().signals.findIndex(s => s.id === selected);
        choose(p().signals[(i + (e.shiftKey ? -1 : 1) + p().signals.length) % p().signals.length]?.id ?? null);
    }
    else if (key === 'delete' && (selected || selectedMarker)) {
        e.preventDefault();
        deleteSelection();
    }
    else if (!mod && key === 'm')
        modeSet('mark');
    else if (!mod && key === 'v')
        modeSet('select');
    else if (!mod && key === 'd')
        modeSet('draw');
    else if (!mod && key === 'e')
        modeSet('edge');
    else if (key === 'escape') {
        menu.hidden = true;
        finish(true);
        range = null;
        cursor = null;
        renderCanvas();
        renderStatus();
    }
});
document.addEventListener('keyup', e => {
    if (e.code === 'Space')
        space = false;
});
window.addEventListener('blur', () => {
    space = false;
    finish(true);
});
window.addEventListener('resize', () => {
    svgRect = null;
});
new ResizeObserver(() => {
    svgRect = null;
    scheduleRenderCanvas();
}).observe(scroll);
modeSet('draw');
selected = p().signals.find(s => s.type === 'digital')?.id ?? null;
refresh();
