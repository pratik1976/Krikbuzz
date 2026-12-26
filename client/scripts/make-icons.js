import zlib from 'node:zlib';
import fs from 'node:fs';

function png(n) {
  const raw = Buffer.alloc(n * (n * 3 + 1));
  const c = n / 2;
  for (let y = 0; y < n; y++) {
    raw[y * (n * 3 + 1)] = 0;
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x - c, y - c);
      const ring = d < n * 0.38 && d > n * 0.2; // green ring on a dark background
      const o = y * (n * 3 + 1) + 1 + x * 3;
      [raw[o], raw[o + 1], raw[o + 2]] = ring ? [34, 197, 94] : [11, 18, 32];
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(zlib.crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(n, 0);
  head.writeUInt32BE(n, 4);
  head[8] = 8; head[9] = 2; // 8-bit RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const n of [192, 512]) fs.writeFileSync(`public/icon-${n}.png`, png(n));
console.log('Icons created in public/');