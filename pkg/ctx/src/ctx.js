/**
 * @typedef {import('../types').newContext} newContext
 * @typedef {import('../types').Context} Context
 */

/**
 * @implements {Context}
 */
class Ctx {
  #state = {};

  /**
   * @param {Parameters<Context['scope']>[0]} namespace
   * @return {Parameters<Parameters<Context['scope']>[1]>[0]}
   */
  #extend = (namespace) => (state) => {
    this.#state = {
      ...this.#state,
      ...Object.fromEntries(
        Object.entries(state).map(([key, value]) => [
          `${namespace}.${key}`,
          value,
        ])
      ),
    };
  };

  /**
   * @param {Parameters<Context['scope']>[0]} namespace
   * @param {Parameters<Context['scope']>[1]} callback
   */
  scope(namespace, callback) {
    return callback(this.#extend(namespace));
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
