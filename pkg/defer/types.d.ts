export type Callback = () => void | Promise<void>;
export type Deferred = (fn: Callback) => void;
export type Scope = (def: Deferred) => void | Promise<void>;
export declare function defer(scope: Scope): Promise<void>;
