import { describe, expect, it, vi } from 'vitest';

vi.mock('obsidian', async () => import('./test-utils/obsidian-mock'));

import {
	buildColumnPickerRows,
	columnPickerHeader,
	existingColumnKeys,
	getCommonColumns,
} from './common-columns';

describe('common columns', () => {
	it('defines the built-in common column tokens', () => {
		expect(getCommonColumns().map((column) => column.token)).toEqual([
			'📅Date',
			'🎪Activity',
			'🔖Category',
			'📍Place',
			'💰Price:right:sum',
			'👤Person',
			'📝Notes',
		]);
	});

	it('detects existing columns regardless of icon or modifiers', () => {
		const keys = existingColumnKeys(
			'🥟Dish | 💰Price:center | 📍Place:right | ✅Custom',
		);
		expect(keys.has('dish')).toBe(true);
		expect(keys.has('price')).toBe(true);
		expect(keys.has('place')).toBe(true);
		expect(keys.has('custom')).toBe(true);

		expect(existingColumnKeys('💰Price:right:sum｜👤Person')).toEqual(
			new Set(['price', 'person']),
		);
	});

	it('builds rows from current columns plus missing common columns', () => {
		const rows = buildColumnPickerRows(
			'🥟Dish | 📅Date | 💰Price:center',
		);
		expect(rows.map((row) => row.name)).toEqual([
			'Dish',
			'Date',
			'Price',
			'Activity',
			'Category',
			'Place',
			'Person',
			'Notes',
		]);
		expect(rows.map((row) => row.checked)).toEqual([
			true,
			true,
			true,
			false,
			false,
			false,
			false,
			false,
		]);
		expect(rows[2]).toMatchObject({
			icon: '💰',
			name: 'Price',
			align: 'center',
			summarize: false,
		});
		const missingPrice = buildColumnPickerRows('').find(
			(row) => row.name === 'Price',
		);
		expect(missingPrice).toMatchObject({
			align: 'right',
			summarize: true,
			checked: false,
		});
	});

	it('builds the header from checked rows with canonical modifiers', () => {
		const rows = buildColumnPickerRows(
			'📅Date:left | 💰Price:center:sum | 🥟Dish',
		);
		const date = rows.find((row) => row.name === 'Date');
		const price = rows.find((row) => row.name === 'Price');
		if (!date || !price) {
			throw new Error('expected rows not found');
		}
		date.align = 'right';
		date.summarize = true;
		price.align = 'left';
		price.summarize = false;
		expect(columnPickerHeader(rows)).toBe(
			'📅Date:right:sum | 💰Price | 🥟Dish',
		);
	});
});
