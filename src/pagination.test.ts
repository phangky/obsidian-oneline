import { describe, expect, it } from 'vitest';
import { paginate } from './pagination';

function range(count: number): number[] {
	const items: number[] = [];
	for (let index = 0; index < count; index += 1) {
		items.push(index);
	}
	return items;
}

describe('paginate', () => {
	it('returns everything on one page', () => {
		const result = paginate([1, 2, 3], 20, 0);
		expect(result.items).toEqual([1, 2, 3]);
		expect(result.page).toBe(0);
		expect(result.pageCount).toBe(1);
		expect(result.total).toBe(3);
		expect(result.perPage).toBe(20);
	});

	it('slices pages', () => {
		const items = range(25);
		expect(paginate(items, 10, 0).items).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
		expect(paginate(items, 10, 1).items).toEqual([
			10, 11, 12, 13, 14, 15, 16, 17, 18, 19,
		]);
		expect(paginate(items, 10, 2).items).toEqual([20, 21, 22, 23, 24]);
		expect(paginate(items, 10, 2).pageCount).toBe(3);
	});

	it('clamps the page and page size', () => {
		const items = [1, 2, 3];
		expect(paginate(items, 0, 0).perPage).toBe(1);
		expect(paginate(items, 999, 0).perPage).toBe(200);
		expect(paginate(items, 1, 99).page).toBe(2);
		expect(paginate(items, 1, -5).page).toBe(0);
	});

	it('handles empty input', () => {
		const result = paginate([], 20, 5);
		expect(result.items).toEqual([]);
		expect(result.page).toBe(0);
		expect(result.pageCount).toBe(1);
		expect(result.total).toBe(0);
	});

	it('falls back to 20 for invalid page sizes', () => {
		expect(paginate([1, 2, 3], Number.NaN, 0).perPage).toBe(20);
	});
});
