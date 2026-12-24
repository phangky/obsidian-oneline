import { MarkdownRenderer, MarkdownRenderChild } from 'obsidian';
import type OneLinePlugin from './main';
import { filterRecords, filterRecordsByText } from './filter';
import { groupRecords } from './group';
import { t } from './i18n';
import { summarizeColumn } from './sum';
import type { ColumnSummary } from './sum';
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
	TagSchema,
} from './types';

const MAX_WARNINGS = 5;

export class OneLineBlock extends MarkdownRenderChild {
	private readonly plugin: OneLinePlugin;
	private readonly source: string;
	private currentPage = 0;
	private currentQuery: OneLineQuery | null = null;
	private currentSchema: TagSchema | null = null;
	private queryRecords: OneLineRecord[] = [];
	private resultCountEl: HTMLElement | null = null;
	private resultsEl: HTMLElement | null = null;
	private tableSearch = '';
	private searchTimer: number | null = null;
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
		this.clearSearchTimer();
		this.renderGeneration += 1;
		this.cleanupContent();
	}

	private async render(): Promise<void> {
		this.clearSearchTimer();
		this.cleanupContent();
		this.containerEl.empty();
		this.renderGeneration += 1;
		this.currentQuery = null;
		this.currentSchema = null;
		this.queryRecords = [];
		this.resultCountEl = null;
		this.resultsEl = null;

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
		this.queryRecords = filtered;
		this.currentQuery = query;
		this.currentSchema = schema;

		this.renderIssues(this.collectIssues(parsed.issues, query));

		if (filtered.length === 0 && this.plugin.indexer.getStatus() === 'building') {
			this.renderEmpty(t('table.building'));
			return;
		}
		if (filtered.length === 0) {
			this.renderEmpty(t('table.empty'));
			return;
		}

		this.renderSearchToolbar();
		this.resultsEl = this.containerEl.createDiv({ cls: 'oneline-results' });
		await this.renderResults();
	}

	private renderSearchToolbar(): void {
		const toolbar = this.containerEl.createDiv({
			cls: 'oneline-table-toolbar',
		});
		const count = toolbar.createSpan({
			cls: 'oneline-table-count',
		});
		count.setAttr('aria-live', 'polite');
		this.resultCountEl = count;
		const wrapper = toolbar.createDiv({
			cls: 'oneline-table-search-wrap',
		});
		const input = wrapper.createEl('input', {
			cls: 'oneline-table-search',
			attr: {
				type: 'text',
				placeholder: t('table.searchPlaceholder'),
				'aria-label': t('table.searchPlaceholder'),
			},
		});
		const clear = wrapper.createEl('button', {
			cls: 'oneline-table-search-clear',
			text: '×',
			attr: {
				type: 'button',
				'aria-label': t('table.clearSearch'),
				title: t('table.clearSearch'),
			},
		});
		input.value = this.tableSearch;
		input.spellcheck = false;
		clear.hidden = input.value.length === 0;
		const updateClear = (): void => {
			clear.hidden = input.value.length === 0;
		};
		input.addEventListener('input', () => {
			this.tableSearch = input.value;
			this.currentPage = 0;
			updateClear();
			this.scheduleSearchRender();
		});
		clear.addEventListener('click', () => {
			input.value = '';
			this.tableSearch = '';
			this.currentPage = 0;
			updateClear();
			this.clearSearchTimer();
			void this.renderResults();
			input.focus();
		});
	}

	private scheduleSearchRender(): void {
		this.clearSearchTimer();
		this.searchTimer = window.setTimeout(() => {
			this.searchTimer = null;
			void this.renderResults();
		}, 150);
	}

	private clearSearchTimer(): void {
		if (this.searchTimer !== null) {
			window.clearTimeout(this.searchTimer);
			this.searchTimer = null;
		}
	}

	private updateResultCount(shown: number, total: number): void {
		const element = this.resultCountEl;
		if (!element) {
			return;
		}
		const countText =
			this.tableSearch.trim().length > 0
				? t(total === 1 ? 'table.searchCountOne' : 'table.searchCount', {
						shown,
						total,
					})
				: t(total === 1 ? 'table.countOne' : 'table.count', {
						count: total,
					});
		const groupBy = this.currentQuery?.groupBy;
		if (groupBy === null || groupBy === undefined) {
			element.setText(countText);
			return;
		}
		const columnName =
			groupBy === 'source'
				? 'source'
				: this.currentSchema?.columns.find(
						(column) => column.index === groupBy,
					)?.name;
		element.setText(
			columnName
				? `${countText} · ${t('table.groupedBy', { column: columnName })}`
				: countText,
		);
	}

	private async renderResults(): Promise<void> {
		const query = this.currentQuery;
		const schema = this.currentSchema;
		const resultsEl = this.resultsEl;
		if (!query || !schema || !resultsEl) {
			return;
		}
		const generation = ++this.renderGeneration;
		this.cleanupContent();
		resultsEl.empty();

		const filtered = filterRecordsByText(this.queryRecords, this.tableSearch);
		const grouped = groupRecords(filtered, query.groupBy);
		const page = paginate(grouped, query.perPage, this.currentPage);
		this.currentPage = page.page;
		this.updateResultCount(filtered.length, this.queryRecords.length);

		if (filtered.length === 0) {
			resultsEl.createDiv({
				cls: 'oneline-empty',
				text: t('table.searchEmpty'),
			});
			return;
		}

		const groupBySource = query.groupBy === 'source';
		const sourceVisible =
			this.plugin.settings.sourceColumn !== 'hidden' || groupBySource;
		const sourceFirst =
			this.plugin.settings.sourceColumn === 'first' ||
			(groupBySource && this.plugin.settings.sourceColumn === 'hidden');
		const hiddenColumns = new Set(query.hiddenColumnIndexes);
		const visibleColumns = schema.columns.filter(
			(column) =>
				!hiddenColumns.has(column.index) || column.index === query.groupBy,
		);
		const emptyGroupLabel =
			this.plugin.settings.groupEmptyLabel.trim() ||
			t('table.emptyGroupDefault');
		const emptyGroupText = t('table.emptyGroup', { label: emptyGroupLabel });
		const repeatGroupText =
			this.plugin.settings.groupRepeatLabel.trim() || '.';
		const summaries = new Map<number, ColumnSummary>();
		const sumIssues: OneLineIssue[] = [];
		for (const column of visibleColumns) {
			if (
				column.summarize !== true ||
				column.index === query.groupBy
			) {
				continue;
			}
			const summary = summarizeColumn(filtered, column);
			summaries.set(column.index, summary);
			for (const ignored of summary.ignored) {
				sumIssues.push({
					code: 'sum-non-numeric',
					message: {
						key: 'sum.nonNumeric',
						params: { value: ignored.raw, column: column.name },
					},
					severity: 'warning',
					tag: query.tag,
					sourcePath: ignored.record.sourcePath,
					line: ignored.record.line,
					column: column.name,
				});
			}
		}
		if (sumIssues.length > 0) {
			this.renderIssues(sumIssues, resultsEl);
		}
		if (visibleColumns.length === 0 && !sourceVisible) {
			resultsEl.createDiv({
				cls: 'oneline-warning',
				text: t('table.noVisibleColumns'),
			});
			return;
		}

		this.contentComponent = this.addChild(new MarkdownRenderChild(resultsEl));
		const contentComponent = this.contentComponent;

		const scroll = resultsEl.createDiv({ cls: 'oneline-scroll' });
		const table = scroll.createEl('table', {
			cls: `oneline-table oneline-table--${this.plugin.settings.headerStyle}`,
		});
		const head = table.createEl('thead');
		const headRow = head.createEl('tr');
		const sourceHeader = this.plugin.settings.sourceHeader.trim();
		const sourceLabel =
			sourceHeader.length > 0
				? sourceHeader
				: `🔗 ${t('table.source')}`;
		if (sourceVisible && sourceFirst) {
			headRow.createEl('th', { text: sourceLabel });
		}
		for (const column of visibleColumns) {
			headRow.createEl('th', {
				cls: alignmentClass(column),
				text: columnLabel(column),
			});
		}
		if (sourceVisible && !sourceFirst) {
			headRow.createEl('th', { text: sourceLabel });
		}

		const body = table.createEl('tbody');
		for (const [rowIndex, item] of page.items.entries()) {
			if (generation !== this.renderGeneration) {
				return;
			}
			const record = item.record;
			const row = body.createEl('tr');
			const duplicateSource =
				groupBySource && rowIndex > 0 && !item.groupStart;
			const sourcePlaceholder = duplicateSource
				? repeatGroupText
				: undefined;
			if (sourceVisible && sourceFirst) {
				this.createSourceCell(
					row,
					record,
					sourcePlaceholder,
					groupBySource,
				);
			}

			for (const column of visibleColumns) {
				const cell = row.createEl('td', { cls: alignmentClass(column) });
				if (column.index === query.groupBy) {
					if (rowIndex > 0 && !item.groupStart) {
						cell.setText(repeatGroupText);
						continue;
					}
					const groupValue = this.plugin.settings.hideCellIcons
						? stripColumnIcon(item.groupValue, column.icon)
						: item.groupValue;
					if (groupValue.trim().length === 0) {
						cell.setText(emptyGroupText);
						continue;
					}
					try {
						await MarkdownRenderer.render(
							this.plugin.app,
							groupValue,
							cell,
							record.sourcePath,
							contentComponent,
						);
					} catch {
						cell.setText(groupValue);
					}
					if (generation !== this.renderGeneration) {
						return;
					}
					continue;
				}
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
				this.createSourceCell(
					row,
					record,
					sourcePlaceholder,
					groupBySource,
				);
			}
		}

		if (page.page === page.pageCount - 1 && summaries.size > 0) {
			await this.renderTotalRow(
				body,
				visibleColumns,
				sourceVisible,
				sourceFirst,
				summaries,
				contentComponent,
				generation,
			);
		}

		this.renderPagination(resultsEl, page);
	}

	private async renderTotalRow(
		body: HTMLElement,
		columns: readonly ColumnDef[],
		sourceVisible: boolean,
		sourceFirst: boolean,
		summaries: ReadonlyMap<number, ColumnSummary>,
		contentComponent: MarkdownRenderChild,
		generation: number,
	): Promise<void> {
		const label = t('table.total');
		const nonSumColumn = columns.find((column) => column.summarize !== true);
		const labelInSource = sourceVisible && nonSumColumn === undefined;
		const firstSumColumn = columns.find((column) => summaries.has(column.index));
		const inlineLabelColumnIndex =
			!sourceVisible && nonSumColumn === undefined
				? (firstSumColumn?.index ?? null)
				: null;
		const row = body.createEl('tr');
		const fillCell = async (
			cell: HTMLElement,
			text: string,
		): Promise<void> => {
			if (text.length === 0) {
				return;
			}
			if (this.plugin.settings.totalRowStyle !== 'bold') {
				cell.setText(text);
				return;
			}
			try {
				await MarkdownRenderer.render(
					this.plugin.app,
					`**${text}**`,
					cell,
					'',
					contentComponent,
				);
			} catch {
				cell.setText(text);
			}
		};
		const createSourceTotalCell = async (): Promise<void> => {
			const cell = row.createEl('td', { cls: 'oneline-source-cell' });
			if (labelInSource) {
				await fillCell(cell, label);
			}
		};
		if (sourceVisible && sourceFirst) {
			await createSourceTotalCell();
		}
		for (const column of columns) {
			const cell = row.createEl('td', { cls: alignmentClass(column) });
			const summary = summaries.get(column.index);
			let text = '';
			if (nonSumColumn?.index === column.index) {
				text = label;
			} else if (summary) {
				text =
					inlineLabelColumnIndex === column.index
						? `${label}: ${summary.display}`
						: summary.display;
			}
			await fillCell(cell, text);
			if (generation !== this.renderGeneration) {
				return;
			}
		}
		if (sourceVisible && !sourceFirst) {
			await createSourceTotalCell();
		}
	}

	private createSourceCell(
		row: HTMLElement,
		record: OneLineRecord,
		placeholder?: string,
		forceTitle = false,
	): void {
		if (placeholder !== undefined) {
			const cell = row.createEl('td', { cls: 'oneline-source-cell' });
			cell.setText(placeholder);
			return;
		}
		const label = forceTitle
			? 'title'
			: this.plugin.settings.sourceLabel;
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

	private renderIssues(
		issues: OneLineIssue[],
		containerEl: HTMLElement = this.containerEl,
	): void {
		if (issues.length === 0) {
			return;
		}
		const box = containerEl.createDiv({ cls: 'oneline-warning' });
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

	private renderPagination<T>(
		containerEl: HTMLElement,
		page: PageSlice<T>,
	): void {
		if (page.pageCount <= 1) {
			return;
		}
		const bar = containerEl.createDiv({ cls: 'oneline-pagination' });
		const previous = bar.createEl('button', {
			cls: 'oneline-page-button',
			text: t('pagination.previous'),
		});
		previous.disabled = page.page <= 0;
		previous.addEventListener('click', () => {
			if (this.currentPage <= 0) {
				return;
			}
			this.clearSearchTimer();
			this.currentPage -= 1;
			void this.renderResults();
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
			this.clearSearchTimer();
			this.currentPage += 1;
			void this.renderResults();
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
