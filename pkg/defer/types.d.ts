/**
 * Callback function for deferred execution.
 * Runs when the scope exits, whether it resolved or threw.
 *
 * @throws {Error} if the callback throws an error
 */
export type DeferredCallback = () => void | Promise<void>;

/**
 * Callback registrar for deferred execution.
 * Call this function to register a callback that runs on scope exit.
 *
 * @param fn - The callback function to execute on scope exit
 *
 * @throws {TypeError} if the callback is not a function
 * @throws {Error} if called after the scope has settled
 */
export type Deferred = (fn: DeferredCallback) => void;

/**
 * Execution scope for deferred cleanup callbacks.
 * Register cleanup callbacks via the provided function,
 * they run automatically when the scope exits.
 *
 * @param def - The callback registrar function
 *
 * @throws {TypeError} if the scope is not a function
 * @throws {Error} if the scope throws an error
 */
export type DeferScope = (def: Deferred) => void | Promise<void>;

/**
 * Execute a scope with automatic deferred cleanup.
 * Callbacks registered via the provided function run in LIFO order
 * after the scope settles, whether it resolved or threw.
 *
 * @param scope - The scope function to execute
 * @returns Promise that resolves when scope and all callbacks complete
 *
 * @throws {TypeError} if the scope is not a function
 * @throws {Error} if the scope or any callback throws
 * @throws {AggregateError} if multiple callbacks throw
 */
export declare function defer(scope: DeferScope): Promise<void>;
