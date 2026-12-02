import { MarkdownRenderer, MarkdownRenderChild } from 'obsidian';
import type OneLinePlugin from './main';
import { filterRecords } from './filter';
import { t } from './i18n';
import { paginate } from './pagination';
import type { PageSlice } from './pagination';
import { parseQuery } from './query';
import { stripColumnIcon } from './text';
import { renderTableTitle } from './title';
import type {
	ColumnDef,
	OneLineIssue,
	OneLineQuery,
	OneLineRecord,
} from './types';

const MAX_WARNINGS = 5;

export class OneLineBlock extends MarkdownRenderChild {
	private readonly plugin: OneLinePlugin;
	private readonly source: string;
	private currentPage = 0;
	private unsubscribe: (() => void) | null = null;
	private contentComponent: MarkdownRenderChild | null = null;
	private renderGeneration = 0;

	constructor(containerEl: HTMLElement, plugin: OneLinePlugin, source: string) {
		super(containerEl);
		this.plugin = plugin;
		this.source = source;
	}

	onload(): void {
		this.containerEl.addClass('oneline-container');
		this.registerDomEvent(this.containerEl, 'click', (event) => {
			this.handleClick(event);
		});
		this.unsubscribe = this.plugin.indexer.onChange(() => {
			void this.render();
		});
		void this.render();
	}

	onunload(): void {
		this.unsubscribe?.();
		this.unsubscribe = null;
		this.renderGeneration += 1;
		this.cleanupContent();
	}

	private async render(): Promise<void> {
		const generation = ++this.renderGeneration;
		this.cleanupContent();
		this.containerEl.empty();

		const schemas = this.plugin.indexer.getSchemas();
		const parsed = parseQuery(
			this.source,
			schemas,
			this.plugin.settings.rowsPerPage,
		);
		if (!parsed.query) {
			this.renderIssues(parsed.issues);
			this.renderEmpty(t('table.noQuery'));
			return;
		}

		const query = parsed.query;
		const schema = schemas.get(query.tag.toLowerCase());
		if (!schema) {
			this.renderIssues(parsed.issues);
			this.renderEmpty(t('table.tagNotConfigured', { tag: query.tag }));
			return;
		}

		renderTableTitle(
			this.containerEl,
			query,
			schema,
			this.plugin.settings.titleStyle,
		);

		const records = this.plugin.indexer.getIndex().getRecords(query.tag);
		const filtered = filterRecords(records, query);
		const page = paginate(filtered, query.perPage, this.currentPage);
		this.currentPage = page.page;

		this.renderIssues(this.collectIssues(parsed.issues, query));

		if (filtered.length === 0 && this.plugin.indexer.getStatus() === 'building') {
			this.renderEmpty(t('table.building'));
			return;
		}
		if (filtered.length === 0) {
			this.renderEmpty(t('table.empty'));
			return;
		}

		this.contentComponent = this.addChild(
			new MarkdownRenderChild(this.containerEl),
		);
		const contentComponent = this.contentComponent;

		const scroll = this.containerEl.createDiv({ cls: 'oneline-scroll' });
		const table = scroll.createEl('table', {
			cls: `oneline-table oneline-table--${this.plugin.settings.headerStyle}`,
		});
		const head = table.createEl('thead');
		const headRow = head.createEl('tr');
		const sourceVisible = this.plugin.settings.sourceColumn !== 'hidden';
		const sourceFirst = this.plugin.settings.sourceColumn === 'first';
		const sourceHeader = this.plugin.settings.sourceHeader.trim();
		const sourceLabel =
			sourceHeader.length > 0
				? sourceHeader
				: `🔗 ${t('table.source')}`;
		if (sourceVisible && sourceFirst) {
			headRow.createEl('th', { text: sourceLabel });
		}
		for (const column of schema.columns) {
			headRow.createEl('th', {
				cls: alignmentClass(column),
				text: columnLabel(column),
			});
		}
		if (sourceVisible && !sourceFirst) {
			headRow.createEl('th', { text: sourceLabel });
		}

		const body = table.createEl('tbody');
		for (const record of page.items) {
			if (generation !== this.renderGeneration) {
				return;
			}
			const row = body.createEl('tr');
			if (sourceVisible && sourceFirst) {
				this.createSourceCell(row, record);
			}

			for (const column of schema.columns) {
				const cell = row.createEl('td', { cls: alignmentClass(column) });
				const raw = record.cells[column.index] ?? '';
				const value = this.plugin.settings.hideCellIcons
					? stripColumnIcon(raw, column.icon)
					: raw;
				if (value.length === 0) {
					continue;
				}
				try {
					await MarkdownRenderer.render(
						this.plugin.app,
						value,
						cell,
						record.sourcePath,
						contentComponent,
					);
				} catch {
					cell.setText(value);
				}
				if (generation !== this.renderGeneration) {
					return;
				}
			}
			if (sourceVisible && !sourceFirst) {
				this.createSourceCell(row, record);
			}
		}

		this.renderPagination(page);
	}

	private createSourceCell(
		row: HTMLElement,
		record: OneLineRecord,
	): void {
		const label = this.plugin.settings.sourceLabel;
		const styleClass =
			label === 'title'
				? ` oneline-source-cell--${this.plugin.settings.sourceStyle}`
				: ' oneline-source-cell--icon';
		const cell = row.createEl('td', {
			cls: `oneline-source-cell${styleClass}`,
		});
		cell.createEl('a', {
			cls: 'oneline-source-link',
			text: label === 'icon' ? '🔗' : sourceTitle(record.sourcePath),
			attr: {
				href: '#',
				title: record.sourcePath,
				'aria-label': sourceTitle(record.sourcePath),
				'data-path': record.sourcePath,
				'data-line': String(record.line),
			},
		});
	}

	private collectIssues(
		queryIssues: OneLineIssue[],
		query: OneLineQuery,
	): OneLineIssue[] {
		const recordIssues = this.plugin.indexer
			.getIndex()
			.getIssuesForTag(query.tag);
		return [...queryIssues, ...recordIssues];
	}

	private renderIssues(issues: OneLineIssue[]): void {
		if (issues.length === 0) {
			return;
		}
		const box = this.containerEl.createDiv({ cls: 'oneline-warning' });
		const list = box.createEl('ul');
		for (const issue of issues.slice(0, MAX_WARNINGS)) {
			list.createEl('li', { text: formatIssue(issue) });
		}
		if (issues.length > MAX_WARNINGS) {
			list.createEl('li', {
				text: t('table.more', { count: issues.length - MAX_WARNINGS }),
			});
		}
	}

	private renderEmpty(message: string): void {
		this.containerEl.createDiv({ cls: 'oneline-empty', text: message });
	}

	private renderPagination(page: PageSlice<OneLineRecord>): void {
		if (page.pageCount <= 1) {
			return;
		}
		const bar = this.containerEl.createDiv({ cls: 'oneline-pagination' });
		const previous = bar.createEl('button', {
			cls: 'oneline-page-button',
			text: t('pagination.previous'),
		});
		previous.disabled = page.page <= 0;
		previous.addEventListener('click', () => {
			if (this.currentPage <= 0) {
				return;
			}
			this.currentPage -= 1;
			void this.render();
		});

		bar.createSpan({
			text: t('pagination.pageOf', {
				page: page.page + 1,
				pages: page.pageCount,
				total: page.total,
			}),
		});

		const next = bar.createEl('button', {
			cls: 'oneline-page-button',
			text: t('pagination.next'),
		});
		next.disabled = page.page >= page.pageCount - 1;
		next.addEventListener('click', () => {
			if (this.currentPage >= page.pageCount - 1) {
				return;
			}
			this.currentPage += 1;
			void this.render();
		});
	}

	private handleClick(event: MouseEvent): void {
		const target = event.target;
		if (!(target instanceof HTMLElement)) {
			return;
		}
		const link = target.closest<HTMLElement>('.oneline-source-link');
		if (!link) {
			return;
		}
		const path = link.dataset.path;
		const line = Number.parseInt(link.dataset.line ?? '', 10);
		if (!path || !Number.isFinite(line)) {
			return;
		}
		event.preventDefault();
		void this.plugin.openSource(path, line);
	}

	private cleanupContent(): void {
		const component = this.contentComponent;
		if (!component) {
			return;
		}
		this.contentComponent = null;
		component.unload();
		this.removeChild(component);
	}
}

function columnLabel(column: ColumnDef): string {
	return column.icon ? `${column.icon} ${column.name}` : column.name;
}

function alignmentClass(column: ColumnDef): string {
	return `oneline-align-${column.align}`;
}

function sourceTitle(path: string): string {
	return basename(path).replace(/\.md$/iu, '');
}

function basename(path: string): string {
	return path.split('/').pop() ?? path;
}

function formatIssue(issue: OneLineIssue): string {
	const location = issue.sourcePath
		? `${issue.sourcePath}${issue.line ? `:${issue.line}` : ''}: `
		: '';
	return `${location}${t(issue.message.key, issue.message.params)}`;
}
