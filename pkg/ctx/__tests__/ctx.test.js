import { describe, it, expect, beforeEach } from 'vitest';
import { newCtx, CtxScopeError } from '../src';

describe('Context', () => {
  let ctx = newCtx();

  beforeEach(async () => {
    ctx = newCtx();
  });

  describe('newCtx', () => {
    it('returns a Context instance having scope, has, get, and find methods', () => {
      expect(ctx).toHaveProperty('scope');
      expect(ctx).toHaveProperty('has');
      expect(ctx).toHaveProperty('get');
      expect(ctx).toHaveProperty('find');
    });

    it('returns a different Context instance each time', () => {
      const ctx1 = newCtx();
      const ctx2 = newCtx();

      expect(ctx1).not.toBe(ctx2);
    });
  });

  describe('scope(namespace, callback)', () => {
    it('calls the callback with an extend function to extend the context', async () => {
      let extendWasProvided = false;
      await ctx.scope('test', (extend) => {
        expect(typeof extend).toBe('function');
        extendWasProvided = true;
      });

      expect(extendWasProvided).toBe(true);
    });

    it('allows async callbacks', async () => {
      let resolved = false;
      await ctx.scope('async', async (extend) => {
        await Promise.resolve();
        resolved = true;
      });

      expect(resolved).toBe(true);
    });

    it('register namespace and merges additions into the namespace', async () => {
      await ctx.scope('namespace', (extend) => {
        extend({ key: 'value' });
      });
      expect(ctx.get('namespace.key')).toEqual('value');
    });

    it('merges additions into the namespace', async () => {
      await ctx.scope('cli', (extend) => {
        extend({ args: ['--foo'], debug: true });
      });
      expect(ctx.get('cli.args')).toEqual(['--foo']);
      expect(ctx.get('cli.debug')).toBe(true);
    });

    it('allows multiple extend calls within same scope', async () => {
      await ctx.scope('cli', (extend) => {
        extend({ foo: 1 });
        extend({ bar: 2 });
        extend({ baz: 3 });
      });
      expect(ctx.get('cli.foo')).toBe(1);
      expect(ctx.get('cli.bar')).toBe(2);
      expect(ctx.get('cli.baz')).toBe(3);
    });

    it('throws if scope is opened twice for same namespace', async () => {
      await ctx.scope('cli', (extend) => {
        extend({ args: [] });
      });

      try {
        await ctx.scope('cli', (extend) => {
          extend({ other: 'value' });
        });
        expect.fail('should have thrown');
      } catch (e) {
        expect(e.name).toBe('CtxScopeError');
        if (e instanceof CtxScopeError) {
          expect(e.namespace).toBe('cli');
          expect(e.reason).toBe('already-committed');
        }
      }
    });

    it('throws CtxScopeError if extend is called after scope settles', async () => {
      let capturedExtend;
      await ctx.scope('cli', (extend) => {
        capturedExtend = extend;
        extend({ args: [] });
      });

      try {
        capturedExtend({ newKey: 'value' });
        expect.fail('should have thrown');
      } catch (e) {
        expect(e).toBeInstanceOf(CtxScopeError);
        if (e instanceof CtxScopeError) {
          expect(e.namespace).toBe('cli');
          expect(e.reason).toBe('scope-settled');
        }
      }
    });

    it('throws TypeError if extend is called with non-object', async () => {
      try {
        await ctx.scope('cli', (extend) => {
          // @ts-expect-error
          extend('not an object');
        });
        expect.fail('should have thrown');
      } catch (e) {
        expect(e).toBeInstanceOf(TypeError);
        if (e instanceof TypeError) {
          expect(e.message).toContain('object');
        }
      }
    });

    it('throws TypeError if extend is called with null', async () => {
      try {
        await ctx.scope('cli', (extend) => {
          // @ts-expect-error
          extend(null);
        });
        expect.fail('should have thrown');
      } catch (e) {
        expect(e).toBeInstanceOf(TypeError);
      }
    });

    it('freezes namespace after scope settles', async () => {
      await ctx.scope('cli', (extend) => {
        extend({ args: [] });
      });

      // Try to mutate the namespace object directly
      const cliObj = ctx.get('cli');
      expect(() => {
        cliObj.newKey = 'value';
      }).toThrow(); // or fails silently in non-strict mode
    });

    it('allows multiple namespaces', async () => {
      await ctx.scope('cli', (extend) => {
        extend({ args: ['--foo'] });
      });

      await ctx.scope('files', (extend) => {
        extend({ config: { name: 'app.js' } });
      });

      expect(ctx.get('cli.args')).toEqual(['--foo']);
      expect(ctx.get('files.config.name')).toBe('app.js');
    });

    it('preserves order when multiple namespaces are added', async () => {
      /**
       * @type {Array<string>}
       */
      const order = [];

      await ctx.scope('first', async (extend) => {
        order.push('first');
        extend({ seq: 1 });
      });

      await ctx.scope('second', async (extend) => {
        order.push('second');
        extend({ seq: 2 });
      });

      await ctx.scope('third', async (extend) => {
        order.push('third');
        extend({ seq: 3 });
      });

      expect(order).toEqual(['first', 'second', 'third']);
      expect(ctx.get('first.seq')).toBe(1);
      expect(ctx.get('second.seq')).toBe(2);
      expect(ctx.get('third.seq')).toBe(3);
    });
  });

  describe('get<T>(path)', () => {
    beforeEach(async () => {
      await ctx.scope('cli', (extend) => {
        extend({
          args: ['--foo', '--bar'],
          parsed: { debug: true, output: 'json' },
          count: 42,
        });
      });
    });

    it('returns undefined for non-existent path', () => {
      expect(ctx.get('cli.nonexistent')).toBeUndefined();
    });

    it('returns undefined for root non-existent namespace', () => {
      expect(ctx.get('nonexistent')).toBeUndefined();
    });

    it('reads shallow values', () => {
      expect(ctx.get('cli.args')).toEqual(['--foo', '--bar']);
      expect(ctx.get('cli.count')).toBe(42);
    });

    it('reads nested values with dot notation', () => {
      expect(ctx.get('cli.parsed.debug')).toBe(true);
      expect(ctx.get('cli.parsed.output')).toBe('json');
    });

    it('returns undefined for partial paths that dont exist', () => {
      expect(ctx.get('cli.parsed.nonexistent')).toBeUndefined();
    });

    it('returns undefined if intermediate path is not an object', () => {
      // cli.count is 42 (a number), so cli.count.anything is undefined
      expect(ctx.get('cli.count.anything')).toBeUndefined();
    });

    it('returns undefined if intermediate path is null', async () => {
      await ctx.scope('test', (extend) => {
        extend({ nullValue: null });
      });
      expect(ctx.get('test.nullValue.anything')).toBeUndefined();
    });

    it('treats falsy actual values as existing', async () => {
      await ctx.scope('falsy', (extend) => {
        extend({ zero: 0, empty: '', bool: false, nil: null });
      });
      expect(ctx.get('falsy.zero')).toBe(0);
      expect(ctx.get('falsy.empty')).toBe('');
      expect(ctx.get('falsy.bool')).toBe(false);
      expect(ctx.get('falsy.nil')).toBeNull();
    });
  });

  describe('find<T>(path)', () => {
    beforeEach(async () => {
      await ctx.scope('cli', (extend) => {
        extend({
          args: ['--foo'],
          parsed: { debug: true },
        });
      });
    });

    it('returns a Value instance', () => {
      const result = ctx.find('cli.args');

      expect(result).toHaveProperty('found');
      expect(result).toBeDefined();
    });

    it('returns Value with found=true when path exists', () => {
      const result = ctx.find('cli.args');
      expect(result.found).toBe(true);
      expect(result.value).toEqual(['--foo']);
    });

    it('returns Value with found=false when path does not exist', () => {
      const result = ctx.find('cli.nonexistent');
      expect(result.found).toBe(false);
      expect(result.value).toBeUndefined();
    });

    it('returns Value with nested found=true', () => {
      const result = ctx.find('cli.parsed.debug');
      expect(result.found).toBe(true);
      expect(result.value).toBe(true);
    });

    it('returns Value with nested found=false', () => {
      const result = ctx.find('cli.parsed.nonexistent');
      expect(result.found).toBe(false);
      expect(result.value).toBeUndefined();
    });

    it('accepts a default value', () => {
      const result = ctx.find('cli.nonexistent', 99);
      expect(result.found).toBe(false);
      expect(result.value).toBe(99);
    });

    it('returns found=true even with default when path exists', () => {
      const result = ctx.find('cli.args', ['fallback']);
      expect(result.found).toBe(true);
      expect(result.value).toEqual(['--foo']);
    });

    it('distinguishes found from defaulted', () => {
      const found = ctx.find('cli.args');
      const defaulted = ctx.find('cli.nonexistent', 99);

      expect(found.found).toBe(true);
      expect(defaulted.found).toBe(false);

      expect(found.value).toEqual(['--foo']);
      expect(defaulted.value).toBe(99);
    });

    it('allows mapping over found values', () => {
      const result = ctx.find('cli.args');
      const mapped = result.map((arr) => arr.length);
      expect(mapped.value).toBe(1);
      expect(mapped.found).toBe(true);
    });

    it('allows mapping over missing values', () => {
      const result = ctx.find('cli.nonexistent', []);
      const mapped = result.map((arr) => arr.length);
      expect(mapped.value).toBe(0);
      expect(mapped.found).toBe(false);
    });

    it('allows using or() fallback', () => {
      const found = ctx.find('cli.args');
      const missing = ctx.find('cli.nonexistent', ['default']);

      expect([...found.or(['fallback'])]).toEqual(['--foo']);
      expect([...missing.or(['fallback'])]).toEqual(['default']);
    });
  });

  describe('integration: scope → get/find chain', () => {
    it('handles a realistic workflow', async () => {
      // Setup: multiple scopes with interdependent data
      await ctx.scope('env', (extend) => {
        extend({
          NODE_ENV: 'production',
          DEBUG: 'false',
        });
      });

      await ctx.scope('cli', (extend) => {
        extend({
          args: process.argv.slice(2),
          parsed: {
            config: 'app.config.js',
            verbose: true,
          },
        });
      });

      await ctx.scope('files', (extend) => {
        extend({
          config: {
            name: 'my-app',
            version: '1.0.0',
            scripts: { build: 'node build.js' },
          },
          cwd: process.cwd(),
        });
      });

      // Read back with get()
      expect(ctx.get('env.NODE_ENV')).toBe('production');
      expect(ctx.get('cli.parsed.config')).toBe('app.config.js');
      expect(ctx.get('files.config.name')).toBe('my-app');

      // Read back with find()
      const verbose = ctx.find('cli.parsed.verbose');
      expect(verbose.found).toBe(true);
      expect(verbose.value).toBe(true);

      const missing = ctx.find('cli.parsed.port', 3000);
      expect(missing.found).toBe(false);
      expect(missing.value).toBe(3000);
    });

    it('prevents mutation of committed namespace', async () => {
      await ctx.scope('config', (extend) => {
        extend({ apiUrl: 'https://api.example.com' });
      });

      const config = ctx.get('config');
      const apiUrl = ctx.get('config.apiUrl');

      // Frozen object should prevent mutation (in strict mode)
      expect(() => {
        config.apiUrl = 'https://evil.example.com';
      }).toThrow(); // or fails silently

      // Original value is preserved
      expect(ctx.get('config.apiUrl')).toBe('https://api.example.com');
    });

    it('supports deeply nested structures', async () => {
      await ctx.scope('db', (extend) => {
        extend({
          config: {
            primary: {
              host: 'localhost',
              port: 5432,
              credentials: {
                user: 'admin',
                password: 'secret',
              },
            },
            replicas: [
              { host: 'replica1.local', port: 5432 },
              { host: 'replica2.local', port: 5432 },
            ],
          },
        });
      });

      expect(ctx.get('db.config.primary.host')).toBe('localhost');
      expect(ctx.get('db.config.primary.credentials.user')).toBe('admin');
      expect(ctx.get('db.config.replicas')).toHaveLength(2);
      expect(ctx.get('db.config.replicas.0.host')).toBeUndefined(); // numeric keys don't work with dot notation
    });
  });

  describe('error handling', () => {
    it('preserves error from callback', async () => {
      const testError = new Error('callback error');

      try {
        await ctx.scope('test', async () => {
          throw testError;
        });
        expect.fail('should have thrown');
      } catch (e) {
        expect(e).toBe(testError);
      }
    });

    it('commits namespace even if callback throws', async () => {
      try {
        await ctx.scope('test', async (extend) => {
          extend({ key: 'value' });
          throw new Error('after extend');
        });
      } catch {}

      // Namespace should still be committed
      try {
        await ctx.scope('test', () => {
          // Trying to open same namespace again
        });
        expect.fail('should have thrown already-committed');
      } catch (e) {
        expect(e.reason).toBe('committed');
      }
    });

    it('still prevents extend after error in callback', async () => {
      let capturedExtend;

      try {
        await ctx.scope('test', (extend) => {
          capturedExtend = extend;
          throw new Error('test error');
        });
      } catch {}

      try {
        capturedExtend({ newKey: 'value' });
        expect.fail('should have thrown scope-settled');
      } catch (e) {
        expect(e.reason).toBe('scope-settled');
      }
    });
  });

  describe('CtxScopeError', () => {
    it('has namespace and reason properties', async () => {
      try {
        await ctx.scope('cli', (extend) => {
          extend({ key: 'value' });
        });
        await ctx.scope('cli', () => {});
        expect.fail('should have thrown');
      } catch (e) {
        expect(e.namespace).toBe('cli');
        expect(e.reason).toBe('already-committed');
      }
    });

    it('extends Error', async () => {
      try {
        await ctx.scope('test', (extend) => {
          extend({ key: 'value' });
        });
        await ctx.scope('test', () => {});
      } catch (e) {
        expect(e).toBeInstanceOf(Error);
        expect(e.message).toContain('already-committed');
      }
    });
  });
});
