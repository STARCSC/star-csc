// Browser compatibility polyfills for Windows 7 (Chrome 109 / Edge 109 / Firefox ESR 115)
// and older Android/iOS mobile browsers. Must be imported before React, Firebase, or tools.

(function applyCompatPolyfills() {
  if (typeof globalThis === 'undefined') {
    try {
      (window as unknown as { globalThis: Window }).globalThis = window;
    } catch {
      // ignore
    }
  }

  // Object.hasOwn (Chrome 93+)
  if (typeof Object.hasOwn !== 'function') {
    Object.defineProperty(Object, 'hasOwn', {
      value: function hasOwn(obj: object, prop: PropertyKey): boolean {
        return Object.prototype.hasOwnProperty.call(obj, prop);
      },
      writable: true,
      configurable: true,
    });
  }

  // String.prototype.replaceAll (Chrome 85+)
  if (typeof String.prototype.replaceAll !== 'function') {
    Object.defineProperty(String.prototype, 'replaceAll', {
      value: function replaceAll(
        this: string,
        search: string | RegExp,
        replacement: string | ((substring: string, ...args: unknown[]) => string)
      ): string {
        if (search instanceof RegExp) {
          if (!search.global) {
            throw new TypeError('replaceAll must be called with a global RegExp');
          }
          return this.replace(search, replacement as string);
        }
        return this.split(search).join(
          typeof replacement === 'function' ? replacement(search) : replacement
        );
      },
      writable: true,
      configurable: true,
    });
  }

  // Array.prototype.at (Chrome 92+)
  if (typeof Array.prototype.at !== 'function') {
    Object.defineProperty(Array.prototype, 'at', {
      value: function at<T>(this: T[], index: number): T | undefined {
        const len = this.length;
        const rel = Math.trunc(index) || 0;
        const k = rel >= 0 ? rel : len + rel;
        return k < 0 || k >= len ? undefined : this[k];
      },
      writable: true,
      configurable: true,
    });
  }

  // String.prototype.at (Chrome 92+)
  if (typeof String.prototype.at !== 'function') {
    Object.defineProperty(String.prototype, 'at', {
      value: function at(this: string, index: number): string | undefined {
        const len = this.length;
        const rel = Math.trunc(index) || 0;
        const k = rel >= 0 ? rel : len + rel;
        return k < 0 || k >= len ? undefined : this.charAt(k);
      },
      writable: true,
      configurable: true,
    });
  }

  // Promise.withResolvers (Chrome 119+ — required by pdfjs-dist on Win7 Chrome 109!)
  if (typeof (Promise as unknown as { withResolvers?: unknown }).withResolvers !== 'function') {
    Object.defineProperty(Promise, 'withResolvers', {
      value: function withResolvers<T>() {
        let resolve!: (value: T | PromiseLike<T>) => void;
        let reject!: (reason?: unknown) => void;
        const promise = new Promise<T>((res, rej) => {
          resolve = res;
          reject = rej;
        });
        return { promise, resolve, reject };
      },
      writable: true,
      configurable: true,
    });
  }

  // Map.prototype.getOrInsert & getOrInsertComputed (Chrome 134+ — required by pdfjs-dist v6!)
  const mapProto = Map.prototype as unknown as {
    getOrInsert?: <K, V>(this: Map<K, V>, key: K, defaultValue: V) => V;
    getOrInsertComputed?: <K, V>(this: Map<K, V>, key: K, callbackFn: (key: K) => V) => V;
  };
  if (typeof mapProto.getOrInsert !== 'function') {
    Object.defineProperty(Map.prototype, 'getOrInsert', {
      value: function getOrInsert<K, V>(this: Map<K, V>, key: K, defaultValue: V): V {
        if (this.has(key)) return this.get(key) as V;
        this.set(key, defaultValue);
        return defaultValue;
      },
      writable: true,
      configurable: true,
    });
  }
  if (typeof mapProto.getOrInsertComputed !== 'function') {
    Object.defineProperty(Map.prototype, 'getOrInsertComputed', {
      value: function getOrInsertComputed<K, V>(
        this: Map<K, V>,
        key: K,
        callbackFn: (key: K) => V
      ): V {
        if (this.has(key)) return this.get(key) as V;
        const value = callbackFn(key);
        this.set(key, value);
        return value;
      },
      writable: true,
      configurable: true,
    });
  }

  // Math.sumPrecise (Chrome 137+ — used by pdfjs-dist v6!)
  if (typeof (Math as unknown as { sumPrecise?: unknown }).sumPrecise !== 'function') {
    Object.defineProperty(Math, 'sumPrecise', {
      value: function sumPrecise(iterable: Iterable<number>): number {
        let sum = 0;
        for (const v of iterable) {
          sum += Number(v);
        }
        return sum;
      },
      writable: true,
      configurable: true,
    });
  }

  // structuredClone fallback (Chrome < 98)
  if (typeof globalThis.structuredClone !== 'function') {
    const cloneValue = (val: unknown, seen = new WeakMap<object, unknown>()): unknown => {
      if (val === null || typeof val !== 'object') return val;
      if (val instanceof Date) return new Date(val.getTime());
      if (val instanceof RegExp) return new RegExp(val.source, val.flags);
      if (ArrayBuffer.isView(val)) {
        const buf = val.buffer.slice(val.byteOffset, val.byteOffset + val.byteLength);
        const Ctor = val.constructor as new (b: ArrayBufferLike) => ArrayBufferView;
        return new Ctor(buf);
      }
      if (val instanceof ArrayBuffer) return val.slice(0);
      if (seen.has(val)) return seen.get(val);
      if (Array.isArray(val)) {
        const arr: unknown[] = [];
        seen.set(val, arr);
        for (let i = 0; i < val.length; i += 1) arr[i] = cloneValue(val[i], seen);
        return arr;
      }
      if (val instanceof Map) {
        const m = new Map();
        seen.set(val, m);
        val.forEach((v, k) => m.set(cloneValue(k, seen), cloneValue(v, seen)));
        return m;
      }
      if (val instanceof Set) {
        const s = new Set();
        seen.set(val, s);
        val.forEach((v) => s.add(cloneValue(v, seen)));
        return s;
      }
      const out: Record<string, unknown> = {};
      seen.set(val, out);
      for (const k of Object.keys(val as Record<string, unknown>)) {
        out[k] = cloneValue((val as Record<string, unknown>)[k], seen);
      }
      return out;
    };
    (globalThis as unknown as { structuredClone: (v: unknown) => unknown }).structuredClone = (
      v: unknown
    ) => cloneValue(v);
  }

  // crypto.randomUUID fallback for older browsers or non-secure HTTP contexts
  if (
    typeof crypto !== 'undefined' &&
    typeof (crypto as { randomUUID?: unknown }).randomUUID !== 'function'
  ) {
    try {
      Object.defineProperty(crypto, 'randomUUID', {
        value: function randomUUID(): string {
          const bytes = new Uint8Array(16);
          if (typeof crypto.getRandomValues === 'function') {
            crypto.getRandomValues(bytes);
          } else {
            for (let i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256);
          }
          bytes[6] = (bytes[6] & 0x0f) | 0x40;
          bytes[8] = (bytes[8] & 0x3f) | 0x80;
          const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
          return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
        },
        writable: true,
        configurable: true,
      });
    } catch {
      // read-only crypto object in some environments
    }
  }

  // BigInt runtime fallback for Safari < 14 / Chrome < 67 / older Android WebViews.
  // Modern browsers already define native BigInt and skip this entirely.
  if (typeof (globalThis as { BigInt?: unknown }).BigInt !== 'function') {
    const bigIntFallback = Object.assign(
      function BigIntFallback(value: string | number | boolean): number {
        const n = Number(value);
        return Number.isNaN(n) ? 0 : n;
      },
      {
        asUintN(_bits: number, value: number): number {
          return value;
        },
        asIntN(_bits: number, value: number): number {
          return value;
        },
      }
    );
    (globalThis as unknown as { BigInt: unknown }).BigInt = bigIntFallback;
  }
})();
