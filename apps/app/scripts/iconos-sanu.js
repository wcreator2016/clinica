// Dibuja los iconos de Sanu (pin con cruz, variante F) como PNG, sin dependencias.
// Uso (desde apps/app): node scripts/iconos-sanu.js assets/images
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const destino = process.argv[2];
const T = [0x0e, 0x2a, 0x47], A = [0x8e, 0xc5, 0xff], B = [255, 255, 255];

// Pin: curvas de Bézier aplanadas a un polígono (coordenadas 0-64).
function bezier(p0, p1, p2, p3, n = 40) {
  const out = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
  return out;
}
const pin = [[32, 2]];
pin.push(...bezier([32, 2], [20.4, 2], [11.5, 10.8], [11.5, 22]));
pin.push(...bezier([11.5, 22], [11.5, 36.5], [32, 54.5], [32, 54.5]));
pin.push(...bezier([32, 54.5], [32, 54.5], [52.5, 36.5], [52.5, 22]));
pin.push(...bezier([52.5, 22], [52.5, 10.8], [43.6, 2], [32, 2]));

const enPoligono = (x, y, pol) => {
  let dentro = false;
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
    const [xi, yi] = pol[i], [xj, yj] = pol[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
};
const enRect = (x, y, rx, ry, w, h, r) => {
  if (x < rx || x > rx + w || y < ry || y > ry + h) return false;
  const cx = Math.min(Math.max(x, rx + r), rx + w - r), cy = Math.min(Math.max(y, ry + r), ry + h - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
};
const enCruz = (x, y) => enRect(x, y, 28.5, 11.5, 7, 21, 2.5) || enRect(x, y, 21.5, 18.5, 21, 7, 2.5);
const enSombra = (x, y) => ((x - 32) / 13) ** 2 + ((y - 58) / 4) ** 2 <= 1;

// Color de la marca en un punto (coordenadas 0-64), o null si es transparente.
function marca(x, y, colorPin, colorCruz, mono) {
  if (enPoligono(x, y, pin)) {
    if (enCruz(x, y)) return mono ? null : colorCruz;
    return colorPin;
  }
  if (enSombra(x, y)) return mono ? B : A;
  return null;
}

function png(ancho, alto, pixel) {
  const SS = 4; // supermuestreo 4×4
  const filas = Buffer.alloc((ancho * 4 + 1) * alto);
  for (let y = 0; y < alto; y++) {
    filas[y * (ancho * 4 + 1)] = 0;
    for (let x = 0; x < ancho; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const c = pixel(x + (sx + 0.5) / SS, y + (sy + 0.5) / SS);
          if (c) { r += c[0]; g += c[1]; b += c[2]; a += 1; }
        }
      const o = y * (ancho * 4 + 1) + 1 + x * 4;
      const n = SS * SS;
      filas[o] = a ? Math.round(r / a) : 0;
      filas[o + 1] = a ? Math.round(g / a) : 0;
      filas[o + 2] = a ? Math.round(b / a) : 0;
      filas[o + 3] = Math.round((a / n) * 255);
    }
  }
  const crcTabla = [...Array(256)].map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const v of buf) c = crcTabla[(c ^ v) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const trozo = (tipo, datos) => {
    const t = Buffer.from(tipo), l = Buffer.alloc(4), c = Buffer.alloc(4);
    l.writeUInt32BE(datos.length); c.writeUInt32BE(crc(Buffer.concat([t, datos])));
    return Buffer.concat([l, t, datos, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(ancho, 0); ihdr.writeUInt32BE(alto, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', ihdr), trozo('IDAT', zlib.deflateSync(filas, { level: 9 })), trozo('IEND', Buffer.alloc(0))]);
}

// La marca de `tam` px centrada en un lienzo; `fondo` opcional.
function pieza(ancho, alto, tam, colorPin, colorCruz, { fondo = null, mono = false } = {}) {
  const ox = (ancho - tam) / 2, oy = (alto - tam) / 2, k = 64 / tam;
  return png(ancho, alto, (x, y) => marca((x - ox) * k, (y - oy) * k, colorPin, colorCruz, mono) ?? fondo);
}

const piezas = {
  'icon.png': pieza(1024, 1024, 600, B, T, { fondo: T }),
  'android-icon-foreground.png': pieza(512, 512, 290, B, T),
  'android-icon-background.png': png(512, 512, () => T),
  'android-icon-monochrome.png': pieza(432, 432, 245, B, B, { mono: true }),
  'splash-icon.png': pieza(256, 256, 240, T, B),
  'favicon.png': pieza(48, 48, 46, T, B),
};
for (const [nombre, datos] of Object.entries(piezas)) {
  fs.writeFileSync(path.join(destino, nombre), datos);
  console.log(nombre, datos.length, 'bytes');
}
