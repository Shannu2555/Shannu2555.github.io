// Loads the datasets produced by tools/build_data.py and decodes their packed arrays.

const cache = new Map();

export function loadJSON(name) {
  if (!cache.has(name)) {
    const url = `${import.meta.env.BASE_URL}data/${name}`;
    cache.set(
      name,
      fetch(url).then((response) => {
        if (!response.ok) throw new Error(`Could not load ${url}: ${response.status}`);
        return response.json();
      }),
    );
  }
  return cache.get(name);
}

function bytesFromBase64(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Base64 little-endian Int16 -> Float32Array divided by `scale`. */
export function decodeI16(b64, scale = 1000) {
  const bytes = bytesFromBase64(b64);
  const view = new DataView(bytes.buffer);
  const out = new Float32Array(bytes.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = view.getInt16(i * 2, true) / scale;
  return out;
}

export function decodeU8(b64) {
  return bytesFromBase64(b64);
}

/** Reshape a flat array into an array of tuples of length `width`. */
export function rows(flat, width) {
  const out = new Array(flat.length / width);
  for (let i = 0; i < out.length; i++) out[i] = Array.from(flat.subarray(i * width, i * width + width));
  return out;
}

export function loadImage(name) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${name}`));
    image.src = `${import.meta.env.BASE_URL}data/${name}`;
  });
}
