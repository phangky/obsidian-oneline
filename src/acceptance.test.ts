import { describe, expect, it } from 'vitest';
import { filterRecords } from './filter';
import { paginate } from './pagination';
import { parseQuery } from './query';
import { RecordIndex } from './record-index';
import { buildSchemaMap } from './schema';
import type { TagProfile } from './types';

const profile: TagProfile = {
	id: 'p1',
	tag: '美食',
	header: '#美食 | 🍜菜名 | 📍地点 | 🌆城市 | 💰价格 | 👤人物 | ⭐评分',
	trigger: '美食',
	snippet: '#美食 | 🍜',
};

const schemaResult = buildSchemaMap([profile]);
if (schemaResult.issues.length > 0) {
	throw new Error(schemaResult.issues.map((issue) => issue.message.key).join('; '));
}
const schemas = schemaResult.schemas;

const content = [
	'#美食 | 🍜哥罗面 | 📍古晋茶室 | 🌆古晋 | 💰RM8 | 👤[[小明]]，小雯 | ⭐⭐⭐🌗',
	'#美食 | 🍜叻沙 | 📍亚答街 | 🌆古晋 | 💰8 | 👤[[小雯]] | ⭐⭐⭐⭐',
	'#美食 | 🍜鸡饭 | 📍茨厂街 | 🌆吉隆坡 | 💰RM12 | 👤[[小明]] | ⭐⭐⭐',
].join('\n');

const index = new RecordIndex();
index.setSchemas(schemaResult);
index.indexFile('food.md', content);

function count(querySource: string): number {
	const result = parseQuery(querySource, schemas, 20);
	if (!result.query) {
		throw new Error(result.issues.map((issue) => issue.message.key).join('; '));
	}
	return filterRecords(index.getRecords(result.query.tag), result.query).length;
}

describe('spec acceptance', () => {
	it('matches the documented query examples', () => {
		expect(count('#美食')).toBe(3);
		expect(count('#美食 城市:古晋')).toBe(2);
		expect(count('#美食 人物:小明')).toBe(2);
		expect(count('#美食 城市:古晋 菜名:哥罗面')).toBe(1);
		expect(count('#美食 人物:小明 人物:小雯')).toBe(3);
		expect(count('#美食 古晋')).toBe(2);
		expect(count('#美食 城市:古晋 -菜名:椒麻鸡')).toBe(2);
	});

	it('paginates the filtered result', () => {
		const result = parseQuery('#美食', schemas, 2);
		if (!result.query) {
			throw new Error('expected a query');
		}
		const filtered = filterRecords(
			index.getRecords(result.query.tag),
			result.query,
		);
		const page = paginate(filtered, result.query.perPage, 1);
		expect(page.pageCount).toBe(2);
		expect(page.items).toHaveLength(1);
		expect(page.items.at(0)?.cells.at(0)).toBe('🍜鸡饭');
	});
});
