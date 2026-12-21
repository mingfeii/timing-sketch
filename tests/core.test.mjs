import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, setRange, setSegment, valueAt, moveTransition, expand, blank, sample, TICKS } from '../dist/core/model.js';
import { History } from '../dist/editor/history.js';
import { zoomAround, cellAt, snapTick } from '../dist/interaction/coordinates.js';
import { parseProject } from '../dist/persistence/project.js';
import { toSVG, renderDocument, suggestedDocumentEnd } from '../dist/export/svg.js';
import { pngDimensions } from '../dist/export/png.js';
import { clockValue, renderViewport } from '../dist/renderer/waveform.js';
import { insertTransition, deleteTransition, copyRange, pasteRange, repeatRange, clearRange } from '../dist/core/model.js';
import { captureRange, pasteClip, eraseRange, repeatClip } from '../dist/editor/range.js';
import { nearestEdge, edgeTarget } from '../dist/interaction/coordinates.js';
import { makeRange, captureBlock, blockTargets, pasteBlock, moveBlock, eraseBlock, setBlockLevel, editTime } from '../dist/editor/range.js';
import { parsePorts, makePorts } from '../dist/core/ports.js';
import { DEFAULT_SNAP } from '../dist/interaction/coordinates.js';
import { renderEditOverlay } from '../dist/renderer/waveform.js';
import {makeMarker, putMarker, removeMarker, moveMarker, resizeMarker} from '../dist/core/markers.js';
import {createMarkerGesture, editMarkerGesture, previewMarker} from '../dist/interaction/marker-gesture.js';
import { shiftSignals, fillBus, isBusSequence } from '../dist/core/signal-edits.js';
const base = [{ time: 0, value: '0' }, { time: 16, value: '1' }, { time: 48, value: '0' }];
test('normalizes sorted unique transitions without redundant states', () => {
    assert.deepEqual(normalize([{ time: 16, value: '0' }, { time: 0, value: '0' }, { time: 16, value: '1' }, { time: 32, value: '1' }]), base.slice(0, 2));
    assert.throws(() => normalize([{ time: 1, value: '0' }]));
    assert.throws(() => normalize([{ time: 0, value: '0' }, { time: 1.5, value: '1' }]));
});
test('range paint preserves outside values', () => {
    const out = setRange(base, 8, 24, 'X');
    assert.deepEqual(out, [{ time: 0, value: '0' }, { time: 8, value: 'X' }, { time: 24, value: '1' }, { time: 48, value: '0' }]);
    assert.equal(valueAt(out, 24), '1');
    assert.deepEqual(base, [{ time: 0, value: '0' }, { time: 16, value: '1' }, { time: 48, value: '0' }]);
});
test('segment merge and edge clamp', () => {
    assert.deepEqual(setSegment(base, 20, '0'), [{ time: 0, value: '0' }]);
    assert.equal(moveTransition(base, 1, 100)[1].time, 47);
    assert.equal(moveTransition(base, 1, -2)[1].time, 1);
    assert.deepEqual(moveTransition(base, 0, 10), base);
});
test('long holding segment stays sparse', () => {
    assert.equal(setRange(base, 10000, 1000000, '1').length, 5);
});
test('history groups drag and supports redo', () => {
    const h = new History(blank());
    const a = h.current;
    h.begin();
    h.preview({ ...a, title: 'first' });
    h.preview({ ...a, title: 'last' });
    h.commit();
    h.undo();
    assert.equal(h.current.title, a.title);
    assert.equal(h.canUndo, false);
    h.redo();
    assert.equal(h.current.title, 'last');
    h.undo();
    h.apply({ ...a, title: 'branch' });
    assert.equal(h.canRedo, false);
});
test('history cancel restores snapshot', () => {
    const h = new History(blank());
    h.begin();
    h.preview({ ...h.current, title: 'temporary' });
    h.cancel();
    assert.equal(h.current.title, 'Untitled');
    assert.equal(h.canUndo, false);
});
test('expansion preserves time coordinates and signal identity', () => {
    const a = sample();
    const b = expand(a, a.duration);
    assert.ok(b.duration > a.duration);
    assert.equal(a.signals, b.signals);
    assert.equal(expand(a, 0), a);
});
test('clock generation, tick snapping and zoom anchor', () => {
    const s = sample().signals[0];
    assert.equal(clockValue(s, 0), '1');
    assert.equal(clockValue(s, 8), '0');
    assert.equal(clockValue(s, 16), '1');
    assert.equal(snapTick(11, 8), 8);
    assert.equal(cellAt(15, 8), 8);
    assert.equal(zoomAround(4, 8, 100, 20), 220);
});
test('valid JSON round trip and malformed rejection', () => {
    const p = sample();
    assert.deepEqual(parseProject(JSON.stringify(p)), p);
    assert.throws(() => parseProject(JSON.stringify({ ...p, version: 4 })));
    assert.throws(() => parseProject(JSON.stringify({ ...p, signals: [p.signals[0], p.signals[0]] })));
});
test('SVG exports entire project, retains labels as text, escapes markup', () => {
    const p = sample();
    p.signals[1].name = '<reset>';
    const svg = toSVG(p);
    assert.ok(svg.includes('&lt;reset&gt;'));
    assert.ok(svg.includes('m_data'));
    assert.ok(svg.includes('<text'));
    assert.ok(!svg.includes('pointer-line'));
    assert.ok(!svg.includes('selected-wave'));
});
test('viewport excludes hidden rows and clips distant transitions', () => {
    const p = sample();
    const html = renderViewport(p, 0, TICKS * 4, 4, 4 * 64, 64, null);
    assert.ok(html.includes('D0'));
    assert.ok(!html.includes('digital'));
    assert.ok(!html.includes('clock'));
});
test('register slice example preserves accepted data order through backpressure', () => {
    const p = sample();
    const get = name => p.signals.find(s => s.name === name).transitions;
    const accepted = (prefix) => {
        const a = [];
        for (let t = 0; t < p.duration; t += 16)
            if (valueAt(get(prefix + '_valid'), t) === '1' && valueAt(get(prefix + '_ready'), t) === '1')
                a.push(valueAt(get(prefix + '_data'), t));
        return a;
    };
    assert.deepEqual(accepted('s'), ['D0', 'D1', 'D2', 'D3', 'D4', 'D5']);
    assert.deepEqual(accepted('m'), accepted('s'));
});
test('register slice matches two-slot RTL cycle by cycle', () => {
    const p = sample(), v = (name, t) => valueAt(p.signals.find(s => s.name === name).transitions, t);
    let main = null, skid = null;
    for (let t = 0; t < p.duration; t += 16) {
        const rst = v('rst_n', t) === '1', ready = rst && skid === null, valid = main !== null;
        assert.equal(v('s_ready', t), ready ? '1' : '0', 'ready at ' + t);
        assert.equal(v('m_valid', t), valid ? '1' : '0', 'valid at ' + t);
        if (valid)
            assert.equal(v('m_data', t), main, 'data at ' + t);
        const input = ready && v('s_valid', t) === '1', output = valid && v('m_ready', t) === '1';
        if (!rst) {
            main = null;
            skid = null;
        }
        else if (skid !== null) {
            if (output) {
                main = skid;
                skid = null;
            }
        }
        else if (valid) {
            if (input && output)
                main = v('s_data', t);
            else if (input)
                skid = v('s_data', t);
            else if (output)
                main = null;
        }
        else if (input)
            main = v('s_data', t);
    }
});
test('insert and delete transitions stay normalized and protect tick zero', () => {
    assert.deepEqual(insertTransition(base, 8, '1'), [{ time: 0, value: '0' }, { time: 8, value: '1' }, { time: 48, value: '0' }]);
    assert.deepEqual(deleteTransition(base, 1), [{ time: 0, value: '0' }]);
    assert.deepEqual(deleteTransition(base, 0), base);
});
test('copy/paste interval preserves both outside values and sparse offsets', () => {
    const clip = copyRange(base, 8, 40);
    assert.deepEqual(clip, { duration: 32, transitions: [{ time: 0, value: '0' }, { time: 8, value: '1' }] });
    assert.deepEqual(pasteRange(base, 48, clip), [...base, { time: 56, value: '1' }, { time: 80, value: '0' }]);
    assert.deepEqual(clearRange(base, 16, 48), [{ time: 0, value: '0' }]);
});
test('range clipboard works across matching signals and expands project', () => {
    const p = sample(), source = p.signals[2], dest = p.signals[3], r = { id: source.id, start: 16, end: 48 };
    const clip = captureRange(source, r);
    assert.equal(pasteClip(p, p.signals[4].id, 0, clip), p);
    const edited = pasteClip(p, dest.id, p.duration, clip);
    assert.ok(edited.duration > p.duration);
    assert.equal(valueAt(edited.signals[3].transitions, p.duration + 16), '1');
    assert.equal(valueAt(eraseRange(p, { id: source.id, start: 32, end: 128 }).signals[2].transitions, 32), '0');
});
test('edge hit testing chooses nearest and snapped drag respects neighbours', () => {
    assert.equal(nearestEdge([{ time: 0 }, { time: 16 }, { time: 18 }], 17.8, 4), 2);
    assert.equal(edgeTarget(base, 1, 100, 16), 32);
    assert.equal(edgeTarget(base, 1, 11, 1), 11);
    assert.equal(edgeTarget([{ time: 0 }, { time: 3 }, { time: 5 }], 1, 16, 16), 3);
});
test('edit overlays show controls only for selected visible row', () => {
    const p = sample(), s = p.signals[2], html = renderEditOverlay(p, 0, 128, 4, 0, 512, s.id, { id: s.id, start: 16, end: 64 }, 16);
    assert.ok(html.includes('fill-handle'));
    assert.ok(html.includes('range-selection'));
    assert.ok(renderEditOverlay(p, 0, 128, 4, 0, 512, s.id, null, null).includes('edge-handle'));
    assert.equal(renderEditOverlay(p, 0, 128, 4, 0, 64, s.id, null, null), '');
});
test('bounded bus painting preserves adjacent labels and can split a long segment', () => {
    const bus = [{ time: 0, value: 'IDLE' }, { time: 64, value: 'D7' }];
    assert.deepEqual(setRange(bus, 16, 48, 'D0'), [{ time: 0, value: 'IDLE' }, { time: 16, value: 'D0' }, { time: 48, value: 'IDLE' }, { time: 64, value: 'D7' }]);
    assert.deepEqual(setRange(bus, 0, 16, 'D0'), [{ time: 0, value: 'D0' }, { time: 16, value: 'IDLE' }, { time: 64, value: 'D7' }]);
});
test('repeat range copies complete pattern including join and restores outside state', () => {
    const clip = { duration: 32, transitions: [{ time: 0, value: '0' }, { time: 8, value: '1' }] };
    const result = repeatRange(base, 64, clip, 3);
    assert.deepEqual(result, [...base, { time: 72, value: '1' }, { time: 96, value: '0' }, { time: 104, value: '1' }, { time: 128, value: '0' }, { time: 136, value: '1' }, { time: 160, value: '0' }]);
    assert.throws(() => repeatRange(base, 64, clip, 0));
    assert.throws(() => repeatRange(base, 64, clip, 10001));
});
test('constant repeat merges redundant boundaries; multi-copy history is one operation', () => {
    const clip = { duration: 16, transitions: [{ time: 0, value: '1' }] };
    assert.deepEqual(repeatRange([{ time: 0, value: '0' }], 16, clip, 1000), [{ time: 0, value: '0' }, { time: 16, value: '1' }, { time: 16016, value: '0' }]);
    const p = sample(), s = p.signals[4], source = captureRange(s, { id: s.id, start: 32, end: 80 });
    const h = new History(p);
    h.apply(repeatClip(p, s.id, p.duration, source, 5));
    assert.ok(h.current.duration > p.duration);
    assert.equal(valueAt(h.current.signals[4].transitions, p.duration + 48), 'D0');
    h.undo();
    assert.equal(h.current, p);
    assert.equal(h.canUndo, false);
});
test('default snap visits both clock edges', () => {
    assert.equal(DEFAULT_SNAP, 8);
    assert.equal(snapTick(7.9, DEFAULT_SNAP), 8);
    assert.equal(snapTick(15.9, DEFAULT_SNAP), 16);
});
test('multi-row capture keeps row offsets and waveform type matching', () => {
    const p = sample(), r = makeRange(p, 2, 4, 32, 80), clip = captureBlock(p, r);
    assert.equal(clip.rows.length, 3);
    assert.deepEqual(clip.rows.map(r => r.offset), [0, 1, 2]);
    assert.equal(blockTargets(p, p.signals[3].id, clip), null);
    const dest = blockTargets(p, p.signals[5].id, clip);
    assert.deepEqual(dest, p.signals.slice(5, 8).map(s => s.id));
    const pasted = pasteBlock(p, p.signals[5].id, 160, clip, 2);
    for (let i = 0; i < 3; i++)
        for (let t = 0; t < 96; t += 8)
            assert.equal(valueAt(pasted.signals[i + 5].transitions, 160 + t), valueAt(p.signals[i + 2].transitions, 32 + t % 48));
    assert.equal(pasted.signals[0], p.signals[0]);
});
test('block move captures first, handles overlap and leaves clocks unchanged', () => {
    const p = sample(), r = makeRange(p, 1, 2, 32, 80), moved = moveBlock(p, r, 48);
    for (const id of r.ids) {
        const prev = p.signals.find(s => s.id === id), next = moved.signals.find(s => s.id === id);
        assert.equal(valueAt(next.transitions, 32), valueAt(prev.transitions, 31));
        for (let t = 0; t < 48; t += 8)
            assert.equal(valueAt(next.transitions, 48 + t), valueAt(prev.transitions, 32 + t));
        assert.equal(valueAt(next.transitions, 96), valueAt(prev.transitions, 96));
    }
    assert.equal(moved.signals[0], p.signals[0]);
    assert.equal(moveBlock(p, r, r.start), p);
});
test('rectangular selection can start on clock, but skips it for editing', () => {
    const p = sample(), r = makeRange(p, 0, 4, 16, 48);
    assert.equal(r.ids.length, 4);
    assert.equal(r.id, p.signals[1].id);
    assert.equal(eraseBlock(p, r).signals[0], p.signals[0]);
    const next = setBlockLevel(p, r, 'invert');
    assert.equal(valueAt(next.signals[2].transitions, 32), '0');
    assert.equal(next.signals[4], p.signals[4]);
});
test('time insertion and deletion shifts all transitions and maintains clock', () => {
    const p = sample(), inserted = editTime(p, 32, 8, 'insert');
    assert.equal(inserted.duration, p.duration + 8);
    assert.equal(inserted.signals[0], p.signals[0]);
    assert.equal(valueAt(inserted.signals[4].transitions, 39), valueAt(p.signals[4].transitions, 31));
    assert.equal(valueAt(inserted.signals[4].transitions, 40), 'D0');
    assert.deepEqual(editTime(inserted, 32, 8, 'delete'), p);
    assert.throws(() => editTime(p, 0, p.duration, 'delete'));
    assert.deepEqual(editTime(editTime(p, 0, 8, 'insert'), 0, 8, 'delete'), p);
});
test('ANSI port import recognizes clock, vectors, shared declarations, duplicates', () => {
    const text = 'module m #(parameter W=32)(input logic clk_i, input logic rst_n, output logic [W-1:0] data, data2, output logic valid); // comment';
    assert.deepEqual(parsePorts(text), [{ name: 'clk_i', type: 'clock' }, { name: 'rst_n', type: 'digital' }, { name: 'data', type: 'bus' }, { name: 'data2', type: 'bus' }, { name: 'valid', type: 'digital' }]);
    assert.deepEqual(parsePorts('clk\nready\ndata [15:0]'), [{ name: 'clk', type: 'clock' }, { name: 'ready', type: 'digital' }, { name: 'data', type: 'bus' }]);
    assert.equal(makePorts('clk\nnew_port', sample().signals).length, 1);
});
test('select overlay hides boundary grips but preserves explicit block handles', () => {
    const p = sample(), s = p.signals[2];
    assert.ok(!renderEditOverlay(p, 0, 128, 4, 0, 512, s.id, null, 32, true, false).includes('edge-handle'));
    const overlay = renderEditOverlay(p, 0, 128, 4, 0, 512, s.id, { id: s.id, start: 32, end: 80 }, 32, true, false);
    assert.ok(overlay.includes('fill-handle'));
    assert.ok(overlay.includes('move-handle'));
    assert.ok(renderEditOverlay(p, 0, 128, 4, 0, 512, s.id, null, 32, true, true).includes('edge-handle'));
});
test('document export is pure, crops time, and offers monochrome and transparent styles', () => {
    const p = sample();
    const original = JSON.stringify(p);
    const full = renderDocument(p);
    const trimmed = renderDocument(p, { to: suggestedDocumentEnd(p), mono: true, transparent: true });
    assert.equal(suggestedDocumentEnd(p), 14 * 16);
    assert.ok(trimmed.width < full.width);
    assert.equal(trimmed.height, full.height);
    assert.ok(trimmed.svg.includes('stroke:#111827'));
    assert.ok(!trimmed.svg.includes('<rect width="100%"'));
    assert.ok(full.svg.includes('<rect width="100%"'));
    assert.equal(JSON.stringify(p), original);
    assert.throws(() => renderDocument(p, { from: 50, to: 49 }));
    assert.throws(() => renderDocument(p, { to: p.duration + 1 }));
    const crop = renderDocument(p, { from: 3 * 16, to: 6 * 16 });
    assert.ok(crop.svg.includes('D1'));
    assert.ok(!crop.svg.includes('pointer-line'));
});
test('clock-only document keeps full duration; PNG dimensions are bounded', () => {
    const p = sample();
    p.signals = [p.signals[0]];
    assert.equal(suggestedDocumentEnd(p), p.duration);
    assert.deepEqual(pngDimensions(640, 480, 2), { width: 1280, height: 960 });
    assert.throws(() => pngDimensions(10000, 10000, 2));
    assert.throws(() => pngDimensions(8000, 9000, 1));
});

test('v1 project migrates to v3 and markers round-trip', () => {
    const {markers, ...old} = sample();
    const migrated = parseProject(JSON.stringify({...old, version: 1}));
    assert.equal(migrated.version, 3);
    assert.deepEqual(migrated.markers, []);
    const cursor = makeMarker('cursor', 24);
    const arrow = {...makeMarker('arrow', 8, 40), label: 'setup < hold'};
    const p = putMarker(putMarker(migrated, cursor), arrow);
    assert.deepEqual(parseProject(JSON.stringify(p)), p);
    for (const bad of [
        {...cursor, id: p.signals[0].id},
        {...cursor, time: -1},
        {...cursor, time: 1.25},
        {...arrow, end: arrow.start},
        {...arrow, end: p.duration + 1}
    ]) {
        assert.throws(() => parseProject(JSON.stringify({...p, markers: [bad]})));
    }
    assert.throws(() => parseProject(JSON.stringify({...p, markers: [cursor, cursor]})));
});

test('marker gestures snap, reverse arrow direction, resize and preserve duration', () => {
    const create = createMarkerGesture('arrow', 33, 8);
    const arrow = previewMarker(create, 9, 8);
    assert.deepEqual([arrow.start, arrow.end], [8, 32]);
    const move = editMarkerGesture(arrow, 20, 4);
    assert.deepEqual([previewMarker(move, 28, 8).start, previewMarker(move, 28, 8).end], [16, 40]);
    assert.deepEqual([moveMarker(arrow, -100).start, moveMarker(arrow, -100).end], [0, 24]);
    const resize = editMarkerGesture(arrow, 32, 4);
    assert.equal(previewMarker(resize, 48, 8).end, 48);
    assert.equal(resizeMarker(arrow, 'end', 0).end, 9);
    assert.equal(previewMarker(createMarkerGesture('cursor', 1, 8), 23, 8).time, 24);
});

test('marker changes form one undo operation and expand canvas when necessary', () => {
    const h = new History(blank());
    const original = h.current;
    const mark = makeMarker('note', original.duration + 32);
    h.begin();
    h.preview(putMarker(original, mark));
    h.preview(putMarker(original, {...mark, time: original.duration + 64, label: 'Data valid'}));
    h.commit();
    assert.equal(h.current.markers.length, 1);
    assert.ok(h.current.duration >= original.duration + 64);
    h.undo();
    assert.deepEqual(h.current, original);
    assert.equal(h.canUndo, false);
    h.redo();
    assert.equal(h.current.markers[0].label, 'Data valid');
    h.apply(removeMarker(h.current, mark.id));
    assert.deepEqual(h.current.markers, []);
    h.undo();
    assert.equal(h.current.markers[0].id, mark.id);
});

test('global time edit shifts points and arrow endpoints and removes collapsed arrows', () => {
    const cursor = makeMarker('cursor', 16);
    const arrow = makeMarker('arrow', 8, 40);
    const inner = makeMarker('arrow', 16, 24);
    const p = {...sample(), markers: [cursor, arrow, inner]};
    const inserted = editTime(p, 16, 16, 'insert');
    assert.equal(inserted.markers[0].time, 32);
    assert.deepEqual([inserted.markers[1].start, inserted.markers[1].end], [8, 56]);
    const deleted = editTime(p, 16, 16, 'delete');
    assert.equal(deleted.markers[0].time, 16);
    assert.deepEqual([deleted.markers[1].start, deleted.markers[1].end], [8, 24]);
    assert.equal(deleted.markers.length, 2);
    assert.deepEqual(editTime(inserted, 16, 16, 'delete').markers, p.markers);
});

test('document export includes marker text, arrow and reference line, omits editor decoration', () => {
    const p = {...blank(), signals: [sample().signals[0]], markers: [
        makeMarker('cursor', 16),
        {...makeMarker('note', 200), label: '<Ready & valid>'},
        makeMarker('arrow', 8, 40)
    ]};
    const image = renderDocument(p, {mono: true, transparent: true});
    assert.equal(image.height, 40 + 4 * 64 + 12);
    assert.match(image.svg, /class="marker-reference"/);
    assert.match(image.svg, /class="marker-arrow"/);
    assert.match(image.svg, /&lt;Ready &amp; valid&gt;/);
    assert.match(image.svg, /2 cycles/);
    assert.doesNotMatch(image.svg, /marker-selected|marker-placement/);
    assert.equal(suggestedDocumentEnd(p), 200 + TICKS);
    const crop = renderDocument(p, {from: 24, to: 48});
    assert.match(crop.svg, /class="marker-arrow"/);
    assert.doesNotMatch(crop.svg, /class="marker-reference"|Ready &amp; valid/);
});

test('portable HTML embeds a shared brand icon and provides an optional Windows icon', async () => {
    const { readFile } = await import('node:fs/promises');
    const source = await readFile(new URL('../src/assets/timingsketch.svg', import.meta.url));
    const html = await readFile(new URL('../dist/TimingSketch.html', import.meta.url), 'utf8');
    const data = 'data:image/svg+xml;base64,' + source.toString('base64');
    assert.ok(html.includes('rel="icon" type="image/svg+xml" href="' + data + '"'));
    assert.ok(html.includes('class="logo" src="' + data + '"'));
    assert.ok(!html.includes('./assets/timingsketch.svg'));
    const ico = await readFile(new URL('../dist/TimingSketch.ico', import.meta.url));
    assert.equal(ico.readUInt16LE(0), 0);
    assert.equal(ico.readUInt16LE(2), 1);
    assert.ok(ico.readUInt16LE(4) >= 3);
});

test('new clocks start on rising edge; divided clocks and legacy phase remain correct', () => {
    const p=sample(), clk=p.signals[0];
    assert.equal(clk.periodic,true);
    assert.equal(clockValue(clk,0),'1');
    assert.equal(clockValue(clk,8),'0');
    const divided={...clk,period:32,high:12,phase:8};
    assert.deepEqual([7,8,20,40].map(t=>clockValue(divided,t)),['0','1','0','1']);
    const falling={...divided,initial:'0'};
    assert.deepEqual([7,8,28].map(t=>clockValue(falling,t)),['1','0','1']);
    const legacy={...clk,initial:'0',phase:5}; delete legacy.periodic;
    const migrated=parseProject(JSON.stringify({...p,version:2,signals:[legacy]}));
    assert.equal(migrated.version,3);
    for(let t=0;t<64;t++) assert.equal(clockValue(migrated.signals[0],t),clockValue(legacy,t));
    assert.match(renderDocument(p).svg,/M 0 85 V 59/);
});

test('shift full digital and bus rows by half cycle, clock phase wraps', () => {
    const p=sample(), d=p.signals[2], b=p.signals[4];
    const shifted=shiftSignals(p,[d.id,b.id],8);
    assert.equal(shifted.signals[0],p.signals[0]);
    assert.equal(shifted.signals[2].transitions[1].time,d.transitions[1].time+8);
    assert.equal(shifted.signals[4].transitions[1].time,b.transitions[1].time+8);
    assert.deepEqual(shiftSignals(shifted,[d.id,b.id],-8).signals,p.signals);
    assert.equal(shiftSignals(p,[d.id],-32).signals[2].transitions[0].value,'1');
    const clk=shiftSignals(p,[p.signals[0].id],-8).signals[0];
    assert.equal(clk.phase,8); assert.equal(clockValue(clk,8),'1');
    const h=new History(p); h.apply(shifted); h.undo(); assert.equal(h.current,p);
});

test('bus fill supports fixed words, numeric suffixes and partial final cells', () => {
    const p=sample(), id=p.signals[4].id;
    const list=fillBus(p,[id],32,60,'D09:$',8).signals[4].transitions;
    assert.deepEqual(list.filter(t=>t.time>=32&&t.time<60).map(t=>[t.time,t.value]),[[32,'D09'],[40,'D10'],[48,'D11'],[56,'D12']]);
    assert.equal(valueAt(list,60),valueAt(p.signals[4].transitions,60));
    const nums=fillBus(p,[id],32,80,'1:$',16);
    assert.deepEqual(nums.signals[4].transitions.filter(t=>t.time>=32&&t.time<80).map(t=>t.value),['1','2','3']);
    const same=fillBus(p,[id],32,64,'IDLE',8);
    assert.equal(same.signals[4].transitions.filter(t=>t.time>=32&&t.time<64).length,4);
    assert.equal(isBusSequence('0xFF'),false);
    assert.equal(isBusSequence('d1:$'),true);
    assert.equal(fillBus(p,[id],32,64,'FIXED',0).signals[4].transitions.filter(t=>t.time>=32&&t.time<64).length,1);
    assert.throws(()=>fillBus(p,[id],0,10001*8,'1:$',8));
});

test('explicit bus words survive JSON, copy, repeat, phase shift, time edit and SVG', () => {
    const p=sample(), id=p.signals[4].id;
    const filled=fillBus(p,[id],32,64,'D0',8);
    const parsed=parseProject(JSON.stringify(filled));
    assert.deepEqual(parsed,filled);
    const clip=copyRange(parsed.signals[4].transitions,32,64);
    assert.equal(clip.transitions.length,4);
    const repeated=repeatRange(parsed.signals[4].transitions,64,clip,2);
    assert.equal(repeated.filter(t=>t.time>=64&&t.time<128).length,8);
    const shifted=shiftSignals(parsed,[id],8);
    assert.equal(shifted.signals[4].transitions.filter(t=>t.time>=40&&t.time<72).length,4);
    const inserted=editTime(parsed,40,8,'insert');
    assert.equal(inserted.signals[4].transitions.find(t=>t.time===48).boundary,true);
    assert.deepEqual(editTime(inserted,40,8,'delete').signals[4].transitions,filled.signals[4].transitions);
    assert.ok((renderDocument(parsed).svg.match(/>D0<\/text>/g)||[]).length>=4);
});

test('optimized range paint matches normalization for sparse and explicit word boundaries', () => {
    const source = normalize([{time:0,value:'A'},{time:8,value:'A',boundary:true},{time:16,value:'B'},{time:24,value:'B',boundary:true},{time:40,value:'C'}]);
    for (let start=0;start<48;start++) for (let end=start+1;end<50;end++) {
        const restore=source.find(t=>t.time===end);
        const expected=normalize([...source.filter(t=>t.time<start), {time:start,value:'B'}, {...restore,time:end,value:valueAt(source,end)}, ...source.filter(t=>t.time>end)]);
        assert.deepEqual(setRange(source,start,end,'B'),expected);
    }
});

test('bus renderer merges segments into one path and collapses dense runs', () => {
    const p = sample();
    const html = renderViewport(p, 0, p.duration, 4, 4 * 64, 64, null, false);
    assert.equal((html.match(/class="bus-shape"/g) || []).length, 1);
    const denseBus = { ...p.signals[4], transitions: Array.from({ length: 64 }, (_, i) => ({ time: i * 2, value: 'D' + i })) };
    const dense = { ...p, signals: p.signals.map((s, i) => i === 4 ? denseBus : s) };
    const zoomedOut = renderViewport(dense, 0, 128, 0.5, 4 * 64, 64, null, false);
    assert.equal((zoomedOut.match(/class="bus-shape"/g) || []).length, 1);
    assert.equal((zoomedOut.match(/ Z /g) || []).length, 1);
});

test('history structural diff skips no-op commits and records real edits', () => {
    const p = sample();
    const h = new History(p);
    h.apply({ ...p, signals: p.signals.map(s => s.type === 'clock' ? { ...s } : { ...s, transitions: s.transitions.map(t => ({ ...t })) }) });
    assert.equal(h.canUndo, false);
    h.apply({ ...p, signals: p.signals.map((s, i) => i === 2 && s.type === 'digital' ? { ...s, transitions: setRange(s.transitions, 0, 16, '1') } : s) });
    assert.equal(h.canUndo, true);
});
