/**
 * @typedef {import('../types').defer} defer
 * @typedef {import('../types').DeferScope} DeferScope
 * @typedef {import('../types').DeferredCallback} DeferredCallback
 * @typedef {import('../types').Deferred} Deferred
 */

/**
 * @type {defer}
 */
export const defer = async (scope) => {
  if (typeof scope !== 'function') {
    throw new TypeError(
      `defer expects a function as scope, got ${typeof scope}`
    );
  }

  /**
   * @type {DeferredCallback[]}
   */
  const stack = [];
  let settled = false;

  /**
   * @type {Deferred}
   */
  const def = (fn) => {
    if (settled) {
      throw new Error(
        'Cannot register a callback after the scope has settled'
      );
    }

    if (typeof fn !== 'function') {
      throw new TypeError(
        `def expects a function as callback, got ${typeof fn}`
      );
    }

    stack.push(fn);
  };

  let scopeError;
  try {
    await scope(def);
  } catch (err) {
    scopeError = err;
  } finally {
    settled = true;
  }

  const cleanupErrors = [];
  for (; stack.length > 0; ) {
    const fn = stack.pop();
    if (typeof fn !== 'function') continue;
    try {
      await fn();
    } catch (err) {
      cleanupErrors.push(err);
    }
  }

  const allErrors =
    scopeError !== undefined
      ? [scopeError, ...cleanupErrors]
      : [...cleanupErrors];

  if (allErrors.length === 1) {
    throw allErrors[0];
  }

  if (allErrors.length > 1) {
    throw new AggregateError(
      allErrors,
      `defer: ${allErrors.length} errors occurred`
    );
  }
};
