import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PlanError } from '../src/model.mjs';
import { inspectPng, renderQr, scanPng } from '../src/qr.mjs';
import { decodePixels } from '../src/qr-worker.mjs';

const payload = 'PORTARIA:1:oficina-demo-2026:pessoa-04';
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const NO_REPLY = Symbol('pending worker');

// Deliberately omit valid CRCs/compressed pixels: these fixtures exercise preflight, not a PNG decoder.
function chunk(type, data = Buffer.alloc(0)) {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(data.length);
  header.write(type, 4, 'ascii');
  return Buffer.concat([header, data, Buffer.alloc(4)]);
}
function ihdr(width = 320, height = 320) {
  const data = Buffer.alloc(13);
  data.writeUInt32BE(width, 0);
  data.writeUInt32BE(height, 4);
  data[8] = 8;
  data[9] = 6;
  return chunk('IHDR', data);
}
const png = (...chunks) => Buffer.concat([signature, ...chunks]);
const basic = (width, height) => png(ihdr(width, height), chunk('IDAT'), chunk('IEND'));
function hasCode(code) {
  return (error) => error instanceof PlanError && error.code === code;
}
function canvasStub() {
  const canvas = { width: 0, height: 0, image: null };
  canvas.getContext = () => ({
    createImageData: (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
    clearRect() {},
    putImageData(image) { canvas.image = image; },
  });
  return canvas;
}

test('PNG preflight accepts a bounded byte view without changing its bytes', () => {
  for (const [width, height] of [[1, 1], [1024, 1024], [2048, 512], [512, 2048]]) {
    const bytes = basic(width, height);
    const before = Buffer.from(bytes);
    assert.deepEqual(inspectPng(bytes), { width, height });
    assert.deepEqual(bytes, before);
    const wrapped = Buffer.concat([Buffer.from('prefix'), bytes, Buffer.from('suffix')]);
    assert.deepEqual(inspectPng(new Uint8Array(wrapped.buffer, wrapped.byteOffset + 6, bytes.length)), { width, height });
  }
});

test('PNG preflight rejects wrong byte types, forged views and detached/shared memory', () => {
  for (const value of [null, undefined, '', [], {}, new ArrayBuffer(100), new Uint16Array(100), new Uint8ClampedArray(100), new DataView(new ArrayBuffer(100)), Object.create(Uint8Array.prototype), new Proxy(new Uint8Array(100), {})]) {
    assert.throws(() => inspectPng(value), hasCode('E_QR_PNG'));
  }
  const detached = new Uint8Array(basic(1, 1));
  structuredClone(detached.buffer, { transfer: [detached.buffer] });
  assert.throws(() => inspectPng(detached), hasCode('E_QR_PNG'));
  if (typeof SharedArrayBuffer !== 'undefined') {
    const shared = new Uint8Array(new SharedArrayBuffer(100));
    shared.set(basic(1, 1));
    assert.throws(() => inspectPng(shared), hasCode('E_QR_PNG'));
  }
});

test('PNG preflight rejects over-limit files and dimensions before decoding', () => {
  assert.throws(() => inspectPng(Buffer.alloc(2097153)), hasCode('E_QR_SIZE'));
  for (const [width, height] of [[2049, 1], [1, 2049], [1024, 1025], [2048, 2048], [0xffffffff, 0xffffffff]]) {
    assert.throws(() => inspectPng(basic(width, height)), hasCode('E_QR_DIMENSIONS'));
  }
  assert.throws(() => inspectPng(basic(0, 1)), hasCode('E_QR_PNG'));
  assert.throws(() => inspectPng(basic(1, 0)), hasCode('E_QR_PNG'));
  const exact = png(ihdr(1, 1), chunk('teXT', Buffer.alloc(2097152 - 69)), chunk('IDAT'), chunk('IEND'));
  assert.equal(exact.length, 2097152);
  assert.deepEqual(inspectPng(exact), { width: 1, height: 1 });
});

test('PNG preflight requires one initial IHDR, image data and a final empty IEND', () => {
  const corruptLength = basic(1, 1);
  corruptLength.writeUInt32BE(0xffffffff, 33);
  const invalidType = basic(1, 1);
  invalidType[37] = 0;
  const badSignature = basic(1, 1);
  badSignature[0] = 0;
  const badHeaderLength = png(chunk('IHDR', Buffer.alloc(14)), chunk('IDAT'), chunk('IEND'));
  for (const bytes of [
    Buffer.alloc(0), Buffer.alloc(56), badSignature, corruptLength, invalidType, badHeaderLength,
    png(chunk('IDAT'), ihdr(1, 1), chunk('IEND')),
    png(ihdr(1, 1), ihdr(1, 1), chunk('IDAT'), chunk('IEND')),
    png(ihdr(1, 1), chunk('IEND')),
    png(ihdr(1, 1), chunk('IDAT')),
    png(ihdr(1, 1), chunk('IDAT'), chunk('IEND', Buffer.from([0]))),
    Buffer.concat([basic(1, 1), Buffer.from([0])]),
    Buffer.concat([basic(1, 1), chunk('IEND')]),
    basic(1, 1).subarray(0, -1),
    png(ihdr(1, 1), chunk('IDAT'), chunk('tExt'), chunk('IEND')),
  ]) assert.throws(() => inspectPng(bytes), hasCode('E_QR_PNG'));
});

test('PNG preflight rejects APNG and caps traversal at 4096 chunks', () => {
  for (const type of ['acTL', 'fcTL', 'fdAT']) {
    assert.throws(() => inspectPng(png(ihdr(1, 1), chunk(type), chunk('IDAT'), chunk('IEND'))), hasCode('E_QR_ANIMATION'));
  }
  const allowed = Array.from({ length: 4093 }, () => chunk('teXT'));
  assert.deepEqual(inspectPng(png(ihdr(1, 1), ...allowed, chunk('IDAT'), chunk('IEND'))), { width: 1, height: 1 });
  assert.throws(() => inspectPng(png(ihdr(1, 1), ...allowed, chunk('teXT'), chunk('IDAT'), chunk('IEND'))), hasCode('E_QR_CHUNKS'));
});

test('render uses the established encoder and its 320px output decodes exactly', async () => {
  const canvas = canvasStub();
  await renderQr(canvas, payload);
  assert.equal(canvas.width, 320);
  assert.equal(canvas.height, 320);
  assert.equal(decodePixels({ rgba: canvas.image.data, width: 320, height: 320 }), payload);
  // Four white modules of quiet zone produce a completely white outside edge.
  for (let x = 0; x < 320; x += 1) {
    assert.deepEqual([...canvas.image.data.subarray(x * 4, x * 4 + 4)], [255, 255, 255, 255]);
  }
  for (const bad of [null, 42, '', 'a'.repeat(201), 'á', '😀']) {
    await assert.rejects(renderQr(canvasStub(), bad), hasCode('E_QR_PAYLOAD'));
  }
  await assert.rejects(renderQr(null, payload), hasCode('E_QR_RENDER'));
  await assert.rejects(renderQr({ getContext() { throw new Error('private text'); } }, payload), (error) => hasCode('E_QR_RENDER')(error) && !error.message.includes('private'));
});

test('worker decoder accepts a blank image and rejects malformed/oversized RGBA', () => {
  assert.equal(decodePixels({ rgba: new Uint8ClampedArray(64 * 64 * 4).fill(255), width: 64, height: 64 }), null);
  for (const input of [undefined, {}, { rgba: new Uint8Array(4), width: 1, height: 1 }, { rgba: new Uint8ClampedArray(3), width: 1, height: 1 }, { rgba: new Uint8ClampedArray(4), width: 0, height: 1 }, { rgba: new Uint8ClampedArray(4), width: 1.5, height: 1 }, { rgba: new Uint8ClampedArray(4), width: 2049, height: 1 }, { rgba: new Uint8ClampedArray(4), width: 1024, height: 1025 }]) {
    assert.throws(() => decodePixels(input), { message: 'E_QR_DECODE' });
  }
});

function browserStubs(t, answer = payload) {
  const events = { bitmaps: 0, closed: 0, canvases: [], workers: [], drawn: 0, filled: 0 };
  t.mock.method(globalThis, 'createImageBitmap', async () => {
    events.bitmaps += 1;
    return { width: 320, height: 320, close() { events.closed += 1; } };
  });
  t.mock.method(globalThis.document, 'createElement', (tag) => {
    assert.equal(tag, 'canvas');
    const canvas = { width: 0, height: 0, getContext() {
      return {
        fillRect() { events.filled += 1; },
        drawImage() { events.drawn += 1; },
        getImageData: () => ({ data: new Uint8ClampedArray(320 * 320 * 4) }),
      };
    } };
    events.canvases.push(canvas);
    return canvas;
  });
  t.mock.method(globalThis, 'Worker', function (url, options) {
    assert.ok(url.pathname.endsWith('/qr-worker.js'));
    assert.equal(options.type, 'module');
    events.workers.push(this);
    this.terminated = false;
    this.postMessage = (data, transfers) => {
      assert.equal(data.width, 320);
      assert.equal(data.height, 320);
      assert.ok(data.rgba instanceof Uint8ClampedArray);
      assert.deepEqual(transfers, [data.rgba.buffer]);
      if (answer !== NO_REPLY) queueMicrotask(() => this.onmessage({ data: answer instanceof Error ? { error: answer.message } : { payload: answer } }));
    };
    this.terminate = () => { this.terminated = true; };
  });
  return events;
}

// Define browser surface placeholders so Node's method mocking can restore them safely.
globalThis.createImageBitmap ??= async () => { throw new Error('No native bitmap in Node'); };
globalThis.document ??= { createElement() { throw new Error('No native canvas in Node'); } };
globalThis.Worker ??= function () {};

test('scan rejects malformed/bounded inputs before bitmap, canvas or worker allocation', async (t) => {
  const events = browserStubs(t);
  for (const bytes of [Buffer.from('not a PNG'), basic(2049, 1), Buffer.alloc(2097153), png(ihdr(1, 1), chunk('acTL'), chunk('IDAT'), chunk('IEND'))]) {
    await assert.rejects(scanPng(new Blob([bytes], { type: 'image/png' })), PlanError);
  }
  await assert.rejects(scanPng(new Blob([basic(1, 1)], { type: 'image/jpeg' })), hasCode('E_QR_FILE'));
  await assert.rejects(scanPng({ size: 20, arrayBuffer() { throw new Error('Do not call'); } }), hasCode('E_QR_FILE'));
  assert.equal(events.bitmaps, 0);
  assert.equal(events.canvases.length, 0);
  assert.equal(events.workers.length, 0);
});

test('scan returns text/null only and closes its bitmap, canvas and worker', async (t) => {
  for (const answer of [payload, null, 'https://example.invalid/untrusted']) {
    const events = browserStubs(t, answer);
    assert.equal(await scanPng(new Blob([basic(320, 320)], { type: 'image/png' })), answer);
    assert.equal(events.closed, 1);
    assert.equal(events.filled, 1);
    assert.equal(events.drawn, 1);
    assert.equal(events.canvases[0].width, 0);
    assert.equal(events.canvases[0].height, 0);
    assert.equal(events.workers[0].terminated, true);
    t.mock.restoreAll();
  }
});

test('scan sanitizes worker/decode failures and always permits the next scan', async (t) => {
  const events = browserStubs(t, new Error('private decoded content'));
  await assert.rejects(scanPng(new Blob([basic(320, 320)])), (error) => hasCode('E_QR_DECODE')(error) && !error.message.includes('private'));
  assert.equal(events.closed, 1);
  assert.equal(events.workers[0].terminated, true);
  await assert.rejects(scanPng(new Blob([Buffer.from('bad')])), hasCode('E_QR_PNG'));
});

test('native decode rejection and unexpected bitmap dimensions cannot allocate canvas/worker', async (t) => {
  const events = browserStubs(t);
  t.mock.method(globalThis, 'createImageBitmap', async () => {
    throw new Error('private native image details');
  });
  await assert.rejects(scanPng(new Blob([basic(320, 320)])), (error) => hasCode('E_QR_DECODE')(error) && !error.message.includes('private'));
  t.mock.method(globalThis, 'createImageBitmap', async () => ({
    width: 4096, height: 4096, close() { events.closed += 1; },
  }));
  await assert.rejects(scanPng(new Blob([basic(320, 320)])), hasCode('E_QR_PNG'));
  assert.equal(events.closed, 1);
  assert.equal(events.canvases.length, 0);
  assert.equal(events.workers.length, 0);
});

test('timeout terminates a worker that has not returned and clears the scan lock', async (t) => {
  const events = browserStubs(t, NO_REPLY);
  let expire;
  t.mock.method(globalThis, 'setTimeout', (callback, milliseconds) => {
    assert.equal(milliseconds, 8000);
    expire = callback;
    return 1;
  });
  t.mock.method(globalThis, 'clearTimeout', () => {});
  const pending = scanPng(new Blob([basic(320, 320)]));
  const rejected = assert.rejects(pending, hasCode('E_QR_TIMEOUT'));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(events.workers.length, 1);
  expire();
  await rejected;
  assert.equal(events.workers[0].terminated, true);
  assert.equal(events.closed, 1);
  assert.equal(events.canvases[0].width, 0);
  await assert.rejects(scanPng(new Blob([Buffer.from('bad')])), hasCode('E_QR_PNG'));
});

test('one scan at a time; timeout is 8s and a late bitmap is closed without canvas allocation', async (t) => {
  const events = browserStubs(t);
  let resolveBitmap;
  let expire;
  t.mock.method(globalThis, 'createImageBitmap', () => new Promise((resolve) => { resolveBitmap = resolve; }));
  t.mock.method(globalThis, 'setTimeout', (callback, milliseconds) => {
    assert.equal(milliseconds, 8000);
    expire = callback;
    return 1;
  });
  t.mock.method(globalThis, 'clearTimeout', () => {});
  const pending = scanPng(new Blob([basic(320, 320)]));
  await assert.rejects(scanPng(new Blob([basic(320, 320)])), hasCode('E_QR_BUSY'));
  await new Promise((resolve) => setImmediate(resolve));
  const rejected = assert.rejects(pending, hasCode('E_QR_TIMEOUT'));
  expire();
  await rejected;
  resolveBitmap({ width: 320, height: 320, close() { events.closed += 1; } });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(events.closed, 1);
  assert.equal(events.canvases.length, 0);
  assert.equal(events.workers.length, 0);
});

test('the external fixture states a manually known namespace, participant and exact payload', async () => {
  const fixture = JSON.parse(await readFile(new URL('../fixtures/qr/external-person04.json', import.meta.url), 'utf8'));
  assert.deepEqual(fixture, { namespace: 'oficina-demo-2026', participantId: 'pessoa-04', payload });
});
