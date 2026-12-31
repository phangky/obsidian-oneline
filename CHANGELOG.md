# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.8.0] - 2026-12-31

### Added

- Allow editing column names directly in the Column Editor with inline
  validation and preserved alignment and `:sum` modifiers.

### Changed

- Widen column name inputs in the Column Editor for longer names.

## [0.7.0] - 2026-12-31

### Added

- Add a Column Editor to the profile editor: choose common or existing columns,
  remove columns by unchecking them, and add custom columns directly from the
  modal.
- Add per-column modifier controls for `:left` / `:center` / `:right` alignment
  and `:sum`.
- Validate custom columns inline for empty or duplicate names, invalid
  characters, reserved names, and multi-column input.

### Changed

- Improve the table-header editor with concise format hints, a localized
  placeholder, and a compact layout with the column picker button below the
  textarea.
- Preserve existing column order and custom icons/modifiers when editing columns
  through the picker.

## [0.6.0] - 2026-12-25

### Added

- Add settings backup and restore: export all settings and tag profiles as JSON,
  then import with Merge profiles (default) or Replace all.
- Validate imported settings and profiles, show a preview before applying, and
  keep existing profiles with the same tag when merging.
- Add a localized starter `#expenses` profile with trigger `;exp` on first
  install only; existing users and their profiles are not changed.

## [0.5.2] - 2026-12-25

### Changed

- Clarify in the README and plugin description that each OneLine row is a `#tag`
  line with `|`-separated fields, that the table header is not a data row, and
  that an `oneline` block only contains a query.
- Match `:sum` total decimal places to the maximum precision found in the
  summed values; integer-only columns stay integers.

## [0.5.1] - 2026-12-25

### Changed

- Place the `:sum` total row label in the first visible column, including the
  Source column when it is first.

## [0.5.0] - 2026-12-24

### Added

- Add the `:sum` column header modifier to sum strict integer/decimal values in
  one or more columns and show a total row on the last page.
- Warn about non-numeric cells excluded from `:sum` totals.
- Warn when a `group-by` column also has `:sum`; grouping takes precedence and
  the conflicting `:sum` is ignored.
- Add a Total row style setting to choose Normal or Bold (default: Bold).

### Changed

- Document all table-header modifiers in the README and clarify grouping,
  summation, and source-column behavior.

## [0.4.0] - 2026-12-22

### Added

- Add the `group-by` query directive to group rows by one column, showing the
  group value on the first row and a configurable placeholder on repeated rows.
- Support `group-by:source` to group by the source note, showing the note title
  first and a configurable placeholder on repeated rows.
- Add settings for the empty-group text (localized inside parentheses) and the
  repeated-group placeholder.
- Support `@` column suggestions after `group-by:`, including a localized
  Source-note option that inserts `source`.
- Show the active `group-by:Column` or `group-by:source` next to the result
  count.

## [0.3.0] - 2026-12-17

### Added

- Add the `hide-column` query directive to hide one or more data columns per
  table while keeping them available for filtering.
- Support `@` column suggestions after `hide-column:` and after hide-column
  commas, inserting bare column names without a colon.

### Fixed

- Use singular English labels for single-row counts (`1 row`, `1 of 1 row`).

## [0.2.2] - 2026-12-15

### Added

- Show the query total and current search count above each table.

### Changed

- README now demonstrates trip and food rows sharing the same notes, multiple
  dashboards, and includes localized diagrams and real table screenshots.

## [0.2.1] - 2026-12-10

### Added

- Clear the current table search with a compact `×` button.

## [0.2.0] - 2026-12-09

### Added

- Search the current table results without changing the `oneline` query or
  scanning the vault again. Search is case-insensitive, supports multiple AND
  terms, resets pagination, and restores the full query result when cleared.

## [0.1.1] - 2026-12-03

### Added

- Declarative settings definitions so OneLine settings appear in Obsidian's
  settings search on Obsidian 1.13 or later.

### Changed

- README now presents OneLine as a distributed table whose rows live in notes
  and are assembled by `oneline` query blocks.
- README installation now covers the community plugin directory.

### Fixed

- Cleaned up test utility warnings reported during community review.

## [0.1.0] - 2026-12-02

### Added

- Initial 0.1.0 feature set:
  - Collect `#tag | ...` records from any Markdown file in the vault.
  - Render records as filterable tables with custom columns and emoji icons.
  - Configure tag profiles with a table header, trigger, and insert template.
  - Insert records with editor triggers such as `;food`.
  - Show trigger suggestions with previews while typing.
  - Filter with bare words, `列名:值`, `-` negation, and `per-page:N`.
  - Use `per-page` presets and a configurable default page size.
  - Support multi-line query conditions and `[[wikilink]]` values.
  - Suggest column names with `@` inside `oneline` code blocks.
  - Set column alignment with `:left`, `:center`, or `:right`.
  - Configure the source column: hidden, first, or last; title or link icon;
    custom header; long-title display.
  - Render Markdown cells, clickable wikilinks, and source links that jump to
    the recorded line.
  - Choose table title and table header styles.
  - Configure folder scan scope and rebuild the local index manually.
  - Local-only indexing with automatic refresh.
  - English, Simplified Chinese, and Traditional Chinese interface.

[Unreleased]: https://github.com/phangky/obsidian-oneline/compare/0.8.0...main
[0.8.0]: https://github.com/phangky/obsidian-oneline/compare/0.7.0...0.8.0
[0.7.0]: https://github.com/phangky/obsidian-oneline/compare/0.6.0...0.7.0
[0.6.0]: https://github.com/phangky/obsidian-oneline/compare/0.5.2...0.6.0
[0.5.2]: https://github.com/phangky/obsidian-oneline/compare/0.5.1...0.5.2
[0.5.1]: https://github.com/phangky/obsidian-oneline/compare/0.5.0...0.5.1
[0.5.0]: https://github.com/phangky/obsidian-oneline/compare/0.4.0...0.5.0
[0.4.0]: https://github.com/phangky/obsidian-oneline/compare/0.3.0...0.4.0
[0.3.0]: https://github.com/phangky/obsidian-oneline/compare/0.2.2...0.3.0
[0.2.2]: https://github.com/phangky/obsidian-oneline/compare/0.2.1...0.2.2
[0.2.1]: https://github.com/phangky/obsidian-oneline/compare/0.2.0...0.2.1
[0.2.0]: https://github.com/phangky/obsidian-oneline/compare/0.1.1...0.2.0
[0.1.1]: https://github.com/phangky/obsidian-oneline/compare/0.1.0...0.1.1
[0.1.0]: https://github.com/phangky/obsidian-oneline/releases/tag/0.1.0
