import { describe, expect, it } from 'vitest';
import { groupRecords } from './group';
import type { OneLineRecord } from './types';

function record(id: string, date: string): OneLineRecord {
	return {
		sourcePath: `${id}.md`,
		line: 1,
		tag: 'trip',
		cells: [date, id],
		raw: '',
	};
}

describe('groupRecords', () => {
	it('groups by the selected column in first-seen order', () => {
		const records = [
			record('a', '2026-12-12'),
			record('b', '2026-12-13'),
			record('c', '2026-12-12'),
			record('d', '2026-12-13'),
		];
		const grouped = groupRecords(records, 0);
		expect(grouped.map((item) => item.record.sourcePath)).toEqual([
			'a.md',
			'c.md',
			'b.md',
			'd.md',
		]);
		expect(grouped.map((item) => item.groupStart)).toEqual([
			true,
			false,
			true,
			false,
		]);
		expect(grouped.map((item) => item.groupValue)).toEqual([
			'2026-12-12',
			'2026-12-12',
			'2026-12-13',
			'2026-12-13',
		]);
	});

	it('groups values case-insensitively and keeps the first display value', () => {
		const records = [
			record('a', 'Kuching'),
			record('b', 'kuching'),
			record('c', 'Serian'),
		];
		const grouped = groupRecords(records, 0);
		expect(grouped.map((item) => item.groupValue)).toEqual([
			'Kuching',
			'Kuching',
			'Serian',
		]);
		expect(grouped.map((item) => item.groupStart)).toEqual([true, false, true]);
	});

	it('groups empty values together', () => {
		const records = [record('a', ''), record('b', ' '), record('c', 'Date')];
		const grouped = groupRecords(records, 0);
		expect(grouped.map((item) => item.record.sourcePath)).toEqual([
			'a.md',
			'b.md',
			'c.md',
		]);
		expect(grouped.map((item) => item.groupValue)).toEqual(['', '', 'Date']);
		expect(grouped.map((item) => item.groupStart)).toEqual([true, false, true]);
	});

	it('keeps the original order when grouping is disabled', () => {
		const records = [record('a', 'x'), record('b', 'y')];
		expect(groupRecords(records, null).map((item) => item.record)).toEqual(
			records,
		);
	});

	it('groups by source path without merging equal filenames', () => {
		const records: OneLineRecord[] = [
			{
				sourcePath: 'Trips/One.md',
				line: 1,
				tag: 'trip',
				cells: ['a'],
				raw: '',
			},
			{
				sourcePath: 'Daily/One.md',
				line: 1,
				tag: 'trip',
				cells: ['b'],
				raw: '',
			},
			{
				sourcePath: 'Trips/One.md',
				line: 2,
				tag: 'trip',
				cells: ['c'],
				raw: '',
			},
		];
		const grouped = groupRecords(records, 'source');
		expect(grouped.map((item) => item.record.cells[0])).toEqual([
			'a',
			'c',
			'b',
		]);
		expect(grouped.map((item) => item.groupStart)).toEqual([true, false, true]);
		expect(grouped.map((item) => item.groupValue)).toEqual([
			'Trips/One.md',
			'Trips/One.md',
			'Daily/One.md',
		]);
	});
});
