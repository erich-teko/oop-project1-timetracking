/** Serialisiert Schreibzugriffe über alle InMemory-Repositories hinweg. */
export class InMemoryWriteLock {
  #lastWrite = Promise.resolve();

  /**
   * Führt einen Schreibzugriff nach allen vorherigen Schreibzugriffen aus.
   * @template T
   * @param {() => T | Promise<T>} action auszuführender Schreibzugriff
   * @returns {Promise<T>}
   */
  async run(action) {
    const previousWrite = this.#lastWrite;
    let release;
    this.#lastWrite = new Promise((resolve) => { release = resolve; });
    await previousWrite;
    try {
      return await action();
    } finally {
      release();
    }
  }
}
