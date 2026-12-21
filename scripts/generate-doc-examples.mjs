import { mkdir, writeFile } from 'node:fs/promises';
import { TICKS, sample, normalize } from '../dist/core/model.js';
import { parseProject } from '../dist/persistence/project.js';
import { renderDocument, suggestedDocumentEnd } from '../dist/export/svg.js';

// Refresh README assets with the same renderer used by the app's Export dialog.
// Run npm run build first. Stable IDs keep repeated generation diff-friendly.
const output = new URL('../docs/examples/', import.meta.url);
await mkdir(output, { recursive: true });

function digital(name, points) {
    return {
        id: name, name, type: 'digital',
        transitions: normalize(points.map(([cycle, value]) => ({ time: cycle * TICKS, value })))
    };
}

const readyValid = sample();
readyValid.signals = readyValid.signals.map(signal => ({ ...signal, id: signal.name }));

// SPI mode 0, MSB first. Data changes on falling edges and is sampled on rising edges.
const tx = '10100101'; // 0xA5
const rx = '00111100'; // 0x3C
const bitPoints = bits => [[0, '0'], ...Array.from(bits, (value, i) => [i + 1, value]), [9, '0']];
const clockPoints = [[0, '0']];
for (let i = 0; i < 8; i++) clockPoints.push([i + 1.5, '1'], [i + 2, '0']);
const spi = {
    version: 3,
    title: 'SPI mode 0 - 8-bit transfer',
    duration: 11 * TICKS,
    signals: [
        digital('cs_n', [[0, '1'], [1, '0'], [9.5, '1']]),
        digital('sclk', clockPoints),
        digital('mosi', bitPoints(tx)),
        digital('miso', bitPoints(rx)),
        {
            id: 'tx_byte', name: 'tx_byte', type: 'bus',
            transitions: [{time: 0, value: 'IDLE'}, {time: TICKS, value: '0xA5'}, {time: 9 * TICKS, value: 'IDLE'}]
        }
    ],
    markers: [
        { id: 'sample-edge', type: 'cursor', time: 1.5 * TICKS, label: 'Sample first bit' },
        { id: 'transfer', type: 'arrow', start: TICKS, end: 9 * TICKS, label: '8 SCLK cycles' },
        { id: 'mode', type: 'note', time: TICKS, label: 'CPOL=0, CPHA=0, MSB first' }
    ]
};

for (const [name, raw] of [['ready-valid', readyValid], ['spi-mode0', spi]]) {
    const project = parseProject(JSON.stringify(raw));
    const end = suggestedDocumentEnd(project);
    const { svg } = renderDocument(project, { to: end });
    await writeFile(new URL(name + '.timingsketch.json', output), JSON.stringify(project, null, 2) + '\n');
    await writeFile(new URL(name + '.svg', output), svg + '\n');
    console.log('Generated ' + name + ' project and exported diagram');
}
