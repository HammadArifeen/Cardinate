export const canvasBlob = (c: HTMLCanvasElement) => new Promise<Blob | null>((r) => { try { c.toBlob(r, 'image/png'); } catch { r(null); } });
/** One message with the link exactly once. */
export const withUrl = (text: string, url?: string) => (url && !text.includes(url) ? `${text}\n${url}` : text);
