import { describe, it, expect } from 'vitest';
import { defer } from '../src/index.js';

describe('defer', () => {
  describe('defer(scope)', () => {
    it('should throw TypeError when scope is not a function', async () => {
      // @ts-expect-error Pass non-function to defer
      await expect(defer(null)).rejects.toThrow(TypeError);
      // @ts-expect-error Pass non-function to defer
      await expect(defer(42)).rejects.toThrow(TypeError);
      // @ts-expect-error Pass non-function to defer
      await expect(defer('fn')).rejects.toThrow(TypeError);
    });

    it('should resolve with undefined when scope registers nothing', async () => {
      await expect(defer(async () => {})).resolves.toBeUndefined();
    });

    it('should work with synchronous scope', async () => {
      let ran = false;
      await defer((def) => {
        def(() => {
          ran = true;
        });
      });
      expect(ran).toBe(true);
    });
  });

  describe('def(fn)', () => {
    it('should throw TypeError when callback is not a function', async () => {
      await expect(
        defer(async (def) => {
          // @ts-expect-error Pass non-function to defer
          def(42);
        })
      ).rejects.toThrow(TypeError);
    });

    it('should accept synchronous callback', async () => {
      await defer(async (def) => {
        expect(() => def(() => {})).not.toThrow();
      });
    });

    it('should accept asynchronous callback', async () => {
      await defer(async (def) => {
        expect(() => def(async () => {})).not.toThrow();
      });
    });

    it('should returns void', async () => {
      await defer(async (def) => {
        expect(def(() => {})).toBeUndefined();
      });
    });

    it('should throw when called after the scope has settled', async () => {
      /**
       @type {import('@jspod.dev/defer').Deferred}
       */
      let capturedDef;
      await defer(async (def) => {
        capturedDef = def;
      });
      expect(() => capturedDef(() => {})).toThrow(/settled/);
    });

    describe('execution', () => {
      it('should run a registered callback after the scope has settled', async () => {
        let ran = false;
        await defer(async (def) => {
          def(() => {
            ran = true;
          });
          expect(ran).toBe(false);
        });
        expect(ran).toBe(true);
      });

      it('should run all registered callbacks in reverse order', async () => {
        /**
         * @type {string[]}
         */
        let ran = [];
        await defer(async (def) => {
          def(() => {
            ran.push('a');
          });
          def(() => {
            ran.push('b');
          });
          def(() => {
            ran.push('c');
          });
        });
        expect(ran).toHaveLength(3);
        expect(ran).toEqual(['c', 'b', 'a']);
      });

      it('should awaits async callbacks before executing the next', async () => {
        /**
         * @type {string[]}
         */
        const order = [];
        await defer(async (def) => {
          def(() => {
            order.push('first');
          });
          def(async () => {
            await new Promise((r) => setTimeout(r, 20));
            order.push('last');
          });
        });
        expect(order).toEqual(['last', 'first']);
      });
    });
  });

  describe('error handling', () => {
    describe('when the scope rejects', () => {
      it('should re-throw the scope error when no cleanups fail', async () => {
        const cause = new Error('scope error');
        await expect(
          defer(async () => {
            throw cause;
          })
        ).rejects.toBe(cause);
      });

      it('should runs all registered callbacks', async () => {
        /**
         * @type {string[]}
         */
        const ran = [];
        await defer(async (def) => {
          def(() => {
            ran.push('a');
          });
          def(() => {
            ran.push('b');
          });
          throw new Error('scope error');
        }).catch(() => {});
        expect(ran).toEqual(['b', 'a']);
      });

      it('should wrap scope and cleanup errors together in AggregateError and scope error first', async () => {
        const scopeErr = new Error('scope error');
        const cleanupErr = new Error('cleanup error');
        const err = await defer(async (def) => {
          def(() => {
            throw cleanupErr;
          });
          throw scopeErr;
        }).catch((e) => e);
        expect(err).toBeInstanceOf(AggregateError);
        expect(err.errors).toHaveLength(2);
        expect(err.errors[0]).toBe(scopeErr);
        expect(err.errors[1]).toBe(cleanupErr);
      });
    });

    describe('when the scope resolves', () => {
      it('re-throws a single cleanup error directly', async () => {
        const cause = new Error('cleanup error');
        await expect(
          defer(async (def) => {
            def(() => {
              throw cause;
            });
          })
        ).rejects.toBe(cause);
      });

      it('wraps multiple cleanup errors in AggregateError', async () => {
        const err = await defer(async (def) => {
          def(() => {
            throw new Error('error A');
          });
          def(() => {
            throw new Error('error B');
          });
        }).catch((e) => e);
        expect(err).toBeInstanceOf(AggregateError);
        expect(err.errors).toHaveLength(2);
      });

      it('collects AggregateError.errors in LIFO execution order', async () => {
        const err = await defer(async (def) => {
          def(() => {
            throw new Error('error A');
          }); // runs 2nd
          def(() => {
            throw new Error('error B');
          }); // runs 1st
        }).catch((e) => e);
        expect(err.errors[0].message).toBe('error B');
        expect(err.errors[1].message).toBe('error A');
      });

      it('continues running remaining callbacks after one throws', async () => {
        /**
         * @type {string[]}
         */
        const ran = [];
        await defer(async (def) => {
          def(() => {
            ran.push('a');
          }); // runs 3rd
          def(() => {
            throw new Error('boom');
          }); // runs 2nd
          def(() => {
            ran.push('c');
          }); // runs 1st
        }).catch(() => {});
        expect(ran).toEqual(['c', 'a']);
      });
    });
  });
  describe('nesting', () => {
    it('inner scope cleanup runs before outer scope continues', async () => {
      /**
       * @type {string[]}
       */
      const order = [];
      await defer(async (def) => {
        def(() => {
          order.push('outer cleanup');
        });
        await defer(async (def) => {
          def(() => {
            order.push('inner cleanup');
          });
        });
        order.push('after inner scope');
      });
      expect(order).toEqual([
        'inner cleanup',
        'after inner scope',
        'outer cleanup',
      ]);
    });

    it('inner scope error propagates and outer callbacks still run', async () => {
      /**
       * @type {string[]}
       */
      const ran = [];
      const cause = new Error('inner error');
      await defer(async (def) => {
        def(() => {
          ran.push('outer cleanup');
        });
        await defer(async () => {
          throw cause;
        });
      }).catch(() => {});
      expect(ran).toContain('outer cleanup');
    });
  });
});
