// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { installObsidianDom } from './test-utils/dom';
import { renderTableTitle } from './title';
import type { OneLineQuery, TagSchema } from './types';

const schema: TagSchema = {
	tag: 'food',
	header: '#food | 🍜Dish | 📍Place',
	columns: [
		{ icon: '🍜', name: 'Dish', index: 0, align: 'left' },
		{ icon: '📍', name: 'Place', index: 1, align: 'left' },
	],
};

const query: OneLineQuery = {
	tag: 'food',
	conditions: [
		{
			kind: 'column',
			value: 'Laksa',
			negated: false,
			columnIndex: 0,
			columnName: 'Dish',
		},
		{
			kind: 'bare',
			value: 'Kuching',
			negated: true,
			columnIndex: null,
			columnName: null,
		},
	],
	perPage: 20,
	hiddenColumnIndexes: [],
	groupBy: null,
};

beforeEach(() => {
	installObsidianDom();
	document.body.empty();
});

describe('renderTableTitle', () => {
	it('renders nothing when the style is off', () => {
		const container = document.createElement('div');
		renderTableTitle(container, query, schema, 'off');
		expect(container.childElementCount).toBe(0);
	});

	it('renders chips with icons and negation', () => {
		const container = document.createElement('div');
		renderTableTitle(container, query, schema, 'chips');
		const title = container.querySelector('.oneline-title--chips');
		expect(title).not.toBeNull();
		expect(title?.getAttribute('title')).toBe('#food · Dish:Laksa · -Kuching');
		expect(container.querySelector('.oneline-title-tag')?.textContent).toBe(
			'#food',
		);
		const chips = [...container.querySelectorAll('.oneline-title-chip')];
		expect(chips.map((chip) => chip.textContent)).toEqual([
			'🍜 Laksa',
			'− 🔎 Kuching',
		]);
		expect(chips[1]?.classList.contains('is-negated')).toBe(true);
	});

	it('renders inline labels, values, and bare search', () => {
		const container = document.createElement('div');
		renderTableTitle(container, query, schema, 'inline');
		expect(container.querySelectorAll('.oneline-title-sep')).toHaveLength(2);
		expect(container.querySelector('.oneline-title-column')?.textContent).toBe(
			'Dish ',
		);
		expect(container.querySelector('.oneline-title-search')?.textContent).toBe(
			'🔎 ',
		);
		expect(container.querySelector('.oneline-title-negated')?.textContent).toBe(
			'− ',
		);
		expect(
			[...container.querySelectorAll('.oneline-title-value')].map(
				(value) => value.textContent,
			),
		).toEqual(['Laksa', 'Kuching']);
	});

	it('renders two-line titles and omits empty filters', () => {
		const container = document.createElement('div');
		renderTableTitle(container, query, schema, 'two-line');
		expect(container.querySelector('.oneline-title--two-line')).not.toBeNull();
		expect(container.querySelector('.oneline-title-tag')?.textContent).toBe(
			'#food',
		);
		expect(container.querySelector('.oneline-title-filters')?.textContent).toBe(
			'Dish:Laksa · -Kuching',
		);

		const empty = document.createElement('div');
		renderTableTitle(empty, { ...query, conditions: [] }, schema, 'two-line');
		expect(empty.querySelector('.oneline-title-filters')).toBeNull();
	});

	it('renders wikilink filter values as internal links', () => {
		const wikilinkQuery: OneLineQuery = {
			...query,
			conditions: [
				{
					kind: 'column',
					value: '[[Kuching 古晋]]',
					negated: false,
					columnIndex: 1,
					columnName: 'Place',
				},
			],
		};
		const container = document.createElement('div');
		renderTableTitle(container, wikilinkQuery, schema, 'chips');
		const link = container.querySelector<HTMLAnchorElement>(
			'a.internal-link.oneline-title-link',
		);
		expect(link?.textContent).toBe('Kuching 古晋');
		expect(link?.getAttribute('data-href')).toBe('Kuching 古晋');
		expect(link?.getAttribute('href')).toBe('Kuching 古晋');
		expect(container.querySelector('.oneline-title-chip')?.textContent).toBe(
			'📍 Kuching 古晋',
		);

		const aliasQuery: OneLineQuery = {
			...wikilinkQuery,
			conditions: [
				{
					...wikilinkQuery.conditions[0]!,
					value: '[[Kuching 古晋|古晋]]',
				},
			],
		};
		const alias = document.createElement('div');
		renderTableTitle(alias, aliasQuery, schema, 'inline');
		expect(
			alias.querySelector<HTMLAnchorElement>('a.internal-link')?.textContent,
		).toBe('古晋');
	});

	it('falls back to the column label when there is no icon', () => {
		const noIcon: TagSchema = {
			...schema,
			columns: [
				{ icon: '', name: 'Dish', index: 0, align: 'left' },
				{ icon: '', name: 'Place', index: 1, align: 'left' },
			],
		};
		const container = document.createElement('div');
		renderTableTitle(container, query, noIcon, 'chips');
		expect(
			[...container.querySelectorAll('.oneline-title-chip')].map(
				(chip) => chip.textContent,
			),
		).toEqual(['Dish: Laksa', '− 🔎 Kuching']);
	});
});
