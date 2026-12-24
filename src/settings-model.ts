import { parseHeader } from './schema';
import { MAX_TRIGGER_LENGTH, triggerLength } from './constants';
import { splitFields, stripLinePrefixes, firstGrapheme } from './text';
import type {
	HeaderStyle,
	Message,
	OneLineSettings,
	ScopeMode,
	SourceColumn,
	SourceLabel,
	SourceStyle,
	TagProfile,
	TagSchema,
	TitleStyle,
	TotalStyle,
} from './types';

export const TITLE_STYLES: readonly TitleStyle[] = [
	'off',
	'chips',
	'inline',
	'two-line',
];

export function isTitleStyle(value: unknown): value is TitleStyle {
	return (
		typeof value === 'string' &&
		(TITLE_STYLES as readonly string[]).includes(value)
	);
}

export const HEADER_STYLES: readonly HeaderStyle[] = [
	'continuous',
	'segmented',
	'minimal',
	'plain',
];

export function isHeaderStyle(value: unknown): value is HeaderStyle {
	return (
		typeof value === 'string' &&
		(HEADER_STYLES as readonly string[]).includes(value)
	);
}

export const TOTAL_STYLES: readonly TotalStyle[] = ['normal', 'bold'];

export function isTotalStyle(value: unknown): value is TotalStyle {
	return (
		typeof value === 'string' &&
		(TOTAL_STYLES as readonly string[]).includes(value)
	);
}

export const SOURCE_STYLES: readonly SourceStyle[] = [
	'truncate',
	'wrap',
	'full',
];

export function isSourceStyle(value: unknown): value is SourceStyle {
	return (
		typeof value === 'string' &&
		(SOURCE_STYLES as readonly string[]).includes(value)
	);
}

export const SOURCE_COLUMNS: readonly SourceColumn[] = [
	'hidden',
	'first',
	'last',
];

export function isSourceColumn(value: unknown): value is SourceColumn {
	return (
		typeof value === 'string' &&
		(SOURCE_COLUMNS as readonly string[]).includes(value)
	);
}

export const SOURCE_LABELS: readonly SourceLabel[] = ['title', 'icon'];

export function isSourceLabel(value: unknown): value is SourceLabel {
	return (
		typeof value === 'string' &&
		(SOURCE_LABELS as readonly string[]).includes(value)
	);
}

export const SCOPE_MODES: readonly ScopeMode[] = ['all', 'include', 'exclude'];

export function isScopeMode(value: unknown): value is ScopeMode {
	return (
		typeof value === 'string' &&
		(SCOPE_MODES as readonly string[]).includes(value)
	);
}

const DEFAULT_PER_PAGE = 20;
const MIN_PER_PAGE = 1;
const MAX_PER_PAGE = 200;
export const ROWS_PER_PAGE_OPTIONS: readonly number[] = [
	10,
	20,
	30,
	50,
	100,
	200,
];

export function rowsPerPageOptions(current: number): number[] {
	return [...new Set([...ROWS_PER_PAGE_OPTIONS, clampRowsPerPage(current)])].sort(
		(a, b) => a - b,
	);
}
const TRIGGER_PATTERN = /^[\p{L}\p{N}_-]+$/u;
const INVALID_TAG_PATTERN = /[\s#|｜]/;
const SNIPPET_TAG_PATTERN = /^#([^\s|｜#]+)/;
const RESERVED_PREFIX_CHARS = new Set([
	'#',
	'|',
	'\\',
	'`',
	'*',
	'_',
	'~',
	'[',
	']',
	'<',
	'>',
	'$',
	'%',
	'^',
]);

export const CURSOR_MARKER = '${cursor}';

export const DEFAULT_SETTINGS: OneLineSettings = {
	version: 1,
	prefix: ';',
	autoExpand: true,
	hideCellIcons: false,
	titleStyle: 'chips',
	headerStyle: 'continuous',
	sourceColumn: 'first',
	sourceLabel: 'title',
	sourceHeader: '',
	sourceStyle: 'truncate',
	totalRowStyle: 'bold',
	groupEmptyLabel: '',
	groupRepeatLabel: '.',
	profiles: [],
	scanMode: 'all',
	scopeFolders: [],
	rowsPerPage: DEFAULT_PER_PAGE,
};

export const MAX_GROUP_LABEL_LENGTH = 20;

export function normalizeGroupLabel(value: unknown, fallback: string): string {
	if (typeof value !== 'string') {
		return fallback;
	}
	const trimmed = value.trim();
	if (trimmed.length === 0) {
		return fallback;
	}
	return Array.from(trimmed).slice(0, MAX_GROUP_LABEL_LENGTH).join('');
}

export interface ProfileValidation {
	errors: Message[];
	warnings: Message[];
}

export function normalizeSettings(data: unknown): OneLineSettings {
	const source = isRecord(data) ? data : {};
	const profiles = Array.isArray(source.profiles)
		? source.profiles.filter(isRecord).map((profile) => normalizeProfile(profile))
		: [];
	const seenIds = new Set<string>();
	for (const profile of profiles) {
		while (seenIds.has(profile.id)) {
			profile.id = createProfileId();
		}
		seenIds.add(profile.id);
	}
	const rawPrefix =
		typeof source.prefix === 'string' ? source.prefix.trim() : '';
	const prefixCandidate = firstGrapheme(rawPrefix);
	const prefix = isValidPrefix(prefixCandidate)
		? prefixCandidate
		: DEFAULT_SETTINGS.prefix;
	const autoExpand =
		typeof source.autoExpand === 'boolean'
			? source.autoExpand
			: DEFAULT_SETTINGS.autoExpand;
	const hideCellIcons =
		typeof source.hideCellIcons === 'boolean'
			? source.hideCellIcons
			: DEFAULT_SETTINGS.hideCellIcons;
	const showTableTitle = source.showTableTitle;
	const titleStyle: TitleStyle = isTitleStyle(source.titleStyle)
		? source.titleStyle
		: showTableTitle === false
			? 'off'
			: DEFAULT_SETTINGS.titleStyle;
	const headerStyle: HeaderStyle = isHeaderStyle(source.headerStyle)
		? source.headerStyle
		: DEFAULT_SETTINGS.headerStyle;
	const sourceStyle: SourceStyle = isSourceStyle(source.sourceStyle)
		? source.sourceStyle
		: DEFAULT_SETTINGS.sourceStyle;
	const sourceColumn: SourceColumn = isSourceColumn(source.sourceColumn)
		? source.sourceColumn
		: DEFAULT_SETTINGS.sourceColumn;
	const sourceLabel: SourceLabel = isSourceLabel(source.sourceLabel)
		? source.sourceLabel
		: DEFAULT_SETTINGS.sourceLabel;
	const sourceHeader =
		typeof source.sourceHeader === 'string'
			? source.sourceHeader.trim()
			: DEFAULT_SETTINGS.sourceHeader;
	const totalRowStyle: TotalStyle = isTotalStyle(source.totalRowStyle)
		? source.totalRowStyle
		: DEFAULT_SETTINGS.totalRowStyle;
	const groupEmptyLabel = normalizeGroupLabel(source.groupEmptyLabel, '');
	const groupRepeatLabel = normalizeGroupLabel(
		source.groupRepeatLabel,
		DEFAULT_SETTINGS.groupRepeatLabel,
	);
	const legacyInclude = normalizeFolders(source.includeFolders);
	const legacyExclude = normalizeFolders(source.excludeFolders);
	const scanMode: ScopeMode = isScopeMode(source.scanMode)
		? source.scanMode
		: legacyInclude.length > 0
			? 'include'
			: legacyExclude.length > 0
				? 'exclude'
				: 'all';
	const scopeFolders =
		source.scopeFolders !== undefined
			? normalizeFolders(source.scopeFolders)
			: scanMode === 'include'
				? legacyInclude
				: scanMode === 'exclude'
					? legacyExclude
					: [];
	const rowsPerPage =
		typeof source.rowsPerPage === 'number'
			? clampRowsPerPage(source.rowsPerPage)
			: DEFAULT_SETTINGS.rowsPerPage;
	return {
		version: 1,
		prefix,
		autoExpand,
		hideCellIcons,
		titleStyle,
		headerStyle,
		sourceColumn,
		sourceLabel,
		sourceHeader,
		sourceStyle,
		totalRowStyle,
		groupEmptyLabel,
		groupRepeatLabel,
		profiles,
		scanMode,
		scopeFolders,
		rowsPerPage,
	};
}

export function createProfileId(): string {
	if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
		return crypto.randomUUID();
	}
	return `profile-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function isValidPrefix(value: string): boolean {
	if (value.length === 0) {
		return false;
	}
	const char = firstGrapheme(value);
	if (char.length === 0 || char !== value) {
		return false;
	}
	if (/\s/u.test(char)) {
		return false;
	}
	if (/[\p{L}\p{N}\p{C}]/u.test(char)) {
		return false;
	}
	return !RESERVED_PREFIX_CHARS.has(char);
}

export function validatePrefix(
	prefix: string,
	profiles: readonly TagProfile[],
): Message | null {
	if (prefix.length === 0) {
		return { key: 'settings.prefix.empty' };
	}
	if (!isValidPrefix(prefix)) {
		return { key: 'settings.prefix.invalid' };
	}
	const lower = prefix.toLowerCase();
	for (const profile of profiles) {
		const trigger = (profile.trigger ?? '').trim();
		if (trigger.length > 0 && trigger.toLowerCase().includes(lower)) {
			return { key: 'settings.prefix.inTrigger', params: { trigger } };
		}
	}
	return null;
}

export function clampRowsPerPage(value: number): number {
	if (!Number.isFinite(value)) {
		return DEFAULT_SETTINGS.rowsPerPage;
	}
	return Math.min(MAX_PER_PAGE, Math.max(MIN_PER_PAGE, Math.trunc(value)));
}

export function generateSnippetFromHeader(header: string): string | null {
	const parsed = parseHeader(header);
	if (!parsed.schema) {
		return null;
	}
	const columns = parsed.schema.columns.map((column, index) =>
		index === 0 ? `${column.icon}${CURSOR_MARKER}` : column.icon,
	);
	return [`#${parsed.schema.tag}`, ...columns].join(' | ');
}

const RECORD_TAG_PREFIX = /^#[^\s|｜]+\s*[|｜][ \t]*/u;

export function stripRecordTag(value: string): string {
	const trimmed = value.trimStart();
	const match = RECORD_TAG_PREFIX.exec(trimmed);
	return match ? trimmed.slice(match[0].length) : trimmed;
}

export function buildProfileValue(tag: string, fields: string): string {
	const rest = stripRecordTag(fields);
	const normalizedTag = tag.trim();
	if (rest.length === 0 || normalizedTag.length === 0) {
		return '';
	}
	return `#${normalizedTag} | ${rest}`;
}

export function validateProfile(
	profile: TagProfile,
	profiles: readonly TagProfile[],
	prefix: string,
): ProfileValidation {
	const errors: Message[] = [];
	const warnings: Message[] = [];
	const tag = profile.tag.trim();
	const header = profile.header.trim();
	const trigger = (profile.trigger ?? '').trim();
	const snippet = profile.snippet ?? '';
	const others = profiles.filter((candidate) => candidate.id !== profile.id);

	if (tag.length === 0) {
		errors.push({ key: 'validation.tagRequired' });
	} else if (INVALID_TAG_PATTERN.test(tag)) {
		errors.push({ key: 'validation.tagInvalid' });
	}

	if (
		tag.length > 0 &&
		others.some(
			(candidate) => candidate.tag.toLowerCase() === tag.toLowerCase(),
		)
	) {
		errors.push({ key: 'validation.tagDuplicate', params: { tag } });
	}

	let headerSchema: TagSchema | null = null;
	if (header.length === 0) {
		errors.push({ key: 'validation.headerRequired' });
	} else {
		const parsed = parseHeader(header);
		headerSchema = parsed.schema;
		if (!parsed.schema) {
			for (const issue of parsed.issues) {
				errors.push(issue.message);
			}
		} else if (
			tag.length > 0 &&
			parsed.schema.tag.toLowerCase() !== tag.toLowerCase()
		) {
			errors.push({
				key: 'validation.headerTagMismatch',
				params: { headerTag: parsed.schema.tag, tag },
			});
		}
	}

	if (trigger.length === 0) {
		errors.push({ key: 'validation.triggerRequired' });
	} else {
		if (triggerLength(trigger) > MAX_TRIGGER_LENGTH) {
			errors.push({
				key: 'validation.triggerTooLong',
				params: { max: MAX_TRIGGER_LENGTH },
			});
		}
		if (!TRIGGER_PATTERN.test(trigger)) {
			errors.push({ key: 'validation.triggerChars' });
		}
		if (prefix.length > 0 && trigger.toLowerCase().includes(prefix.toLowerCase())) {
			errors.push({
				key: 'validation.triggerPrefix',
				params: { prefix },
			});
		}
		if (
			others.some(
				(candidate) =>
					(candidate.trigger ?? '').toLowerCase() === trigger.toLowerCase(),
			)
		) {
			errors.push({
				key: 'validation.triggerDuplicate',
				params: { trigger },
			});
		}
	}

	if (snippet.trim().length === 0) {
		errors.push({ key: 'validation.snippetRequired' });
	}

	if (countOccurrences(snippet, CURSOR_MARKER) > 1) {
		errors.push({ key: 'validation.cursorMultiple' });
	}

	if (tag.length > 0 && snippet.trim().length > 0 && headerSchema) {
		const snippetInfo = parseSnippetRecord(snippet);
		if (snippetInfo) {
			if (snippetInfo.tag.toLowerCase() !== tag.toLowerCase()) {
				warnings.push({
					key: 'validation.snippetTagMismatch',
					params: { snippetTag: snippetInfo.tag, tag },
				});
			} else if (snippetInfo.columns !== headerSchema.columns.length) {
				warnings.push({
					key: 'validation.snippetColumns',
					params: {
						fields: snippetInfo.columns,
						columns: headerSchema.columns.length,
					},
				});
			}
		}
	}

	return { errors, warnings };
}

function normalizeProfile(profile: Record<string, unknown>): TagProfile {
	return {
		id:
			typeof profile.id === 'string' && profile.id.length > 0
				? profile.id
				: createProfileId(),
		tag: typeof profile.tag === 'string' ? profile.tag.trim() : '',
		header: typeof profile.header === 'string' ? profile.header : '',
		trigger:
			typeof profile.trigger === 'string' && profile.trigger.length > 0
				? profile.trigger
				: undefined,
		snippet:
			typeof profile.snippet === 'string' && profile.snippet.length > 0
				? profile.snippet
				: undefined,
	};
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

function normalizeFolders(value: unknown): string[] {
	if (!Array.isArray(value)) {
		return [];
	}
	const seen = new Set<string>();
	const folders: string[] = [];
	for (const item of value) {
		if (typeof item !== 'string') {
			continue;
		}
		const normalized = item
			.trim()
			.replace(/\\/g, '/')
			.replace(/^\/+/, '')
			.replace(/\/+$/, '');
		if (normalized.length === 0) {
			continue;
		}
		const key = normalized.toLowerCase();
		if (seen.has(key)) {
			continue;
		}
		seen.add(key);
		folders.push(normalized);
	}
	return folders;
}

function countOccurrences(text: string, search: string): number {
	if (search.length === 0) {
		return 0;
	}
	let count = 0;
	let index = 0;
	while (index < text.length) {
		const found = text.indexOf(search, index);
		if (found === -1) {
			break;
		}
		count += 1;
		index = found + search.length;
	}
	return count;
}

function parseSnippetRecord(
	snippet: string,
): { tag: string; columns: number } | null {
	const lines = snippet.replace(/\r\n?/g, '\n').split('\n');
	let first = '';
	for (const line of lines) {
		if (line.trim().length > 0) {
			first = line;
			break;
		}
	}
	if (first.length === 0) {
		return null;
	}
	const line = stripLinePrefixes(first);
	const match = SNIPPET_TAG_PATTERN.exec(line);
	if (!match) {
		return null;
	}
	const tag = match[1] ?? '';
	const rest = line.slice(match[0].length);
	const after = rest.replace(/^\s*/, '');
	const firstChar = after.charAt(0);
	if (firstChar !== '|' && firstChar !== '｜') {
		return null;
	}
	return { tag, columns: splitFields(after.slice(1)).length };
}
