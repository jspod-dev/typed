export type Namespace = string;

export type Path = string;

export interface ContextScopeError extends Error {
  namespace: Namespace;
  reason:
    | 'already-committed'
    | 'scope-settled'
    | 'reserved-namespace'
    | 'reserved-key';
}

export declare class ContextValue<T> {
  constructor(value: T, found: boolean);
  get value(): T;
  get found(): boolean;
  map<U>(fn: (value: T) => U): U;
  or<U>(defaultValue: U): T | U;
}

export interface Context {
  scope(
    namespace: Namespace,
    callback: (
      extend: (state: Record<string, unknown>) => void
    ) => void | Promise<void>
  ): void | Promise<void>;
  has(path: Path): boolean;
  get(path: Path): unknown | never;
  find<T>(path: Path, defaultValue?: T): ContextValue<T> | undefined;
}

export declare function newContext(): Context;
