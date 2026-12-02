import { describe, expect, it } from 'vitest';
import { en, normalizeLocale, translate } from './i18n-core';
import type { Locale, TranslationKey } from './i18n-core';

describe('normalizeLocale', () => {
	it('maps Simplified and Traditional Chinese variants', () => {
		expect(normalizeLocale('zh')).toBe('zh-CN');
		expect(normalizeLocale('zh-CN')).toBe('zh-CN');
		expect(normalizeLocale('zh-Hans')).toBe('zh-CN');
		expect(normalizeLocale('zh-TW')).toBe('zh-TW');
		expect(normalizeLocale('zh-HK')).toBe('zh-TW');
		expect(normalizeLocale('zh-Hant')).toBe('zh-TW');
	});

	it('falls back to English', () => {
		expect(normalizeLocale('en')).toBe('en');
		expect(normalizeLocale('fr')).toBe('en');
		expect(normalizeLocale('')).toBe('en');
	});

	it('normalizes casing and more Chinese variants', () => {
		expect(normalizeLocale('ZH-CN')).toBe('zh-CN');
		expect(normalizeLocale('zh-MO')).toBe('zh-TW');
		expect(normalizeLocale('zh-hant-hk')).toBe('zh-TW');
	});
});

describe('translate', () => {
	it('translates the three supported locales', () => {
		expect(translate('en', 'pagination.previous')).toBe('Previous');
		expect(translate('zh-CN', 'pagination.previous')).toBe('上一页');
		expect(translate('zh-TW', 'pagination.previous')).toBe('上一頁');
	});

	it('interpolates parameters', () => {
		expect(
			translate('en', 'pagination.pageOf', {
				page: 1,
				pages: 4,
				total: 10,
			}),
		).toBe('Page 1 / 4 (10 records)');
		expect(
			translate('zh-CN', 'pagination.pageOf', {
				page: 1,
				pages: 4,
				total: 10,
			}),
		).toBe('第 1 / 4 页（10 条记录）');
	});

	it('keeps unknown placeholders intact', () => {
		expect(translate('en', 'table.tagNotConfigured')).toBe(
			'Tag "#{{tag}}" is not configured.',
		);
	});

	it('uses the same placeholders in every locale', () => {
		const locales: Locale[] = ['en', 'zh-CN', 'zh-TW'];
		for (const key of Object.keys(en) as TranslationKey[]) {
			const expected = placeholders(en[key]);
			for (const locale of locales) {
				expect(placeholders(translate(locale, key)), `${locale}:${key}`).toEqual(
					expected,
				);
			}
		}
	});
});

function placeholders(value: string): string[] {
	return [...value.matchAll(/\{\{(\w+)\}\}/g)]
		.map((match) => match[1] ?? '')
		.sort();
}
