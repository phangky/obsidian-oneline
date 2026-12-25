import { describe, expect, it } from 'vitest';
import { summarizeColumn } from './sum';
import type { ColumnDef, OneLineRecord } from './types';

const column: ColumnDef = {
	icon: '💰',
	name: 'Cost',
	index: 0,
	align: 'left',
	summarize: true,
};

function record(value: string, sourcePath = 'note.md', line = 1): OneLineRecord {
	return {
		sourcePath,
		line,
		tag: 'trip',
		cells: [value],
		raw: '',
	};
}

describe('summarizeColumn', () => {
	it('sums integers, decimals, and negative numbers', () => {
		const result = summarizeColumn(
			[
				record('1200'),
				record('80.5'),
				record('-0.5'),
				record('.25'),
			],
			column,
		);
		expect(result.display).toBe('1280.25');
		expect(result.hasNumeric).toBe(true);
		expect(result.ignored).toEqual([]);
	});

	it('follows the maximum decimal precision in the column', () => {
		expect(summarizeColumn([record('188')], column).display).toBe('188');
		expect(summarizeColumn([record('188.0')], column).display).toBe('188.0');
		expect(
			summarizeColumn([record('1.2'), record('2.30')], column).display,
		).toBe('3.50');
	});

	it('avoids floating point artifacts', () => {
		expect(
			summarizeColumn([record('0.1'), record('0.2')], column).display,
		).toBe('0.3');
		expect(
			summarizeColumn([record('1.20'), record('2.30')], column).display,
		).toBe('3.50');
	});

	it('preserves precision beyond two decimal places', () => {
		expect(
			summarizeColumn([record('1.234'), record('0.005')], column).display,
		).toBe('1.239');
		expect(
			summarizeColumn([record('1.200'), record('2.300')], column).display,
		).toBe('3.500');
	});

	it('strips the configured column icon before parsing', () => {
		expect(
			summarizeColumn([record('💰1200'), record('💰8.5')], column).display,
		).toBe('1208.5');
	});

	it('ignores empty cells and non-numeric values strictly', () => {
		const ignoredRecord = record('RM1200', 'notes/food.md', 5);
		const result = summarizeColumn(
			[
				record('1200'),
				record(''),
				ignoredRecord,
				record('$90'),
				record('1,200'),
			],
			column,
		);
		expect(result.display).toBe('1200');
		expect(result.hasNumeric).toBe(true);
		expect(result.ignored.map((item) => item.raw)).toEqual([
			'RM1200',
			'$90',
			'1,200',
		]);
		expect(result.ignored[0]?.record).toBe(ignoredRecord);
	});

	it('shows a dash when no numeric value can be parsed', () => {
		const result = summarizeColumn([record('RM1200'), record('')], column);
		expect(result.display).toBe('—');
		expect(result.hasNumeric).toBe(false);
		expect(result.ignored).toHaveLength(1);
	});
});
