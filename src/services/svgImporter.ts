/** Absolute CSS lengths in pixels. */
const UNITS: Record<string, number> = { in: 96, cm: 96 / 2.54, mm: 96 / 25.4, pt: 96 / 72, pc: 16, em: 16, rem: 16, ex: 8 };

/** `atLeast` enlarges small drawings until their longer side has that many pixels. */
export async function importSvgAsRaster(file: File, atLeast = 0): Promise<{ canvas: HTMLCanvasElement; name: string; width: number; height: number; svgSource: string }> {

    if (file.size > 50 * 1024 * 1024 || file.type !== 'image/svg+xml' && !file.name.toLowerCase().endsWith('.svg')) throw new Error('Unsupported SVG');
    const svgText = await file.text();
    if (/<script\b|\bon\w+\s*=|javascript:/i.test(svgText)) throw new Error('Unsupported SVG');
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, 'image/svg+xml');
    const svg = doc.querySelector('svg');
    if (!svg) throw new Error('Unsupported SVG');

    // Relative or missing sizes fall back to the drawing's own coordinate system.
    const viewBox = (svg.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
    const size = (attribute: string, fallback: number) => {
      const value = svg.getAttribute(attribute) ?? '';
      const unit = UNITS[value.match(/[a-z]+$/i)?.[0].toLowerCase() ?? ''] ?? 1;
      return !value || value.endsWith('%') ? fallback : Number.parseFloat(value) * unit;
    };
    const drawn = [size('width', viewBox[2] || 800), size('height', viewBox[3] || 600)];
    if (!svg.hasAttribute('viewBox')) svg.setAttribute('viewBox', `0 0 ${drawn[0]} ${drawn[1]}`);
    const enlarge = Math.max(1, atLeast / Math.max(...drawn));
    const [width, height] = drawn.map(v => Math.round(v * enlarge));
    // Without absolute dimensions some browsers draw nothing.
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1 || width > 16384 || height > 16384 || width * height > 268435456) throw new Error('Unsupported SVG');

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;

    const img = new Image();
    const blob = new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);

    return new Promise((resolve, reject) => {
      img.onload = () => {
        ctx.drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(url);
        resolve({ canvas, name: file.name, width, height, svgSource: svgText });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Unsupported SVG'));
      };
      img.src = url;
    });
}
