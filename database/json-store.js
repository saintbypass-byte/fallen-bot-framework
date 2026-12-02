import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Tiny JSON store for starter plugins. It serializes writes and uses a temp-file
 * rename so a process interruption does not leave a half-written JSON file.
 */
export class JsonStore {
  #queue = Promise.resolve();

  constructor(file, initialValue) {
    this.file = file;
    this.initialValue = initialValue;
    this.data = undefined;
  }

  async load() {
    if (this.data !== undefined) return this.data;
    try {
      this.data = JSON.parse(await readFile(this.file, 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      this.data = structuredClone(this.initialValue);
      await this.save();
    }
    return this.data;
  }

  async save() {
    const operation = async () => {
      await mkdir(path.dirname(this.file), { recursive: true });
      const temp = `${this.file}.tmp`;
      await writeFile(temp, `${JSON.stringify(this.data, null, 2)}\n`, 'utf8');
      await rename(temp, this.file);
    };
    this.#queue = this.#queue.then(operation, operation);
    return this.#queue;
  }

  async update(mutator) {
    await this.load();
    const result = await mutator(this.data);
    await this.save();
    return result;
  }
}
