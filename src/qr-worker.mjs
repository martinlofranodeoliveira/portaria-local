import jsQR from 'jsqr';

/** Pixel input is already bounded on the main thread; repeat the bounds at the worker boundary. */
export function decodePixels({ rgba, width, height } = {}) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 2048 || height > 2048 || width * height > 1048576 || !(rgba instanceof Uint8ClampedArray) || rgba.length !== width * height * 4) {
    throw new Error('E_QR_DECODE');
  }
  const code = jsQR(rgba, width, height, { inversionAttempts: 'attemptBoth' });
  return code ? code.data : null;
}

if (typeof self !== 'undefined') {
  self.onmessage = ({ data }) => {
    try {
      self.postMessage({ payload: decodePixels(data) });
    } catch {
      self.postMessage({ error: 'E_QR_DECODE' });
    }
  };
}
