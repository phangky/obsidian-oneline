import type { TranslationKey } from './i18n-core';

export type IssueSeverity = 'error' | 'warning';

export type TitleStyle = 'off' | 'chips' | 'inline' | 'two-line';

export type HeaderStyle = 'continuous' | 'segmented' | 'minimal' | 'plain';

export type SourceStyle = 'truncate' | 'wrap' | 'full';

export type TotalStyle = 'normal' | 'bold';

export type SourceColumn = 'hidden' | 'first' | 'last';

export type SourceLabel = 'title' | 'icon';

export type ScopeMode = 'all' | 'include' | 'exclude';

export interface Message {
	key: TranslationKey;
	params?: Record<string, string | number>;
}

export interface OneLineIssue {
	code: string;
	message: Message;
	severity: IssueSeverity;
	profileId?: string;
	sourcePath?: string;
	line?: number;
	tag?: string;
	column?: string;
	expected?: number;
	actual?: number;
}

export type ColumnAlignment = 'left' | 'center' | 'right';

export interface ColumnDef {
	icon: string;
	name: string;
	index: number;
	align: ColumnAlignment;
	summarize?: boolean;
}

export interface TagSchema {
	tag: string;
	header: string;
	columns: ColumnDef[];
}

export interface TagProfile {
	id: string;
	tag: string;
	header: string;
	trigger?: string;
	snippet?: string;
}

export interface OneLineSettings {
	version: number;
	prefix: string;
	autoExpand: boolean;
	hideCellIcons: boolean;
	titleStyle: TitleStyle;
	headerStyle: HeaderStyle;
	sourceColumn: SourceColumn;
	sourceLabel: SourceLabel;
	sourceHeader: string;
	sourceStyle: SourceStyle;
	totalRowStyle: TotalStyle;
	groupEmptyLabel: string;
	groupRepeatLabel: string;
	profiles: TagProfile[];
	scanMode: ScopeMode;
	scopeFolders: string[];
	rowsPerPage: number;
}

export interface OneLineRecord {
	sourcePath: string;
	line: number;
	tag: string;
	cells: string[];
	raw: string;
}

export interface CandidateLine {
	line: number;
	text: string;
}

export interface HeaderParseResult {
	schema: TagSchema | null;
	issues: OneLineIssue[];
}

export interface SchemaMapResult {
	schemas: Map<string, TagSchema>;
	issues: OneLineIssue[];
}

export interface ParseRecordResult {
	record: OneLineRecord | null;
	issues: OneLineIssue[];
}

export type QueryConditionKind = 'bare' | 'column';

export interface QueryCondition {
	kind: QueryConditionKind;
	value: string;
	negated: boolean;
	columnIndex: number | null;
	columnName: string | null;
}

export type GroupByTarget = number | 'source';

export interface OneLineQuery {
	tag: string;
	conditions: QueryCondition[];
	perPage: number;
	hiddenColumnIndexes: number[];
	groupBy: GroupByTarget | null;
}

export interface QueryParseResult {
	query: OneLineQuery | null;
	issues: OneLineIssue[];
}
