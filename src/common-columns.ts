import { t } from './i18n';
import type { TranslationKey } from './i18n-core';
import { splitIconAndName } from './text';
import type { ColumnAlignment } from './types';

export interface CommonColumn {
	id: string;
	key: string;
	token: string;
}

export interface ColumnPickerRow {
	key: string;
	icon: string;
	name: string;
	align: ColumnAlignment;
	summarize: boolean;
	checked: boolean;
}

const COMMON_COLUMN_DEFINITIONS: readonly {
	id: string;
	tokenKey: TranslationKey;
}[] = [
	{ id: 'date', tokenKey: 'commonColumns.column.date' },
	{ id: 'activity', tokenKey: 'commonColumns.column.activity' },
	{ id: 'category', tokenKey: 'commonColumns.column.category' },
	{ id: 'place', tokenKey: 'commonColumns.column.place' },
	{ id: 'price', tokenKey: 'commonColumns.column.price' },
	{ id: 'person', tokenKey: 'commonColumns.column.person' },
	{ id: 'notes', tokenKey: 'commonColumns.column.notes' },
];

const COLUMN_MODIFIER_PATTERN = /:(left|center|right|sum)$/iu;

export function getCommonColumns(): CommonColumn[] {
	return COMMON_COLUMN_DEFINITIONS.map((definition) => {
		const token = t(definition.tokenKey);
		return {
			id: definition.id,
			key: columnNameKey(token),
			token,
		};
	});
}

export function existingColumnKeys(header: string): Set<string> {
	const keys = new Set<string>();
	for (const segment of header.split(/[|｜]/u)) {
		const key = columnNameKey(segment);
		if (key.length > 0) {
			keys.add(key);
		}
	}
	return keys;
}

export function buildColumnPickerRows(
	header: string,
	commonColumns: readonly CommonColumn[] = getCommonColumns(),
): ColumnPickerRow[] {
	const rows: ColumnPickerRow[] = [];
	const existingKeys = new Set<string>();
	for (const segment of header.split(/[|｜]/u)) {
		const token = segment.trim();
		if (token.length === 0) {
			continue;
		}
		const parsed = parseColumnToken(token);
		const key = parsed.name.toLowerCase();
		rows.push({ key, ...parsed, checked: true });
		if (key.length > 0) {
			existingKeys.add(key);
		}
	}
	for (const column of commonColumns) {
		if (!existingKeys.has(column.key)) {
			const parsed = parseColumnToken(column.token);
			rows.push({
				key: column.key,
				...parsed,
				checked: false,
			});
		}
	}
	return rows;
}

export function columnPickerHeader(rows: readonly ColumnPickerRow[]): string {
	return rows
		.filter((row) => row.checked)
		.map(formatColumnToken)
		.join(' | ');
}

function parseColumnToken(value: string): {
	icon: string;
	name: string;
	align: ColumnAlignment;
	summarize: boolean;
} {
	const { icon, name: rawName } = splitIconAndName(value.trim());
	let base = rawName.trim();
	let align: ColumnAlignment = 'left';
	let summarize = false;
	while (true) {
		const match = COLUMN_MODIFIER_PATTERN.exec(base);
		if (!match) {
			break;
		}
		const modifier = (match[1] ?? '').toLowerCase();
		base = base.slice(0, match.index).trimEnd();
		if (modifier === 'sum') {
			summarize = true;
		} else {
			align = modifier as ColumnAlignment;
		}
	}
	return { icon, name: base, align, summarize };
}

function formatColumnToken(
	row: Pick<ColumnPickerRow, 'icon' | 'name' | 'align' | 'summarize'>,
): string {
	const alignment = row.align === 'left' ? '' : `:${row.align}`;
	const sum = row.summarize ? ':sum' : '';
	return `${row.icon}${row.name}${alignment}${sum}`;
}

function columnNameKey(value: string): string {
	return parseColumnToken(value).name.toLowerCase();
}
