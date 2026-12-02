import type {
	OneLineIssue,
	OneLineRecord,
	ParseRecordResult,
	TagSchema,
} from './types';
import { splitFields, stripLinePrefixes } from './text';

const TAG_PATTERN = /^#([^\s|｜#]+)/;

export function parseRecordLine(
	rawLine: string,
	sourcePath: string,
	lineNumber: number,
	schemas: ReadonlyMap<string, TagSchema>,
): ParseRecordResult {
	const issues: OneLineIssue[] = [];
	const line = stripLinePrefixes(rawLine);
	if (line.length === 0) {
		return { record: null, issues };
	}

	const tagMatch = TAG_PATTERN.exec(line);
	if (!tagMatch) {
		return { record: null, issues };
	}

	const rawTag = tagMatch[1] ?? '';
	const schema = schemas.get(rawTag.toLowerCase());
	if (!schema) {
		return { record: null, issues };
	}

	const rest = line.slice(tagMatch[0].length);
	const leading = rest.match(/^\s*/)?.[0] ?? '';
	const afterSpace = rest.slice(leading.length);
	const firstChar = afterSpace.charAt(0);
	if (firstChar !== '|' && firstChar !== '｜') {
		return { record: null, issues };
	}

	const rawCells = splitFields(afterSpace.slice(1));
	const expected = schema.columns.length;
	const actual = rawCells.length;
	const cells = rawCells.slice(0, expected);
	while (cells.length < expected) {
		cells.push('');
	}

	if (actual !== expected) {
		issues.push({
			code: 'column-mismatch',
			message: {
				key: 'parse.columnMismatch',
				params: { expected, actual },
			},
			severity: 'warning',
			sourcePath,
			line: lineNumber,
			tag: schema.tag,
			expected,
			actual,
		});
	}

	const record: OneLineRecord = {
		sourcePath,
		line: lineNumber,
		tag: schema.tag,
		cells,
		raw: rawLine,
	};

	return { record, issues };
}
