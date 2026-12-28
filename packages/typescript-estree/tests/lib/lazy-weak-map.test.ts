import { LazyWeakMap } from '../../src/lazy-weak-map';

describe(LazyWeakMap, () => {
  it('is an instance of WeakMap', () => {
    const map = new LazyWeakMap<object, string>();

    expect(map).toBeInstanceOf(WeakMap);
  });

  it('defers WeakMap.prototype.set calls until the first lookup', () => {
    const map = new LazyWeakMap<object, string>();
    const firstKey = {};
    const secondKey = {};
    const originalSet = WeakMap.prototype.set;
    let setCalls = 0;

    WeakMap.prototype.set = function (key, value) {
      if (this === map) {
        setCalls++;
      }
      return originalSet.call(this, key, value);
    };

    try {
      map.add(firstKey, 'first');
      map.add(secondKey, 'second');

      expect(setCalls).toBe(0);

      expect(map.get(firstKey)).toBe('first');
      expect(setCalls).toBe(2);

      expect(map.get(secondKey)).toBe('second');
      expect(setCalls).toBe(2);
    } finally {
      WeakMap.prototype.set = originalSet;
    }
  });

  it('flushes pending entries on has()', () => {
    const map = new LazyWeakMap<object, string>();
    const presentKey = {};
    const missingKey = {};

    map.add(presentKey, 'value');

    expect(map.has(presentKey)).toBe(true);
    expect(map.has(missingKey)).toBe(false);
  });

  it('flushes pending entries before delete()', () => {
    const map = new LazyWeakMap<object, string>();
    const key = {};

    map.add(key, 'value');

    expect(map.delete(key)).toBe(true);
    expect(map.has(key)).toBe(false);
    expect(map.get(key)).toBeUndefined();
  });

  it('flushes pending entries before set() even when keepFirst is true', () => {
    const map = new LazyWeakMap<object, string>({ keepFirst: true });
    const firstKey = {};
    const secondKey = {};

    map.add(firstKey, 'initial');
    map.add(secondKey, 'kept');

    expect(map.set(firstKey, 'overwritten')).toBe(map);
    expect(map.get(firstKey)).toBe('overwritten');
    expect(map.get(secondKey)).toBe('kept');
  });

  it('keeps the last value for duplicate keys by default', () => {
    const map = new LazyWeakMap<object, string>();
    const key = {};

    map.add(key, 'first');
    map.add(key, 'second');

    expect(map.get(key)).toBe('second');
  });

  it('keeps the first value for duplicate keys when keepFirst is true', () => {
    const map = new LazyWeakMap<object, string>({ keepFirst: true });
    const key = {};

    map.add(key, 'first');
    map.add(key, 'second');

    expect(map.get(key)).toBe('first');
  });

  it('overwrites an existing entry when add() is called after flush by default', () => {
    const map = new LazyWeakMap<object, string>();
    const key = {};

    map.add(key, 'first');
    expect(map.get(key)).toBe('first');

    map.add(key, 'second');
    expect(map.get(key)).toBe('second');
  });

  it('preserves an existing entry when add() is called after flush with keepFirst true', () => {
    const map = new LazyWeakMap<object, string>({ keepFirst: true });
    const key = {};

    map.add(key, 'first');
    expect(map.get(key)).toBe('first');

    map.add(key, 'second');
    expect(map.get(key)).toBe('first');
  });

  it('returns undefined and false on an empty map', () => {
    const map = new LazyWeakMap<object, string>();
    const key = {};

    expect(map.has(key)).toBe(false);
    expect(map.get(key)).toBeUndefined();
    expect(map.delete(key)).toBe(false);
  });
});
