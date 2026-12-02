import { formatQueryTitle } from './query';
import type { OneLineQuery, TagSchema, TitleStyle } from './types';

interface TitleCondition {
	icon: string;
	label: string;
	value: string;
	negated: boolean;
	bare: boolean;
}

const WIKILINK_PATTERN = /^\[\[([^\]|]+)(?:\|([^\]]+))?\]\]$/u;

export function renderTableTitle(
	container: HTMLElement,
	query: OneLineQuery,
	schema: TagSchema,
	style: TitleStyle,
): void {
	if (style === 'off') {
		return;
	}
	const title = container.createDiv({
		cls: `oneline-title oneline-title--${style}`,
	});
	title.setAttr('title', formatQueryTitle(query));

	if (style === 'two-line') {
		title.createDiv({
			cls: 'oneline-title-tag',
			text: `#${query.tag}`,
		});
		const conditions = titleConditions(query, schema);
		if (conditions.length > 0) {
			const filters = title.createDiv({ cls: 'oneline-title-filters' });
			conditions.forEach((condition, index) => {
				if (index > 0) {
					filters.createSpan({ text: ' · ' });
				}
				const prefix = compactPrefix(condition);
				if (prefix.length > 0) {
					filters.createSpan({ text: prefix });
				}
				const value = filters.createSpan({ cls: 'oneline-title-value' });
				renderValue(value, condition.value);
			});
		}
		return;
	}

	title.createSpan({
		cls: 'oneline-title-tag',
		text: `#${query.tag}`,
	});
	for (const condition of titleConditions(query, schema)) {
		if (style === 'chips') {
			renderChip(title, condition);
		} else {
			renderInline(title, condition);
		}
	}
}

function titleConditions(
	query: OneLineQuery,
	schema: TagSchema,
): TitleCondition[] {
	return query.conditions.map((condition) => {
		const column =
			condition.columnIndex === null
				? undefined
				: schema.columns[condition.columnIndex];
		return {
			icon: column?.icon ?? '',
			label: column?.name ?? condition.columnName ?? '',
			value: condition.value,
			negated: condition.negated,
			bare: condition.kind === 'bare',
		};
	});
}

function renderChip(container: HTMLElement, condition: TitleCondition): void {
	const chip = container.createSpan({
		cls: `oneline-title-chip${condition.negated ? ' is-negated' : ''}`,
	});
	let prefix = '';
	if (condition.negated) {
		prefix += '− ';
	}
	if (condition.bare) {
		prefix += `${condition.icon || '🔎'} `;
	} else if (condition.icon) {
		prefix += `${condition.icon} `;
	} else if (condition.label) {
		prefix += `${condition.label}: `;
	}
	if (prefix.length > 0) {
		chip.createSpan({ text: prefix });
	}
	const value = chip.createSpan({ cls: 'oneline-title-value' });
	renderValue(value, condition.value);
	chip.setAttr(
		'title',
		condition.label ? `${condition.label}: ${condition.value}` : condition.value,
	);
}

function renderInline(container: HTMLElement, condition: TitleCondition): void {
	container.createSpan({ cls: 'oneline-title-sep', text: '·' });
	const element = container.createSpan({ cls: 'oneline-title-condition' });
	if (condition.negated) {
		element.createSpan({ cls: 'oneline-title-negated', text: '− ' });
	}
	if (condition.bare) {
		element.createSpan({ cls: 'oneline-title-search', text: '🔎 ' });
	} else if (condition.label) {
		element.createSpan({
			cls: 'oneline-title-column',
			text: `${condition.label} `,
		});
	}
	const value = element.createSpan({ cls: 'oneline-title-value' });
	renderValue(value, condition.value);
}

function compactPrefix(condition: TitleCondition): string {
	const negation = condition.negated ? '-' : '';
	if (condition.bare) {
		return `${negation}`;
	}
	return condition.label ? `${negation}${condition.label}:` : negation;
}

function renderValue(container: HTMLElement, value: string): void {
	const match = WIKILINK_PATTERN.exec(value.trim());
	if (!match) {
		container.setText(value);
		return;
	}
	const target = match[1] ?? '';
	const alias = match[2];
	const text = alias ?? target.replace(/\.md$/iu, '');
	container.createEl('a', {
		cls: 'internal-link oneline-title-link',
		text,
		attr: {
			'data-href': target,
			href: target,
		},
	});
}
