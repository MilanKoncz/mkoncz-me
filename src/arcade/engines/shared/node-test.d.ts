declare module 'node:test' {
  export function test(name: string, run: () => void): void;
}

declare module 'node:assert' {
  export function deepStrictEqual(actual: unknown, expected: unknown): void;
  export function strictEqual(actual: unknown, expected: unknown): void;
  export function notStrictEqual(actual: unknown, expected: unknown): void;
  export function ok(value: unknown, message?: string): asserts value;
  export function throws(run: () => void, expected: typeof RangeError): void;
}
