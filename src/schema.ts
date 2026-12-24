import type {
	ColumnAlignment,
	ColumnDef,
	HeaderParseResult,
	OneLineIssue,
	SchemaMapResult,
	TagProfile,
	TagSchema,
} from './types';
import { MAX_TRIGGER_LENGTH, triggerLength } from './constants';
import { splitIconAndName } from './text';

const RESERVED_COLUMN_NAMES = new Set([
	'per-page',
	'sort',
	'limit',
	'hide-column',
	'group-by',
	'source',
]);
const COLUMN_WHITESPACE = /[\s\u3000]/u;
const INVALID_COLUMN_CHARS = /[\s:：|｜]/;
const TAG_NAME_PATTERN = /^#([^\s|｜#]+)$/;
const COLUMN_MODIFIER_PATTERN = /:(left|center|right|sum)$/iu;

function parseColumnModifiers(name: string): {
	name: string;
	align: ColumnAlignment;
	summarize: boolean;
} {
	let base = name;
	let align: ColumnAlignment = 'left';
	let summarize = false;
	while (true) {
		const match = COLUMN_MODIFIER_PATTERN.exec(base);
		if (!match) {
			break;
		}
		const modifier = (match[1] ?? '').toLowerCase();
		base = base.slice(0, match.index);
		if (modifier === 'sum') {
			summarize = true;
		} else {
			align = modifier as ColumnAlignment;
		}
	}
	return { name: base, align, summarize };
}

export function parseHeader(header: string): HeaderParseResult {	const issues: OneLineIssue[] = [];
	const trimmed = header.trim();
	if (trimmed.length === 0) {
		return { schema: null, issues };
	}

	const segments = trimmed.split(/[|｜]/).map((segment) => segment.trim());
	const first = segments[0] ?? '';
	const tagMatch = TAG_NAME_PATTERN.exec(first);
	if (!tagMatch) {
		issues.push({
			code: 'header-tag',
			message: { key: 'schema.headerTag' },
			severity: 'error',
		});
		return { schema: null, issues };
	}

	const tag = tagMatch[1] ?? '';
	const rawColumns = segments.slice(1);
	if (rawColumns.length === 0) {
		issues.push({
			code: 'header-columns',
			message: { key: 'schema.headerColumns' },
			severity: 'error',
			tag,
		});
		return { schema: null, issues };
	}

	const columns: ColumnDef[] = [];
	const seen = new Map<string, number>();
	for (let index = 0; index < rawColumns.length; index += 1) {
		const raw = rawColumns[index] ?? '';
		const columnNumber = index + 1;
		if (raw.length === 0) {
			issues.push({
				code: 'column-empty',
				message: { key: 'schema.columnEmpty', params: { column: columnNumber } },
				severity: 'error',
				tag,
			});
			continue;
		}

		const { icon, name: rawName } = splitIconAndName(raw);
		const { name, align, summarize } = parseColumnModifiers(rawName);
		if (name.length === 0) {
			issues.push({
				code: 'column-name',
				message: { key: 'schema.columnName', params: { column: columnNumber } },
				severity: 'error',
				tag,
			});
			continue;
		}

		if (COLUMN_WHITESPACE.test(name)) {
			issues.push({
				code: 'column-space',
				message: { key: 'schema.columnSpace', params: { name } },
				severity: 'error',
				tag,
				column: name,
			});
			continue;
		}

		if (INVALID_COLUMN_CHARS.test(name)) {
			issues.push({
				code: 'column-chars',
				message: { key: 'schema.columnChars', params: { name } },
				severity: 'error',
				tag,
				column: name,
			});
			continue;
		}

		const key = name.toLowerCase();
		if (RESERVED_COLUMN_NAMES.has(key)) {
			issues.push({
				code: 'column-reserved',
				message: { key: 'schema.columnReserved', params: { name } },
				severity: 'error',
				tag,
				column: name,
			});
			continue;
		}

		const duplicateIndex = seen.get(key);
		if (duplicateIndex !== undefined) {
			issues.push({
				code: 'column-duplicate',
				message: {
					key: 'schema.columnDuplicate',
					params: { name, column: duplicateIndex },
				},
				severity: 'error',
				tag,
				column: name,
			});
			continue;
		}

		seen.set(key, columnNumber);
		columns.push({
			icon,
			name,
			index,
			align,
			...(summarize ? { summarize: true } : {}),
		});
	}

	if (issues.length > 0) {
		return { schema: null, issues };
	}

	return {
		schema: { tag, header: trimmed, columns },
		issues,
	};
}

export function buildSchemaMap(profiles: readonly TagProfile[]): SchemaMapResult {
	const schemas = new Map<string, TagSchema>();
	const issues: OneLineIssue[] = [];
	const seenTags = new Set<string>();

	for (const profile of profiles) {
		const tag = profile.tag.trim();
		if (tag.length === 0) {
			issues.push({
				code: 'profile-tag',
				message: { key: 'schema.profileTag' },
				severity: 'error',
				profileId: profile.id,
			});
			continue;
		}

		const key = tag.toLowerCase();
		if (seenTags.has(key)) {
			issues.push({
				code: 'profile-duplicate',
				message: { key: 'schema.profileDuplicate', params: { tag } },
				severity: 'error',
				profileId: profile.id,
				tag,
			});
			continue;
		}
		seenTags.add(key);

		const header = profile.header.trim();
		const trigger = (profile.trigger ?? '').trim();
		const snippet = (profile.snippet ?? '').trim();
		let complete = true;
		if (header.length === 0) {
			issues.push({
				code: 'profile-header-required',
				message: { key: 'validation.headerRequired' },
				severity: 'error',
				profileId: profile.id,
				tag,
			});
			complete = false;
		}
		if (trigger.length === 0) {
			issues.push({
				code: 'profile-trigger-required',
				message: { key: 'validation.triggerRequired' },
				severity: 'error',
				profileId: profile.id,
				tag,
			});
			complete = false;
		} else if (triggerLength(trigger) > MAX_TRIGGER_LENGTH) {
			issues.push({
				code: 'profile-trigger-length',
				message: {
					key: 'validation.triggerTooLong',
					params: { max: MAX_TRIGGER_LENGTH },
				},
				severity: 'error',
				profileId: profile.id,
				tag,
			});
			complete = false;
		}
		if (snippet.length === 0) {
			issues.push({
				code: 'profile-snippet-required',
				message: { key: 'validation.snippetRequired' },
				severity: 'error',
				profileId: profile.id,
				tag,
			});
			complete = false;
		}
		if (header.length === 0) {
			continue;
		}

		const parsed = parseHeader(header);
		if (!parsed.schema) {
			for (const issue of parsed.issues) {
				issues.push({ ...issue, profileId: profile.id });
			}
			continue;
		}

		if (parsed.schema.tag.toLowerCase() !== key) {
			issues.push({
				code: 'profile-header-tag',
				message: {
					key: 'schema.profileHeaderTag',
					params: { headerTag: parsed.schema.tag, tag },
				},
				severity: 'error',
				profileId: profile.id,
				tag,
			});
			continue;
		}

		if (!complete) {
			continue;
		}

		schemas.set(key, { ...parsed.schema, tag });
	}

	return { schemas, issues };
}
