import { describe, expect, it } from 'vitest';
import { parseRecordLine } from './parser';
import type { TagSchema } from './types';

const foodSchema: TagSchema = {
	tag: 'food',
	header:
		'#food | 🍜Dish | 📍Place | 🌆City | 💰Price | 👤People | ⭐Rating',
	columns: [
		{ icon: '🍜', name: 'Dish', index: 0, align: 'left' },
		{ icon: '📍', name: 'Place', index: 1, align: 'left' },
		{ icon: '🌆', name: 'City', index: 2, align: 'left' },
		{ icon: '💰', name: 'Price', index: 3, align: 'left' },
		{ icon: '👤', name: 'People', index: 4, align: 'left' },
		{ icon: '⭐', name: 'Rating', index: 5, align: 'left' },
	],
};

const schemas = new Map<string, TagSchema>([['food', foodSchema]]);

function recordOf(line: string) {
	const result = parseRecordLine(line, 'notes/food.md', 7, schemas);
	if (!result.record) {
		throw new Error('expected a record');
	}
	return result.record;
}

describe('parseRecordLine', () => {
	it('parses a record and pads missing cells', () => {
		const result = parseRecordLine(
			'#food | 🍜Kolomee | 🌆Kuching',
			'notes/food.md',
			7,
			schemas,
		);
		expect(result.record?.cells).toEqual([
			'🍜Kolomee',
			'🌆Kuching',
			'',
			'',
			'',
			'',
		]);
		expect(result.issues.some((issue) => issue.code === 'column-mismatch')).toBe(
			true,
		);
	});

	it('truncates extra cells', () => {
		const result = parseRecordLine(
			'#food | a | b | c | d | e | f | g',
			'x.md',
			1,
			schemas,
		);
		expect(result.record?.cells).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
		expect(result.issues.some((issue) => issue.code === 'column-mismatch')).toBe(
			true,
		);
	});

	it('uses the configured tag casing', () => {
		const result = parseRecordLine('#FOOD | a', 'x.md', 1, schemas);
		expect(result.record?.tag).toBe('food');
	});

	it('handles list and quote prefixes', () => {
		expect(recordOf('- #food | a').cells.at(0)).toBe('a');
		expect(recordOf('> 1. #food | a').cells.at(0)).toBe('a');
	});

	it('handles full-width pipes', () => {
		expect(recordOf('#food｜a｜b').cells.slice(0, 2)).toEqual(['a', 'b']);
	});

	it('keeps wikilink aliases and escaped pipes', () => {
		const record = recordOf(
			'#food | [[Kuching Cafe|Cafe]] | a \\| b',
		);
		expect(record.cells.at(0)).toBe('[[Kuching Cafe|Cafe]]');
		expect(record.cells.at(1)).toBe('a | b');
	});

	it('ignores unknown tags and non-record lines', () => {
		expect(parseRecordLine('#sight | a', 'x.md', 1, schemas).record).toBeNull();
		expect(
			parseRecordLine('#food has no pipe', 'x.md', 1, schemas).record,
		).toBeNull();
		expect(parseRecordLine('food | a', 'x.md', 1, schemas).record).toBeNull();
	});

	it('preserves the source line', () => {
		const line = '#food | a';
		expect(recordOf(line).raw).toBe(line);
	});

	it('treats a trailing pipe as one empty cell', () => {
		const result = parseRecordLine('#food |', 'x.md', 1, schemas);
		expect(result.record?.cells).toEqual(['', '', '', '', '', '']);
		expect(result.issues.some((issue) => issue.code === 'column-mismatch')).toBe(
			true,
		);
	});
});
