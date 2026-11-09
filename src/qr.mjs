import QRCode from 'qrcode';
import { PlanError } from './model.mjs';

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_SIDE = 2048;
const MAX_PIXELS = 1024 * 1024;
const MAX_CHUNKS = 4096;
const TIMEOUT_MS = 8000;
const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const typedArray = Object.getPrototypeOf(Uint8Array.prototype);
const arrayTag = Object.getOwnPropertyDescriptor(typedArray, Symbol.toStringTag).get;
const arrayBuffer = Object.getOwnPropertyDescriptor(typedArray, 'buffer').get;
const arrayOffset = Object.getOwnPropertyDescriptor(typedArray, 'byteOffset').get;
const arrayLength = Object.getOwnPropertyDescriptor(typedArray, 'byteLength').get;
let scanning = false;

const fail = (code, message) => { throw new PlanError(code, message); };
const invalidPng = () => fail('E_QR_PNG', 'Escolha um arquivo PNG estático válido.');

/** A structural, bounded preflight. CRCs and compressed pixels remain the native decoder's job. */
export function inspectPng(bytes) {
  let view;
  try {
    if (!ArrayBuffer.isView(bytes) || arrayTag.call(bytes) !== 'Uint8Array') invalidPng();
    const length = arrayLength.call(bytes);
    if (length > MAX_BYTES) fail('E_QR_SIZE', 'O PNG deve ter no máximo 2 MiB.');
    if (length < 57) invalidPng();
    const buffer = arrayBuffer.call(bytes);
    // Shared memory would allow the header to change during this synchronous preflight.
    if (!(buffer instanceof ArrayBuffer)) invalidPng();
    view = new DataView(buffer, arrayOffset.call(bytes), length);
  } catch (error) {
    if (error instanceof PlanError) throw error;
    invalidPng();
  }
  for (let i = 0; i < PNG_SIGNATURE.length; i += 1) {
    if (view.getUint8(i) !== PNG_SIGNATURE[i]) invalidPng();
  }

  let offset = 8;
  let count = 0;
  let width;
  let height;
  let sawIdat = false;
  while (offset < view.byteLength) {
    count += 1;
    if (count > MAX_CHUNKS) fail('E_QR_CHUNKS', 'O PNG contém chunks demais.');
    if (view.byteLength - offset < 12) invalidPng();
    const length = view.getUint32(offset);
    if (length > view.byteLength - offset - 12) invalidPng();
    let type = '';
    for (let i = 0; i < 4; i += 1) {
      const character = view.getUint8(offset + 4 + i);
      if (!((character >= 65 && character <= 90) || (character >= 97 && character <= 122))) invalidPng();
      if (i === 2 && character >= 97) invalidPng();
      type += String.fromCharCode(character);
    }
    if (count === 1 && type !== 'IHDR') invalidPng();
    if (type === 'acTL' || type === 'fcTL' || type === 'fdAT') {
      fail('E_QR_ANIMATION', 'Use um PNG estático, sem animação.');
    }
    if (type === 'IHDR') {
      if (count !== 1 || length !== 13) invalidPng();
      width = view.getUint32(offset + 8);
      height = view.getUint32(offset + 12);
      if (width === 0 || height === 0) invalidPng();
      if (width > MAX_SIDE || height > MAX_SIDE || width * height > MAX_PIXELS) {
        fail('E_QR_DIMENSIONS', 'O PNG deve ter lados de até 2048 pixels e no máximo 1.048.576 pixels.');
      }
    }
    if (type === 'IDAT') sawIdat = true;
    offset += length + 12;
    if (type === 'IEND') {
      if (length !== 0 || !sawIdat || offset !== view.byteLength) invalidPng();
      return { width, height };
    }
  }
  invalidPng();
}

export async function renderQr(canvas, payload) {
  try {
    if (typeof payload !== 'string' || payload.length === 0 || payload.length > 200 || /[^\x00-\x7f]/u.test(payload)) {
      fail('E_QR_PAYLOAD', 'O código deve conter entre 1 e 200 caracteres ASCII.');
    }
    if (!canvas || typeof canvas.getContext !== 'function') fail('E_QR_RENDER', 'Não foi possível gerar o QR.');
    await QRCode.toCanvas(canvas, payload, {
      width: 320,
      margin: 4,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000ff', light: '#ffffffff' },
    });
  } catch (error) {
    if (error instanceof PlanError) throw error;
    fail('E_QR_RENDER', 'Não foi possível gerar o QR.');
  }
}

function assertActive(state) {
  if (!state.active) fail('E_QR_TIMEOUT', 'A leitura do QR excedeu 8 segundos. Tente outra imagem.');
}

async function readPng(file, state) {
  if (typeof Blob === 'undefined' || !(file instanceof Blob)) fail('E_QR_FILE', 'Escolha um arquivo PNG.');
  const size = Object.getOwnPropertyDescriptor(Blob.prototype, 'size').get.call(file);
  const type = Object.getOwnPropertyDescriptor(Blob.prototype, 'type').get.call(file);
  if (size > MAX_BYTES) fail('E_QR_SIZE', 'O PNG deve ter no máximo 2 MiB.');
  if (type !== '' && type !== 'image/png') fail('E_QR_FILE', 'Escolha um arquivo PNG.');
  const bytes = new Uint8Array(await Blob.prototype.arrayBuffer.call(file));
  assertActive(state);
  const { width, height } = inspectPng(bytes);
  if (typeof createImageBitmap !== 'function' || typeof Worker !== 'function' || typeof document === 'undefined') {
    fail('E_QR_UNSUPPORTED', 'Este navegador não oferece a leitura local de PNG.');
  }
  const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  if (!state.active) {
    bitmap.close();
    assertActive(state);
  }
  state.bitmap = bitmap;
  if (bitmap.width !== width || bitmap.height !== height) invalidPng();
  const canvas = document.createElement('canvas');
  state.canvas = canvas;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) fail('E_QR_UNSUPPORTED', 'Este navegador não oferece a leitura local de PNG.');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0);
  const rgba = context.getImageData(0, 0, width, height).data;
  bitmap.close();
  state.bitmap = null;
  canvas.width = 0;
  canvas.height = 0;
  state.canvas = null;
  assertActive(state);

  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./qr-worker.js', import.meta.url), { type: 'module' });
    state.worker = worker;
    worker.onmessage = ({ data }) => {
      if (data && Object.keys(data).length === 1 && Object.hasOwn(data, 'payload') && (data.payload === null || typeof data.payload === 'string')) {
        resolve(data.payload);
      } else {
        reject(new PlanError('E_QR_DECODE', 'Não foi possível ler o QR desta imagem.'));
      }
    };
    worker.onerror = (event) => {
      event.preventDefault?.();
      reject(new PlanError('E_QR_DECODE', 'Não foi possível ler o QR desta imagem.'));
    };
    worker.onmessageerror = () => reject(new PlanError('E_QR_DECODE', 'Não foi possível ler o QR desta imagem.'));
    worker.postMessage({ rgba, width, height }, [rgba.buffer]);
  });
}

/** Returns text only; the caller must locate the person and ask before registering attendance. */
export async function scanPng(file) {
  if (scanning) fail('E_QR_BUSY', 'Aguarde a leitura da imagem em andamento.');
  scanning = true;
  const state = { active: true, bitmap: null, canvas: null, worker: null };
  let timer;
  try {
    const timeout = new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new PlanError('E_QR_TIMEOUT', 'A leitura do QR excedeu 8 segundos. Tente outra imagem.')), TIMEOUT_MS);
    });
    return await Promise.race([readPng(file, state), timeout]);
  } catch (error) {
    if (error instanceof PlanError) throw error;
    fail('E_QR_DECODE', 'Não foi possível ler o QR desta imagem.');
  } finally {
    state.active = false;
    clearTimeout(timer);
    state.worker?.terminate();
    state.bitmap?.close();
    if (state.canvas) {
      state.canvas.width = 0;
      state.canvas.height = 0;
    }
    scanning = false;
  }
}
