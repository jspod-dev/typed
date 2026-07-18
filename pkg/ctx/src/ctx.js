/**
 * @typedef {import('../types').newContext} newContext
 * @typedef {import('../types').Context} Context
 * @typedef {import('../types').ContextScopeError} ContextScopeError
 */
/**
 * @template T
 * @typedef {import('../types').ContextValue<T>} ContextValue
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
 * @template T
 * @interface {ContextValue<T>}
 */
class CtxValue {
  #value;
  #found;

  /**
   * @param {T} value
   * @param {boolean} found
   */
  constructor(value, found) {
    this.#value = value;
    this.#found = found;
  }

  get value() {
    return this.#value;
  }

  get found() {
    return this.#found;
  }

  /**
   * @template T
   * @param {Parameters<ContextValue<T>['map']>[0]} fn
   */
  map(fn) {
    return fn(this.#value);
  }

  /**
   * @template T
   * @param {Parameters<ContextValue<T>['or']>[0]} defaultValue
   */
  or(defaultValue) {
    return typeof this.#value !== 'undefined' ? this.#value : defaultValue;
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
     * @param {string} namespace
     * @param {object} state
     */
    function* traverse(namespace, state) {
      for (const [key, value] of Object.entries(state)) {
        if (typeof value === 'object' && value !== null) {
          yield* traverse(`${namespace}.${key}`, value);
        } else {
          yield [`${namespace}.${key}`, value];
        }
      }
      yield [namespace, state];
    }

    /**
     * @param {Parameters<Parameters<Parameters<Context['scope']>[1]>[0]>[0]} state
     */
    const extend = (state) => {
      if (typeof state !== 'object') {
        throw new TypeError('state must be an object');
      }

      if (scopeSettled) {
        throw new CtxScopeError(namespace, 'scope-settled');
      }

      this.#state = Object.freeze({
        ...this.#state,
        ...Object.fromEntries(traverse(namespace, state)),
      });
    };

    try {
      callback(extend);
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
    return new CtxValue(
      this.#state[path] ?? defaultValue,
      path in this.#state
    );
  }
}

/**
 * @type {newContext}
 */
export const newCtx = () => new Ctx();
