import type {
	GroupByTarget,
	OneLineIssue,
	OneLineQuery,
	QueryCondition,
	QueryParseResult,
	TagSchema,
} from './types';

const DEFAULT_PER_PAGE = 20;
const MIN_PER_PAGE = 1;
const MAX_PER_PAGE = 200;

type ParsedToken =
	| { type: 'condition'; condition: QueryCondition }
	| { type: 'per'; perPage: number }
	| { type: 'hide'; columnIndexes: number[] }
	| { type: 'group'; groupBy: GroupByTarget }
	| null;

export function parseQuery(
	source: string,
	schemas: ReadonlyMap<string, TagSchema>,
	defaultPerPage = DEFAULT_PER_PAGE,
): QueryParseResult {
	const issues: OneLineIssue[] = [];
	const lines = source.replace(/\r\n?/g, '\n').split('\n');
	const nonEmptyLines = lines
		.map((line) => line.trim())
		.filter((line) => line.length > 0);

	if (nonEmptyLines.length === 0) {
		issues.push({
			code: 'query-empty',
			message: { key: 'query.empty' },
			severity: 'error',
		});
		return { query: null, issues };
	}

	const tokens = tokenize(nonEmptyLines.join(' '));
	const tagToken = tokens[0] ?? '';
	if (!tagToken.startsWith('#')) {
		issues.push({
			code: 'query-tag',
			message: { key: 'query.tag' },
			severity: 'error',
		});
		return { query: null, issues };
	}

	const tagName = tagToken.slice(1).trim();
	if (tagName.length === 0) {
		issues.push({
			code: 'query-tag',
			message: { key: 'query.tag' },
			severity: 'error',
		});
		return { query: null, issues };
	}

	const schema = schemas.get(tagName.toLowerCase());
	if (!schema) {
		issues.push({
			code: 'query-tag-unknown',
			message: { key: 'query.tagUnknown', params: { tag: tagName } },
			severity: 'error',
			tag: tagName,
		});
		return { query: null, issues };
	}

	for (let index = 1; index < tokens.length; index += 1) {
		if ((tokens[index] ?? '').startsWith('#')) {
			issues.push({
				code: 'query-extra-tag',
				message: { key: 'query.extraTag' },
				severity: 'error',
				tag: tagName,
			});
			return { query: null, issues };
		}
	}

	let perPage = clampPerPage(defaultPerPage);
	const conditions: QueryCondition[] = [];
	const hiddenColumnIndexes = new Set<number>();
	let groupBy: GroupByTarget | null = null;
	let groupBySeen = false;

	for (let index = 1; index < tokens.length; index += 1) {
		const token = tokens[index] ?? '';
		const parsed = parseToken(token, schema, issues);
		if (parsed === null) {
			continue;
		}
		if (parsed.type === 'per') {
			perPage = parsed.perPage;
		} else if (parsed.type === 'hide') {
			for (const columnIndex of parsed.columnIndexes) {
				hiddenColumnIndexes.add(columnIndex);
			}
		} else if (parsed.type === 'group') {
			if (groupBySeen) {
				issues.push({
					code: 'query-group-by',
					message: { key: 'query.groupByMultiple' },
					severity: 'warning',
					tag: schema.tag,
				});
				continue;
			}
			groupBySeen = true;
			groupBy = parsed.groupBy;
		} else {
			conditions.push(parsed.condition);
		}
	}

	if (
		typeof groupBy === 'number' &&
		hiddenColumnIndexes.has(groupBy)
	) {
		hiddenColumnIndexes.delete(groupBy);
		issues.push({
			code: 'query-group-by',
			message: { key: 'query.groupByHidden' },
			severity: 'warning',
			tag: schema.tag,
		});
	}

	if (typeof groupBy === 'number') {
		const groupColumn = schema.columns.find(
			(column) => column.index === groupBy,
		);
		if (groupColumn?.summarize === true) {
			issues.push({
				code: 'query-group-by',
				message: {
					key: 'query.groupBySumConflict',
					params: { column: groupColumn.name },
				},
				severity: 'warning',
				tag: schema.tag,
				column: groupColumn.name,
			});
		}
	}

	const query: OneLineQuery = {
		tag: schema.tag,
		conditions,
		perPage,
		hiddenColumnIndexes: [...hiddenColumnIndexes].sort(
			(left, right) => left - right,
		),
		groupBy,
	};
	return { query, issues };
}

function parseToken(
	token: string,
	schema: TagSchema,
	issues: OneLineIssue[],
): ParsedToken {
	let text = token;
	let negated = false;
	if (text.startsWith('-')) {
		negated = true;
		text = text.slice(1);
	}

	if (text.length === 0) {
		issues.push({
			code: 'query-condition',
			message: { key: 'query.conditionEmpty' },
			severity: 'warning',
			tag: schema.tag,
		});
		return null;
	}

	const separator = findSeparator(text);
	if (separator === -1) {
		const value = unquote(text);
		if (value.length === 0) {
			issues.push({
				code: 'query-condition',
				message: { key: 'query.conditionNoValue' },
				severity: 'warning',
				tag: schema.tag,
			});
			return null;
		}
		return {
			type: 'condition',
			condition: {
				kind: 'bare',
				value,
				negated,
				columnIndex: null,
				columnName: null,
			},
		};
	}

	const rawKey = text.slice(0, separator);
	const rawValue = text.slice(separator + 1);
	const key = unquote(rawKey);
	const value = unquote(rawValue);

	if (key.length === 0) {
		issues.push({
			code: 'query-condition',
			message: { key: 'query.conditionNoColumn' },
			severity: 'warning',
			tag: schema.tag,
		});
		return null;
	}

	if (key.toLowerCase() === 'hide-column') {
		return parseHideColumns(rawValue, negated, schema, issues);
	}

	if (key.toLowerCase() === 'group-by') {
		return parseGroupBy(rawValue, negated, schema, issues);
	}

	if (value.length === 0) {
		issues.push({
			code: 'query-condition',
			message: { key: 'query.conditionKeyNoValue', params: { key } },
			severity: 'warning',
			tag: schema.tag,
			column: key,
		});
		return null;
	}

	if (!negated && key.toLowerCase() === 'per-page') {
		const perPage = parsePerPage(value);
		if (perPage === null) {
			issues.push({
				code: 'query-per',
				message: { key: 'query.perInvalid', params: { value } },
				severity: 'warning',
				tag: schema.tag,
			});
			return null;
		}
		return { type: 'per', perPage };
	}

	const column = schema.columns.find(
		(candidate) => candidate.name.toLowerCase() === key.toLowerCase(),
	);
	if (!column) {
		issues.push({
			code: 'query-column',
			message: { key: 'query.columnUnknown', params: { key } },
			severity: 'warning',
			tag: schema.tag,
			column: key,
		});
		return null;
	}

	return {
		type: 'condition',
		condition: {
			kind: 'column',
			value,
			negated,
			columnIndex: column.index,
			columnName: column.name,
		},
	};
}

function parseGroupBy(
	rawValue: string,
	negated: boolean,
	schema: TagSchema,
	issues: OneLineIssue[],
): ParsedToken {
	if (negated) {
		issues.push({
			code: 'query-group-by',
			message: { key: 'query.groupByNegated' },
			severity: 'warning',
			tag: schema.tag,
		});
		return null;
	}
	const value = unquote(rawValue.trim());
	if (value.length === 0) {
		issues.push({
			code: 'query-group-by',
			message: { key: 'query.groupByNoValue' },
			severity: 'warning',
			tag: schema.tag,
		});
		return null;
	}
	if (value.toLowerCase() === 'source') {
		return { type: 'group', groupBy: 'source' };
	}
	const column = schema.columns.find(
		(candidate) => candidate.name.toLowerCase() === value.toLowerCase(),
	);
	if (!column) {
		issues.push({
			code: 'query-group-by',
			message: { key: 'query.groupByUnknown', params: { key: value } },
			severity: 'warning',
			tag: schema.tag,
			column: value,
		});
		return null;
	}
	return { type: 'group', groupBy: column.index };
}

function parseHideColumns(
	rawValue: string,
	negated: boolean,
	schema: TagSchema,
	issues: OneLineIssue[],
): ParsedToken {
	if (negated) {
		issues.push({
			code: 'query-hide-column',
			message: { key: 'query.hideColumnNegated' },
			severity: 'warning',
			tag: schema.tag,
		});
		return null;
	}
	const trimmed = rawValue.trim();
	const quoted =
		trimmed.length >= 2 &&
		trimmed.startsWith('"') &&
		trimmed.endsWith('"');
	const value = unquote(trimmed);
	const names = (quoted ? [value] : value.split(/[,，]/))
		.map((name) => name.trim())
		.filter((name) => name.length > 0);
	if (names.length === 0) {
		issues.push({
			code: 'query-hide-column',
			message: { key: 'query.hideColumnNoValue' },
			severity: 'warning',
			tag: schema.tag,
		});
		return null;
	}

	const indexes = new Set<number>();
	for (const name of names) {
		const column = schema.columns.find(
			(candidate) => candidate.name.toLowerCase() === name.toLowerCase(),
		);
		if (!column) {
			issues.push({
				code: 'query-hide-column',
				message: { key: 'query.hideColumnUnknown', params: { key: name } },
				severity: 'warning',
				tag: schema.tag,
				column: name,
			});
			continue;
		}
		indexes.add(column.index);
	}
	if (indexes.size === 0) {
		return null;
	}
	return {
		type: 'hide',
		columnIndexes: [...indexes].sort((left, right) => left - right),
	};
}

function tokenize(input: string): string[] {
	const tokens: string[] = [];
	let current = '';
	let inQuote = false;
	let inWikilink = false;

	for (let index = 0; index < input.length; index += 1) {
		const char = input.charAt(index);
		if (inQuote) {
			current += char;
			if (char === '"') {
				inQuote = false;
			}
			continue;
		}
		if (inWikilink) {
			if (char === ']' && input.charAt(index + 1) === ']') {
				current += ']]';
				index += 1;
				inWikilink = false;
			} else {
				current += char;
			}
			continue;
		}
		if (char === '"') {
			inQuote = true;
			current += char;
			continue;
		}
		if (
			char === '[' &&
			input.charAt(index + 1) === '[' &&
			input.indexOf(']]', index + 2) !== -1
		) {
			inWikilink = true;
			current += '[[';
			index += 1;
			continue;
		}
		if (/\s/u.test(char)) {
			if (current.length > 0) {
				tokens.push(current);
				current = '';
			}
			continue;
		}
		current += char;
	}

	if (current.length > 0) {
		tokens.push(current);
	}
	return tokens;
}

function findSeparator(token: string): number {
	let inQuote = false;
	let inWikilink = false;
	for (let index = 0; index < token.length; index += 1) {
		const char = token.charAt(index);
		if (inQuote) {
			if (char === '"') {
				inQuote = false;
			}
			continue;
		}
		if (inWikilink) {
			if (char === ']' && token.charAt(index + 1) === ']') {
				inWikilink = false;
				index += 1;
			}
			continue;
		}
		if (char === '"') {
			inQuote = true;
			continue;
		}
		if (
			char === '[' &&
			token.charAt(index + 1) === '[' &&
			token.indexOf(']]', index + 2) !== -1
		) {
			inWikilink = true;
			index += 1;
			continue;
		}
		if (char === ':' || char === '：') {
			return index;
		}
	}
	return -1;
}

function unquote(value: string): string {
	const trimmed = value.trim();
	if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
		return trimmed.slice(1, -1);
	}
	return trimmed;
}

function parsePerPage(value: string): number | null {
	if (!/^[0-9]+$/.test(value)) {
		return null;
	}
	const parsed = Number.parseInt(value, 10);
	if (!Number.isFinite(parsed) || parsed < MIN_PER_PAGE) {
		return null;
	}
	return Math.min(MAX_PER_PAGE, parsed);
}

function clampPerPage(value: number): number {
	if (!Number.isFinite(value)) {
		return DEFAULT_PER_PAGE;
	}
	return Math.min(MAX_PER_PAGE, Math.max(MIN_PER_PAGE, Math.trunc(value)));
}

export function formatQueryConditions(query: OneLineQuery): string {
	const parts: string[] = [];
	for (const condition of query.conditions) {
		const prefix = condition.negated ? '-' : '';
		if (condition.kind === 'bare') {
			parts.push(`${prefix}${formatQueryValue(condition.value)}`);
		} else {
			const name = condition.columnName ?? '';
			parts.push(`${prefix}${name}:${formatQueryValue(condition.value)}`);
		}
	}
	return parts.join(' · ');
}

export function formatQueryTitle(query: OneLineQuery): string {
	const conditions = formatQueryConditions(query);
	return conditions.length > 0
		? `#${query.tag} · ${conditions}`
		: `#${query.tag}`;
}

function formatQueryValue(value: string): string {
	if (/^!?\[\[.*\]\]$/u.test(value)) {
		return value;
	}
	return /[\s·"]/u.test(value) ? `"${value}"` : value;
}
