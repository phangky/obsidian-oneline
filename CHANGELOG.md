# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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

[Unreleased]: https://github.com/phangky/obsidian-oneline/commits/main
