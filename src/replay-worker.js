self.onmessage = async ({ data: { file, wasm } }) => {
  try {
    const response = await fetch(wasm);
    if (!response.ok) throw new Error('The replay parser could not be loaded.');
    const { instance } = await WebAssembly.instantiate(await response.arrayBuffer());
    const { input_buffer, memory, output_buffer, parse_replay } = instance.exports;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const pointer = input_buffer(bytes.length);
    if (!pointer) throw new Error('This replay is empty or too large.');
    new Uint8Array(memory.buffer, pointer, bytes.length).set(bytes);
    const length = parse_replay();
    if (!length) throw new Error('The replay metadata could not be read.');
    const output = new Uint8Array(memory.buffer, output_buffer(), length);
    self.postMessage({ header: JSON.parse(new TextDecoder().decode(output)) });
  } catch {
    self.postMessage({ error: 'This replay could not be analyzed locally. You can still save the file and add review notes.' });
  }
};
