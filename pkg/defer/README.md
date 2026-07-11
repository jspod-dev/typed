# @jspod.dev/defer

Register async cleanup callbacks inside a scope — they run automatically
when the scope exits, whether it resolved or threw. Modelled on Go's `defer`.

## Concept

Without `defer`, cleanup requires careful `try/finally` nesting:

```js
const file = await fs.open('data.json');
try {
  const tmp = await mkdtemp();
  try {
    await process(file, tmp);
  } finally {
    await fs.rm(tmp, { recursive: true });
  }
} finally {
  await file.close();
}
```

With `defer`, register cleanup next to acquisition — scope exit handles the rest:

```js
import { defer } from '@jspod.dev/defer';

await defer(async (def) => {
  const file = await fs.open('data.json');
  def(() => file.close());

  const tmp = await mkdtemp();
  def(() => fs.rm(tmp, { recursive: true }));

  await process(file, tmp);
});
```

Callbacks run in **LIFO order** — last registered, first executed. Each is
fully awaited before the next begins.

## Install

```sh
npm install @jspod.dev/defer
```

## API

```ts
defer(scope: Scope): Promise<void>
```

| Type       | Definition                                 |
| ---------- | ------------------------------------------ |
| `Scope`    | `(def: Deferred) => void \| Promise<void>` |
| `Deferred` | `(fn: Callback) => void`                   |
| `Callback` | `() => void \| Promise<void>`              |

`def` throws `TypeError` if passed a non-function, and `Error` if called
after the scope has settled.

## Error handling

All callbacks run even if some throw. Errors are collected and reported
after the last callback:

| Scope  | Cleanup failures | Result                                                 |
| ------ | ---------------- | ------------------------------------------------------ |
| ok     | 0                | resolves                                               |
| ok     | 1                | rejects with that error                                |
| ok     | 2+               | rejects with `AggregateError(errors)`                  |
| throws | 0                | rejects with scope error                               |
| throws | 1+               | rejects with `AggregateError([scopeError, ...errors])` |

```js
await defer(async (def) => {
  def(() => {
    throw new Error('cleanup failed');
  });
  throw new Error('scope failed');
}).catch((err) => {
  // AggregateError
  // err.errors[0] — scope error
  // err.errors[1] — cleanup error
});
```

## Comparison with native `using` statement

JavaScript's [`using` statement](https://github.com/tc39/proposal-explicit-resource-management) (stage 3 proposal) provides native resource cleanup via `Symbol.dispose`. Here's how `defer` compares:

### Support & Browser Compatibility

| Feature                | `defer`         | `using`                             |
| ---------------------- | --------------- | ----------------------------------- |
| Node.js 18+            | ✅ Works today  | ⏳ Node 20.12+ (experimental)       |
| Modern browsers        | ✅ Works today  | ❌ Not supported yet (stage 3)      |
| Async cleanup          | ✅ Full support | ⚠️ Limited in early implementations |
| Universally compatible | ✅ Yes          | ❌ No                               |
| Runtime overhead       | ✅ Minimal      | ✅ Native (zero overhead)           |

**Key difference**: `defer` works **today** across all Node.js versions and browsers. `using` requires the resource management proposal to finalize and browsers to implement it.

### Expressiveness Comparison

**`defer` - Direct callback approach:**

```js
await defer(async (def) => {
  const file = await fs.open('data.json');
  def(() => file.close()); // Cleanup defined right after resource

  const socket = await connect();
  def(socket.disconnect); // Any callback works
});
```

**`using` - Disposable protocol approach:**

```js
using file = await fs.open('data.json'); // Resource must implement Symbol.dispose
using socket = await connect(); // Both must have [Symbol.dispose]
```

### When to choose `defer`

**Use `defer` when:**

- You need to support current JavaScript (Node 18+, all browsers)
- Resources don't implement the `Disposable` protocol
- You want maximum flexibility in cleanup logic
- You need to register multiple cleanups for a single resource

```js
// defer handles any cleanup pattern
await defer(async (def) => {
  const buffer = Buffer.alloc(1024);
  def(() => buffer.clear()); // Manual cleanup

  const timer = setTimeout(() => {}, 1000);
  def(() => clearTimeout(timer)); // Event cleanup

  const resource = new CustomResource();
  def(async () => resource.cleanup()); // Async cleanup

  // Process all resources...
});
```

### When `using` might be better (when available)

**Use `using` when:**

- Resources implement `Symbol.dispose` (standard library eventually)
- You're targeting future JavaScript and can require modern runtimes
- You want zero runtime overhead (native implementation)
- You prefer declarative syntax over functional

```js
// When available and implemented universally
using file = await fs.open('data.json');
using socket = await connect();
// Automatic cleanup at block exit
```

### Complementary, not competing

`defer` and `using` serve complementary purposes:

- **`defer`**: A practical, universal solution that works **now** with **any resource**
- **`using`**: A future standard for resources that implement `Symbol.dispose`

## License

AGPL-3.0
