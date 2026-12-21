import { TICKS, type Project } from '../core/model.js';
import { renderDocument, suggestedDocumentEnd, type DocumentImage } from '../export/svg.js';
import { pngDimensions, toPNG } from '../export/png.js';
import { download } from '../persistence/project.js';
export const exportDialogMarkup = `
<dialog id="export-dialog" class="document-dialog">
    <div class="document-heading">
        <h3>Document preview & export</h3>
        <button id="export-close" class="outline" aria-label="Close preview">Close</button>
    </div>
    <div class="document-settings">
        <label>Range
            <select id="export-range">
                <option value="full">Full drawing</option>
                <option value="trim">Trim trailing space</option>
                <option value="selection">Selected time range</option>
                <option value="custom">Custom range</option>
            </select>
        </label>
        <label>Start (cycles)<input id="export-start" type="number" min="0" step="0.0625"></label>
        <label>End (cycles)<input id="export-end" type="number" min="0.0625" step="0.0625"></label>
        <label>Style<select id="export-style"><option value="color">Color</option><option value="mono">Black &amp; white</option></select></label>
        <label>Background<select id="export-background"><option value="white">White</option><option value="transparent">Transparent</option></select></label>
        <label>PNG scale<select id="export-scale"><option value="1">1x</option><option value="2" selected>2x</option><option value="3">3x</option><option value="4">4x</option></select></label>
    </div>
    <div class="document-preview"><img id="export-preview" alt="Timing diagram document preview"></div>
    <p id="export-status" class="hint" role="status"></p>
    <div class="dialog-actions">
        <button id="export-svg" class="outline">Download SVG</button>
        <button id="export-png" class="primary">Download PNG</button>
    </div>
</dialog>`;
/** The preview owns only temporary options and object URLs. It receives a project
 * snapshot and never edits editor state or history. */
export function openExportDialog(project: Project, selection: {
    start: number;
    end: number;
} | null, notify: (message: string) => void): void {
    const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
    const dialog = get<HTMLDialogElement>('export-dialog');
    const range = get<HTMLSelectElement>('export-range');
    const start = get<HTMLInputElement>('export-start');
    const end = get<HTMLInputElement>('export-end');
    const style = get<HTMLSelectElement>('export-style');
    const background = get<HTMLSelectElement>('export-background');
    const scale = get<HTMLSelectElement>('export-scale');
    const preview = get<HTMLImageElement>('export-preview');
    const status = get<HTMLParagraphElement>('export-status');
    const svgButton = get<HTMLButtonElement>('export-svg');
    const pngButton = get<HTMLButtonElement>('export-png');
    let image: DocumentImage | null = null;
    let url = '';
    let busy = false;
    let closed = false;
    const revokePreview = () => {
        preview.removeAttribute('src');
        if (url)
            URL.revokeObjectURL(url);
        url = '';
    };
    function refresh(): void {
        revokePreview();
        image = null;
        svgButton.disabled = pngButton.disabled = true;
        try {
            const from = Number(start.value) * TICKS;
            const to = Number(end.value) * TICKS;
            if (!start.value || !end.value)
                throw new Error('Enter both time coordinates');
            image = renderDocument(project, {
                from, to,
                mono: style.value === 'mono',
                transparent: background.value === 'transparent'
            });
            url = URL.createObjectURL(new Blob([image.svg], { type: 'image/svg+xml;charset=utf-8' }));
            preview.src = url;
            status.textContent = 'SVG: ' + image.width + ' × ' + image.height;
            svgButton.disabled = busy;
            try {
                const size = pngDimensions(image.width, image.height, Number(scale.value));
                status.textContent += ' · PNG: ' + size.width + ' × ' + size.height + ' px';
                pngButton.disabled = busy;
            }
            catch (error) {
                status.textContent += ' · ' + (error instanceof Error ? error.message : 'PNG too large');
            }
        }
        catch (error) {
            status.textContent = error instanceof Error ? error.message : 'Unable to render preview';
        }
    }
    function chooseRange(): void {
        const mode = range.value;
        if (mode === 'full') {
            start.value = '0';
            end.value = String(project.duration / TICKS);
        }
        if (mode === 'trim') {
            start.value = '0';
            end.value = String(suggestedDocumentEnd(project) / TICKS);
        }
        if (mode === 'selection' && selection) {
            start.value = String(selection.start / TICKS);
            end.value = String(selection.end / TICKS);
        }
        start.disabled = end.disabled = mode !== 'custom';
        refresh();
    }
    start.max = end.max = String(project.duration / TICKS);
    range.options[2]!.disabled = !selection;
    range.value = 'full';
    range.onchange = chooseRange;
    for (const control of [start, end, style, background, scale])
        control.onchange = refresh;
    get<HTMLButtonElement>('export-close').onclick = () => dialog.close();
    dialog.onclose = () => { closed = true; revokePreview(); };
    svgButton.onclick = () => {
        if (!image)
            return;
        download(new Blob([image.svg], { type: 'image/svg+xml;charset=utf-8' }), 'timingsketch.svg');
        notify('SVG exported');
    };
    pngButton.onclick = async () => {
        if (!image || busy)
            return;
        busy = true;
        svgButton.disabled = pngButton.disabled = true;
        try {
            const blob = await toPNG(image, Number(scale.value));
            if (!closed) { download(blob, 'timingsketch.png'); notify('PNG exported'); }
        }
        catch (error) {
            notify(error instanceof Error ? error.message : 'PNG export failed');
        }
        finally {
            busy = false;
            if (!closed && dialog.open)
                refresh();
        }
    };
    chooseRange();
    dialog.showModal();
}
