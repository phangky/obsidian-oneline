import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
	resolve: {
		alias: {
			obsidian: `${root}src/test-utils/obsidian-mock.ts`,
		},
	},
	test: {
		include: ['src/**/*.test.ts'],
		environment: 'node',
		passWithNoTests: true,
	},
});
