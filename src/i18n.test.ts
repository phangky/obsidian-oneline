import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('obsidian', async () => import('./test-utils/obsidian-mock'));

import { moment } from 'obsidian';
import { setAppLanguage } from './test-utils/obsidian-mock';

beforeEach(() => {
	vi.resetModules();
	moment.locale('en');
	setAppLanguage(null);
});

describe('getLocale', () => {
	it('maps the current moment locale', async () => {
		moment.locale('zh-cn');
		const { getLocale } = await import('./i18n');
		expect(getLocale()).toBe('zh-CN');
	});

	it('prefers the Obsidian app language over moment', async () => {
		moment.locale('en');
		setAppLanguage('zh-cn');
		const { getLocale } = await import('./i18n');
		expect(getLocale()).toBe('zh-CN');
	});

	it('caches the locale for the lifetime of the module', async () => {
		moment.locale('zh-tw');
		const { getLocale } = await import('./i18n');
		expect(getLocale()).toBe('zh-TW');
		moment.locale('fr');
		expect(getLocale()).toBe('zh-TW');
	});

	it('falls back to English for unsupported locales', async () => {
		moment.locale('fr');
		const { getLocale } = await import('./i18n');
		expect(getLocale()).toBe('en');
	});
});

describe('t', () => {
	it('reads the current locale and interpolates params', async () => {
		moment.locale('zh-cn');
		const { t } = await import('./i18n');
		expect(
			t('pagination.pageOf', { page: 1, pages: 4, total: 10 }),
		).toBe('第 1 / 4 页（10 条记录）');
	});
});
