# Contributing to OneLine

OneLine is a personal project shared in case it is useful to others. Issues and
small, focused fixes are welcome. Larger features should start as an issue, and
may be declined or deferred.

Pull requests are reviewed on a best-effort basis. No response or merge timeline
is promised.

## Before you start

- For larger changes, open an issue first so we can agree on the scope.
- Keep the plugin local-only. Do not add network requests, telemetry, or remote
  code loading.

## Requirements

- Node.js 22.12 or later
- npm

## Setup

```bash
npm install
npm run dev
```

To test in Obsidian, copy `main.js`, `manifest.json`, and `styles.css` into
`<Vault>/.obsidian/plugins/oneline/`, then reload Obsidian and enable **OneLine**.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Watch build |
| `npm run build` | Type-check and production build |
| `npm run lint` | ESLint (includes Obsidian-specific rules) |
| `npm test` | Unit tests (Vitest) |
| `npm run test:watch` | Unit tests in watch mode |

Before opening a pull request, run:

```bash
npm test
npm run build
npm run lint
```

## Project structure

```
src/
  main.ts             Plugin lifecycle and registrations
  constants.ts        Shared limits and length helpers
  types.ts            Shared types
  schema.ts           Table header parsing and column alignment
  parser.ts           Record line parsing
  text.ts             Field splitting, prefix stripping, region scanning,
                      and icon parsing
  record-index.ts     Pure record index, queries, and path filtering
  indexer.ts          File scanning, cache, refresh events, and debounce
  query.ts            Query parsing
  filter.ts           Filtering
  render.ts           Table rendering
  title.ts            Table title rendering
  pagination.ts       Pagination slicing (pure)
  column-suggest.ts   EditorSuggest popup for query column names
  trigger.ts          Trigger detection, region checks, and insertion
  trigger-editor.ts   CodeMirror extension for delimiter-based auto-expand
  trigger-suggest.ts  EditorSuggest popup with trigger previews
  settings-model.ts   Defaults, migration, profile/trigger validation,
                      and snippet generation
  settings.ts         Settings tab: profile list and global settings
  i18n.ts             Obsidian language detection and t()
  i18n-core.ts        Dictionaries, locale normalization, interpolation
  test-utils/         DOM and Obsidian mocks for tests
  ui/
    profile-modal.ts  Tag profile editor and delete confirmation
    folder-picker.ts  Folder picker modal
styles.css            Table, pagination, warning, and settings styles
```

Tests live next to their source as `*.test.ts`.

Keep `main.ts` focused on lifecycle and registration. Put feature logic in the
dedicated modules.

## Coding conventions

- TypeScript with `strict` enabled.
- Use tabs and single quotes, matching `.editorconfig`.
- Do not use `innerHTML`; create DOM nodes with Obsidian helpers such as
  `createEl`.
- Register every DOM event, vault event, interval, editor extension, and editor
  suggest through the plugin's `register*` helpers so the plugin unloads cleanly.
- Use Obsidian CSS variables instead of hard-coded colors.
- Keep user-facing strings short, clear, and in sentence case.
- Add user-facing strings to `i18n-core.ts` for English, Simplified Chinese,
  and Traditional Chinese, and render them with `t()`. Do not hard-code UI text.
- Do not add comments unless they explain non-obvious behavior.

## Tests

- Add tests for parsing, indexing, rendering, query, filtering, triggers,
  settings, localization, and UI modals.
- Test files live next to the source as `*.test.ts`.
- Pure logic uses the default Node environment. DOM and Obsidian integration
  tests use `// @vitest-environment jsdom` with the helpers in `src/test-utils`.
- Run `npm test` before submitting.

## Pull requests

- Keep changes focused. One feature or fix per pull request.
- Update `README.md` and add or update tests when behavior changes.
- Add a `CHANGELOG.md` entry under `[Unreleased]`.
- Describe how you tested the change.
- PRs are best-effort; a PR may be closed if it expands scope or is hard to
  maintain.

## Release

Releases are created from tags. The tag must exactly match the version in
`manifest.json`, without a `v` prefix. The release workflow builds the plugin and
creates a draft GitHub release with `main.js`, `manifest.json`, and `styles.css`.

## License

By contributing, you agree that your contributions are licensed under the
[MIT License](LICENSE).
