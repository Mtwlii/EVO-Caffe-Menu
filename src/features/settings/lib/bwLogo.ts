import { T } from '@/shared/i18n';
/** Browser side: converts any image to a black and white PNG (max 300x200) so thermal printers print the receipt logo sharp. Same rule as live. */
export function toBwLogo(src: string): Promise<string> {
  return new Promise((ok, bad) => {
    const im = new Image();
    im.onload = () => {
      let w = Math.min(300, im.naturalWidth || 300), h = Math.max(1, Math.round((w * (im.naturalHeight || 1)) / (im.naturalWidth || 1)));
      if (h > 200) { h = 200; w = Math.max(1, Math.round((h * (im.naturalWidth || 1)) / (im.naturalHeight || 1))); }
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!;
      x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h), a = d.data;
      for (let i = 0; i < a.length; i += 4) { const v = a[i] * 0.299 + a[i + 1] * 0.587 + a[i + 2] * 0.114 < 170 ? 0 : 255; a[i] = a[i + 1] = a[i + 2] = v; a[i + 3] = 255; }
      x.putImageData(d, 0, 0); ok(c.toDataURL('image/png'));
    };
    im.onerror = () => bad(new Error(T('الصورة مش مقروءة (PNG أو JPG أو SVG)')));
    im.src = src;
  });
}
export const readFileAsDataUrl = (f: File) => new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => bad(new Error(T('تعذر قراءة الملف'))); r.readAsDataURL(f); });
