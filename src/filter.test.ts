import { describe, expect, it } from 'vitest';
import { filterRecords, filterRecordsByText } from './filter';
import type {
	OneLineQuery,
	OneLineRecord,
	QueryCondition,
} from './types';

const records: OneLineRecord[] = [
	{
		sourcePath: 'r1.md',
		line: 1,
		tag: 'food',
		cells: ['Kolomee', 'Kuching', 'RM8', 'Alex, Mia', '3.5'],
		raw: '',
	},
	{
		sourcePath: 'r2.md',
		line: 1,
		tag: 'food',
		cells: ['Laksa', 'Kuching', 'RM8', 'Mia', '4'],
		raw: '',
	},
	{
		sourcePath: 'r3.md',
		line: 1,
		tag: 'food',
		cells: ['Chicken rice', 'Kuala Lumpur', 'RM12', 'Alex', '3'],
		raw: '',
	},
	{
		sourcePath: 'r4.md',
		line: 1,
		tag: 'sight',
		cells: ['Waterfront', 'Kuching'],
		raw: '',
	},
];

function column(
	index: number,
	value: string,
	negated = false,
): QueryCondition {
	return {
		kind: 'column',
		value,
		negated,
		columnIndex: index,
		columnName: null,
	};
}

function bare(value: string, negated = false): QueryCondition {
	return {
		kind: 'bare',
		value,
		negated,
		columnIndex: null,
		columnName: null,
	};
}

function query(
	conditions: QueryCondition[],
	tag = 'food',
): OneLineQuery {
	return {
		tag,
		conditions,
		perPage: 20,
		hiddenColumnIndexes: [],
		groupBy: null,
	};
}

function paths(result: OneLineRecord[]): string[] {
	return result.map((record) => record.sourcePath);
}

describe('filterRecords', () => {
	it('filters by tag when there are no conditions', () => {
		expect(paths(filterRecords(records, query([])))).toEqual([
			'r1.md',
			'r2.md',
			'r3.md',
		]);
	});

	it('matches a bare word in any cell', () => {
		expect(paths(filterRecords(records, query([bare('Kuching')])))).toEqual([
			'r1.md',
			'r2.md',
		]);
	});

	it('matches a specific column', () => {
		expect(
			paths(filterRecords(records, query([column(1, 'Kuching')]))),
		).toEqual(['r1.md', 'r2.md']);
	});

	it('ANDs different columns', () => {
		expect(
			paths(
				filterRecords(
					records,
					query([column(1, 'Kuching'), column(0, 'Laksa')]),
				),
			),
		).toEqual(['r2.md']);
	});

	it('ORs conditions on the same column', () => {
		expect(
			paths(
				filterRecords(
					records,
					query([column(1, 'Kuching'), column(1, 'Kuala Lumpur')]),
				),
			),
		).toEqual(['r1.md', 'r2.md', 'r3.md']);
	});

	it('ANDs multiple bare words', () => {
		expect(
			paths(filterRecords(records, query([bare('Alex'), bare('Kuching')]))),
		).toEqual(['r1.md']);
	});

	it('excludes negated column conditions', () => {
		expect(
			paths(filterRecords(records, query([column(1, 'Kuching', true)]))),
		).toEqual(['r3.md']);
	});

	it('excludes negated bare words', () => {
		expect(paths(filterRecords(records, query([bare('Kuching', true)])))).toEqual([
			'r3.md',
		]);
	});

	it('combines positive and negated conditions', () => {
		expect(
			paths(
				filterRecords(
					records,
					query([column(1, 'Kuching'), column(0, 'Laksa', true)]),
				),
			),
		).toEqual(['r1.md']);
	});

	it('matches case-insensitively', () => {
		expect(
			paths(filterRecords(records, query([column(1, 'kuching')]))),
		).toEqual(['r1.md', 'r2.md']);
	});

	it('returns records for another tag', () => {
		expect(paths(filterRecords(records, query([], 'sight')))).toEqual([
			'r4.md',
		]);
	});

	it('does not match missing cells', () => {
		const sparse: OneLineRecord[] = [
			{
				sourcePath: 'sparse.md',
				line: 1,
				tag: 'food',
				cells: [],
				raw: '',
			},
		];
		expect(
			paths(filterRecords(sparse, query([column(1, 'Kuching')]))),
		).toEqual([]);
	});
});

describe('filterRecordsByText', () => {
	it('returns all records for an empty search', () => {
		expect(paths(filterRecordsByText(records, '   '))).toEqual([
			'r1.md',
			'r2.md',
			'r3.md',
			'r4.md',
		]);
	});

	it('matches case-insensitively across cells', () => {
		expect(paths(filterRecordsByText(records, 'kuching'))).toEqual([
			'r1.md',
			'r2.md',
			'r4.md',
		]);
	});

	it('ANDs multiple whitespace-separated terms', () => {
		expect(paths(filterRecordsByText(records, 'Kuching Laksa'))).toEqual([
			'r2.md',
		]);
	});

	it('does not search the tag or source path', () => {
		expect(paths(filterRecordsByText(records, 'food'))).toEqual([]);
		expect(paths(filterRecordsByText(records, 'r1.md'))).toEqual([]);
	});

	it('does not match missing cells', () => {
		const sparse: OneLineRecord[] = [
			{
				sourcePath: 'sparse.md',
				line: 1,
				tag: 'food',
				cells: [],
				raw: '',
			},
		];
		expect(paths(filterRecordsByText(sparse, 'Kuching'))).toEqual([]);
	});
});
