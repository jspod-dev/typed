/**
 * @typedef {import('../types').newContext} newContext
 * @typedef {import('../types').Context} Context
 */

/**
 * @implements {Context}
 */
class Ctx {
  /**
   * @param {Parameters<Context['scope']>[0]} namespace
   * @param {Parameters<Context['scope']>[1]} callback
   */
  scope(namespace, callback) {
    throw new Error('Method not implemented.');
  }

  /**
   * @param {Parameters<Context['has']>[0]} path
   */
  has(path) {
    return false;
  }

  /**
   * @param {Parameters<Context['get']>[0]} path
   */
  get(path) {
    throw new Error('Method not implemented.');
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
