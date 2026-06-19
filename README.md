# @jspod.dev/typed

Libraries and tools to initialise and manage typed JavaScript/TypeScript projects.

## Workspace

| Package                           | Description                                                                  |
| --------------------------------- | ---------------------------------------------------------------------------- |
| [`@jspod.dev/defer`](./pkg/defer) | Deferred execution — register async cleanup callbacks that run on scope exit |

---

## Developer Guide

### Prerequisites

- Node.js ≥ 18
- [git-sv](https://github.com/bvieira/sv4git) — `brew install bvieira/tap/sv4git` or download from releases

### Setup

```sh
git clone git@github.com:jspod-dev/typed.git
cd typed
npm install
```

---

### Branch rules

**`main` is locked.** No direct commits. Every change goes through a feature branch and a pull request.

```
main (protected)
 └── feature/<issue-number>-<short-description>
 └── fix/<issue-number>-<short-description>
 └── chore/<issue-number>-<short-description>
```

1. Open a GitHub issue describing the change
2. Branch off `main` using the issue number: `git checkout -b feature/12-add-ctx-package`
3. Commit using conventional commits (see below)
4. Push, open a PR, squash merge into `main`

---

### Conventional commits

All commits must follow the [Conventional Commits](https://www.conventionalcommits.org) format.
The `prepare-commit-msg` hook validates every commit automatically.

```
type(scope): short description

optional body

Closes #<issue-number>
```

**Types**

| Type                                            | Triggers           |
| ----------------------------------------------- | ------------------ |
| `feat`                                          | minor version bump |
| `fix`                                           | patch version bump |
| `refactor`, `perf`                              | patch version bump |
| `build`, `ci`, `chore`, `docs`, `style`, `test` | patch version bump |
| `BREAKING CHANGE` footer                        | major version bump |

**Scopes** — use the package name being changed:

```
defer · ctx · cli · prompt · files · plugin · create
```

**Examples**

```sh
feat(ctx): add buildCtx function

Closes #12
```

```sh
fix(defer): handle scope error before cleanup

Closes #34
```

```sh
chore: update dependencies
```

Use `git sv cmt` for an interactive prompt that builds the message correctly:

```sh
git sv cmt
```

---

### Versioning

Each package has its own independent version. The workspace root version
is bumped whenever any package version changes, matching the highest
semver change in that release.

Versions follow [Semantic Versioning](https://semver.org):
`MAJOR.MINOR.PATCH` — breaking . feature . fix

#### Check next version

`git sv` reads commits since the last tag and calculates the next version.
Each package uses its own tag context via `SV4GIT_HOME`:

```sh
# workspace root
SV4GIT_HOME=.sv4git/root git sv nv

# a package (e.g. defer)
SV4GIT_HOME=.sv4git/defer git sv nv
```

#### Release a package

```sh
# 1. confirm the next version
SV4GIT_HOME=.sv4git/defer git sv nv
#    → defer@0.1.0

# 2. create the git tag
SV4GIT_HOME=.sv4git/defer git sv tag

# 3. update package.json to match (no extra git tag)
npm version 0.1.0 --workspace @jspod.dev/defer --no-git-tag-version

# 4. commit the version bump
git add pkg/defer/package.json
git commit -m "chore(defer): release 0.1.0"
```

#### Release the workspace root

Run this after releasing one or more packages. Bump to the highest
semver change across all packages released in this batch:

```sh
# 1. confirm the next version
SV4GIT_HOME=.sv4git/root git sv nv
#    → 0.1.0

# 2. create the git tag
SV4GIT_HOME=.sv4git/root git sv tag

# 3. update root package.json
npm version 0.1.0 --no-git-tag-version

# 4. commit
git add package.json
git commit -m "chore: release 0.1.0"
```

#### Publish

```sh
# publish a specific package
npm publish --workspace @jspod.dev/defer

# push commits and all new tags to origin
git push origin main --tags
```

---

### Generating changelogs and release notes

```sh
# release notes since last tag (markdown, stdout)
SV4GIT_HOME=.sv4git/defer git sv rn

# update CHANGELOG.md for a package
SV4GIT_HOME=.sv4git/defer git sv cgl > pkg/defer/CHANGELOG.md

# root changelog
SV4GIT_HOME=.sv4git/root git sv cgl > CHANGELOG.md
```

---

### Adding a new package

When a new package is added under `pkg/`:

1. Create `pkg/<name>/package.json` with the package scaffold
2. Add a tag config for it:

```sh
mkdir -p .sv4git/<name>
cat > .sv4git/<name>/config.yml << EOF
tag:
  pattern: '<name>@%d.%d.%d'
  filter: '<name>@*'
EOF
```

3. Add the scope to `.sv4git.yml` under `commit-message.scope.values`
4. Add the package to the Workspace table in this README

---

### Running tests

```sh
npm test                        # all packages
npm test -w @jspod.dev/defer    # single package
npm run test:watch              # watch mode
```

---

## License

AGPL-3.0
