import { EditorSuggest } from 'obsidian';
import type {
	App,
	Editor,
	EditorPosition,
	EditorSuggestContext,
	EditorSuggestTriggerInfo,
	TFile,
} from 'obsidian';
import type OneLinePlugin from './main';
import { t } from './i18n';
import type { ColumnDef, TagSchema } from './types';

interface Fence {
	char: string;
	length: number;
	info: string;
}

export interface ColumnQueryContext {
	line: number;
	start: number;
	query: string;
	negated: boolean;
	mode: 'condition' | 'hide' | 'group';
	tag: string;
	schema: TagSchema;
}

export interface ColumnSuggestion {
	column: ColumnDef;
	negated: boolean;
	label?: string;
	insertText?: string;
}

const FENCE_OPEN_PATTERN = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const FENCE_CLOSE_PATTERN = /^ {0,3}(`{3,}|~{3,})\s*$/;
const TAG_PATTERN = /^#([^\s|｜#]+)/;
const HIDE_EMPTY_SUFFIX = /(?:^|\s)hide-column:\s*$/iu;
const HIDE_COMMA_SUFFIX = /(?:^|\s)hide-column:\S*,\s*$/iu;
const GROUP_EMPTY_SUFFIX = /(?:^|\s)group-by:\s*$/iu;

function hideColumnStart(before: string, atIndex: number): number | null {
	const prefix = before.slice(0, atIndex);
	if (HIDE_EMPTY_SUFFIX.test(prefix)) {
		return prefix.lastIndexOf(':') + 1;
	}
	if (HIDE_COMMA_SUFFIX.test(prefix)) {
		return prefix.lastIndexOf(',') + 1;
	}
	return null;
}

function groupByStart(before: string, atIndex: number): number | null {
	const prefix = before.slice(0, atIndex);
	if (GROUP_EMPTY_SUFFIX.test(prefix)) {
		return prefix.lastIndexOf(':') + 1;
	}
	return null;
}

export function findColumnQuery(
	content: string,
	cursorLine: number,
	cursorCh: number,
	schemas: ReadonlyMap<string, TagSchema>,
): ColumnQueryContext | null {
	const lines = content.replace(/\r\n?/g, '\n').split('\n');
	const block = findOnelineBlock(lines, cursorLine);
	if (!block) {
		return null;
	}

	const line = lines[cursorLine] ?? '';
	const before = line.slice(0, cursorCh);
	if (before.trim().length === 0) {
		return null;
	}
	if (
		cursorLine !== block.firstLine &&
		before.trimStart().startsWith('#')
	) {
		return null;
	}

	const firstLine = lines[block.firstLine] ?? '';
	const leading = firstLine.length - firstLine.trimStart().length;
	const tagMatch = TAG_PATTERN.exec(firstLine.trimStart());
	if (!tagMatch) {
		return null;
	}
	const tag = tagMatch[1] ?? '';
	const schema = schemas.get(tag.toLowerCase());
	if (!schema) {
		return null;
	}

	const tagEnd =
		cursorLine === block.firstLine
			? leading + tagMatch[0].length
			: 0;
	let inQuote = false;
	let inCode = false;
	let codeTicks = 0;
	let found = -1;
	let foundAt = -1;
	let negated = false;
	let mode: ColumnQueryContext['mode'] = 'condition';

	for (let index = 0; index < before.length; index += 1) {
		const char = before.charAt(index);
		if (inQuote) {
			if (char === '"') {
				inQuote = false;
			}
			continue;
		}
		if (inCode) {
			if (char === '`') {
				let ticks = 0;
				while (
					index + ticks < before.length &&
					before.charAt(index + ticks) === '`'
				) {
					ticks += 1;
				}
				if (ticks === codeTicks) {
					inCode = false;
					codeTicks = 0;
				}
				index += ticks - 1;
			}
			continue;
		}
		if (char === '"') {
			inQuote = true;
			continue;
		}
		if (char === '`') {
			let ticks = 0;
			while (
				index + ticks < before.length &&
				before.charAt(index + ticks) === '`'
			) {
				ticks += 1;
			}
			inCode = true;
			codeTicks = ticks;
			index += ticks - 1;
			continue;
		}

		if (index < tagEnd || char !== '@') {
			continue;
		}
		const previous = index > 0 ? before.charAt(index - 1) : '';
		if (previous === '-') {
			const beforeDash = index > 1 ? before.charAt(index - 2) : '';
			if (index === 1 || /\s/u.test(beforeDash)) {
				if (
					hideColumnStart(before, index - 1) !== null ||
					groupByStart(before, index - 1) !== null
				) {
					continue;
				}
				found = index - 1;
				foundAt = index;
				negated = true;
				mode = 'condition';
			}
		} else {
			const hideStart = hideColumnStart(before, index);
			const groupStart = groupByStart(before, index);
			if (hideStart !== null) {
				found = hideStart;
				foundAt = index;
				negated = false;
				mode = 'hide';
			} else if (groupStart !== null) {
				found = groupStart;
				foundAt = index;
				negated = false;
				mode = 'group';
			} else if (index === 0 || /\s/u.test(previous)) {
				found = index;
				foundAt = index;
				negated = false;
				mode = 'condition';
			}
		}
	}

	if (found < 0) {
		return null;
	}

	return {
		line: cursorLine,
		start: found,
		query: before.slice(foundAt + 1),
		negated,
		mode,
		tag: schema.tag,
		schema,
	};
}

function findOnelineBlock(
	lines: readonly string[],
	cursorLine: number,
): { firstLine: number } | null {
	let fence: Fence | null = null;
	let openingLine = -1;

	for (let index = 0; index < cursorLine; index += 1) {
		const line = lines[index] ?? '';
		if (fence) {
			if (isFenceClosing(line, fence)) {
				fence = null;
				openingLine = -1;
			}
			continue;
		}
		const opening = matchFenceOpening(line);
		if (opening) {
			fence = opening;
			openingLine = index;
		}
	}

	if (!fence || openingLine < 0) {
		return null;
	}
	if (isFenceClosing(lines[cursorLine] ?? '', fence)) {
		return null;
	}
	const language = (fence.info.trim().split(/\s+/)[0] ?? '').toLowerCase();
	if (language !== 'oneline') {
		return null;
	}

	for (let index = openingLine + 1; index < lines.length; index += 1) {
		const line = lines[index] ?? '';
		if (isFenceClosing(line, fence)) {
			break;
		}
		if (line.trim().length > 0) {
			return { firstLine: index };
		}
	}
	return null;
}

function matchFenceOpening(line: string): Fence | null {
	const match = FENCE_OPEN_PATTERN.exec(line);
	if (!match) {
		return null;
	}
	const marker = match[1];
	if (!marker) {
		return null;
	}
	const char = marker.charAt(0);
	const info = match[2] ?? '';
	if (char === '`' && info.includes('`')) {
		return null;
	}
	return { char, length: marker.length, info };
}

function isFenceClosing(line: string, fence: Fence): boolean {
	const match = FENCE_CLOSE_PATTERN.exec(line);
	if (!match) {
		return false;
	}
	const marker = match[1];
	if (!marker) {
		return false;
	}
	return marker.charAt(0) === fence.char && marker.length >= fence.length;
}

export class ColumnSuggest extends EditorSuggest<ColumnSuggestion> {
	private readonly plugin: OneLinePlugin;
	private pending: ColumnQueryContext | null = null;

	constructor(app: App, plugin: OneLinePlugin) {
		super(app);
		this.plugin = plugin;
		this.limit = 50;
	}

	onTrigger(
		cursor: EditorPosition,
		editor: Editor,
		file: TFile | null,
	): EditorSuggestTriggerInfo | null {
		if (!file) {
			this.pending = null;
			return null;
		}
		const line = editor.getLine(cursor.line);
		if (!line.slice(0, cursor.ch).includes('@')) {
			this.pending = null;
			return null;
		}
		const found = findColumnQuery(
			editor.getValue(),
			cursor.line,
			cursor.ch,
			this.plugin.indexer.getSchemas(),
		);
		if (!found) {
			this.pending = null;
			return null;
		}
		this.pending = found;
		return {
			start: { line: cursor.line, ch: found.start },
			end: cursor,
			query: found.query,
		};
	}

	getSuggestions(context: EditorSuggestContext): ColumnSuggestion[] {
		const found =
			this.pending ??
			findColumnQuery(
				context.editor.getValue(),
				context.end.line,
				context.end.ch,
				this.plugin.indexer.getSchemas(),
			);
		if (!found) {
			return [];
		}
		const query = context.query.toLowerCase();
		const suggestions: ColumnSuggestion[] = found.schema.columns
			.filter((column) => column.name.toLowerCase().includes(query))
			.map((column) => ({
				column,
				negated: found.negated,
			}));
		if (found.mode === 'group') {
			const sourceLabel = t('table.source');
			if (
				query.length === 0 ||
				'source'.includes(query) ||
				sourceLabel.toLowerCase().includes(query)
			) {
				suggestions.push({
					column: { icon: '🔗', name: 'source', index: -1, align: 'left' },
					negated: false,
					label: sourceLabel,
					insertText: 'source',
				});
			}
		}
		return suggestions;
	}

	renderSuggestion(suggestion: ColumnSuggestion, el: HTMLElement): void {
		el.addClass('oneline-suggest');
		const icon = suggestion.column.icon
			? `${suggestion.column.icon} `
			: '';
		el.createDiv({
			cls: 'oneline-suggest-label',
			text: `${icon}${suggestion.label ?? suggestion.column.name}`,
		});
	}

	selectSuggestion(suggestion: ColumnSuggestion): void {
		const context = this.context;
		if (!context) {
			return;
		}
		const found =
			this.pending ??
			findColumnQuery(
				context.editor.getValue(),
				context.end.line,
				context.end.ch,
				this.plugin.indexer.getSchemas(),
			);
		if (!found) {
			return;
		}
		const columnName = suggestion.insertText ?? suggestion.column.name;
		const insert =
			found.mode === 'hide' || found.mode === 'group'
				? columnName
				: `${found.negated ? '-' : ''}${columnName}:`;
		const from = { line: context.start.line, ch: found.start };
		const cursor = { line: from.line, ch: from.ch + insert.length };
		context.editor.transaction({
			changes: [{ from, to: context.end, text: insert }],
			selection: { from: cursor },
		});
		this.pending = null;
		this.close();
	}
}
