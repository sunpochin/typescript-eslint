export interface LazyWeakMapOptions {
  /**
   * When true, the first value recorded via `add()` for a given key is kept
   * instead of being overwritten by later `add()` calls.
   */
  keepFirst?: boolean;
}

/**
 * A WeakMap that buffers entries added during AST conversion and inserts them
 * on first access. Populating WeakMaps for every converted node is expensive,
 * and lint runs without type-aware rules never read the node maps.
 */
export class LazyWeakMap<Key extends object, Value> extends WeakMap<
  Key,
  Value
> {
  readonly #keepFirst: boolean;
  #pendingKeys: Key[] = [];
  #pendingValues: Value[] = [];

  constructor(options?: LazyWeakMapOptions) {
    super();
    this.#keepFirst = options?.keepFirst ?? false;
  }

  #flush(): void {
    const keys = this.#pendingKeys;
    if (keys.length === 0) {
      return;
    }
    const values = this.#pendingValues;
    this.#pendingKeys = [];
    this.#pendingValues = [];

    if (this.#keepFirst) {
      for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        if (!super.has(key)) {
          super.set(key, values[i]);
        }
      }
    } else {
      for (let i = 0; i < keys.length; i++) {
        super.set(keys[i], values[i]);
      }
    }
  }

  add(key: Key, value: Value): void {
    this.#pendingKeys.push(key);
    this.#pendingValues.push(value);
  }

  override delete(key: Key): boolean {
    this.#flush();
    return super.delete(key);
  }

  override get(key: Key): Value | undefined {
    this.#flush();
    return super.get(key);
  }

  override has(key: Key): boolean {
    this.#flush();
    return super.has(key);
  }

  override set(key: Key, value: Value): this {
    this.#flush();
    return super.set(key, value);
  }
}
