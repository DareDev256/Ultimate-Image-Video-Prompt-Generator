/**
 * Pixel size of a PNG or JPEG from its header bytes. The generated pictures
 * in /public are JPEG data saved under a .png name, so the extension cannot
 * be trusted; the bytes can.
 */
export function imageSize(bytes: Uint8Array): { w: number; h: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length >= 24 && view.getUint32(0) === 0x89504e47) {
    return { w: view.getUint32(16), h: view.getUint32(20) };
  }
  if (bytes.length >= 4 && view.getUint16(0) === 0xffd8) {
    let at = 2;
    while (at + 9 < bytes.length) {
      if (bytes[at] !== 0xff) break;
      const marker = bytes[at + 1];
      // Start-of-frame markers carry the size; C4, C8 and CC share the range but are tables.
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { w: view.getUint16(at + 7), h: view.getUint16(at + 5) };
      }
      at += 2 + view.getUint16(at + 2);
    }
  }
  throw new Error('imageSize: not a PNG or JPEG, or the header is cut short');
}
