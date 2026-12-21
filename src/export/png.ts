import type { DocumentImage } from './svg.js';
/** Conservative browser canvas bounds; fail before allocating large bitmaps. */
export function pngDimensions(width: number, height: number, factor: number): {
    width: number;
    height: number;
} {
    const w = Math.ceil(width * factor);
    const h = Math.ceil(height * factor);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1 || w > 16384 || h > 16384 || w * h > 64000000) {
        throw new Error('PNG is too large; choose a lower resolution or smaller time range');
    }
    return { width: w, height: h };
}
/** Rasterize the exact same self-contained SVG used by document preview. */
export async function toPNG(documentImage: DocumentImage, factor: number): Promise<Blob> {
    const size = pngDimensions(documentImage.width, documentImage.height, factor);
    const url = URL.createObjectURL(new Blob([documentImage.svg], { type: 'image/svg+xml;charset=utf-8' }));
    try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = size.width;
        canvas.height = size.height;
        const context = canvas.getContext('2d');
        if (!context)
            throw new Error('Canvas rendering is unavailable');
        context.drawImage(image, 0, 0, size.width, size.height);
        return await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed')), 'image/png');
        });
    }
    finally {
        URL.revokeObjectURL(url);
    }
}
