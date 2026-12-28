export async function importSvgAsRaster(file: File): Promise<{ canvas: HTMLCanvasElement; name: string; width: number; height: number; svgSource: string }> {

    if (file.size > 10 * 1024 * 1024 || file.type !== 'image/svg+xml' && !file.name.toLowerCase().endsWith('.svg')) throw new Error('Unsupported SVG');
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
      return Math.round(!value || value.endsWith('%') ? fallback : Number.parseFloat(value));
    };
    const width = size('width', viewBox[2] || 800);
    const height = size('height', viewBox[3] || 600);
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
