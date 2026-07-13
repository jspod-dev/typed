/**
 * @typedef {import('../types').newContext} newContext
 * @typedef {import('../types').Context} Context
 * @typedef {import('../types').ContextScopeError} ContextScopeError
 */

/**
 * @implements {ContextScopeError}
 */
export class CtxScopeError extends Error {
  /**
   * @param {ContextScopeError['namespace']} namespace
   * @param {ContextScopeError['reason']} reason
   */
  constructor(namespace, reason) {
    super(`Namespace "${namespace}" is ${reason}`);
    this.name = 'CtxScopeError';
    this.namespace = namespace;
    this.reason = reason;
  }
}

/**
 * @implements {Context}
 */
class Ctx {
  #state = {};

  /**
   * @param {Parameters<Context['scope']>[0]} namespace
   * @param {Parameters<Context['scope']>[1]} callback
   */
  scope(namespace, callback) {
    if (namespace in this.#state) {
      throw new CtxScopeError(namespace, 'already-committed');
    }
    let scopeSettled = false;
    /**
     * @param {Parameters<Context['scope']>[0]} namespace
     * @return {Parameters<Parameters<Context['scope']>[1]>[0]}
     */
    const extend = (namespace) => (state) => {
      if (typeof state !== 'object') {
        throw new TypeError('state must be an object');
      }

      if (scopeSettled) {
        throw new CtxScopeError(namespace, 'scope-settled');
      }

      this.#state = {
        ...this.#state,
        [namespace]: namespace,
        ...Object.fromEntries(
          Object.entries(state).map(([key, value]) => [
            `${namespace}.${key}`,
            value,
          ])
        ),
      };
    };
    try {
      callback(extend(namespace));
    } finally {
      scopeSettled = true;
    }
  }

  /**
   * @param {Parameters<Context['has']>[0]} path
   */
  has(path) {
    return path in this.#state;
  }

  /**
   * @param {Parameters<Context['get']>[0]} path
   */
  get(path) {
    return this.#state[path];
  }

  /**
   * @param {Parameters<Context['find']>[0]} path
   * @param {Parameters<Context['find']>[1]} defaultValue
   */
  find(path, defaultValue) {
    return undefined;
  }
}

/**
 * @type {newContext}
 */
export const newCtx = () => new Ctx();
