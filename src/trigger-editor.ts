import { EditorView, ViewPlugin } from '@codemirror/view';
import type { ViewUpdate } from '@codemirror/view';
import type { Extension } from '@codemirror/state';
import type OneLinePlugin from './main';
import { stripLinePrefixes } from './text';
import {
	findTriggerBefore,
	isDelimiterChar,
	isTriggerAllowed,
	prepareSnippet,
} from './trigger';
import type { TriggerTarget } from './trigger';

export function createTriggerExtension(plugin: OneLinePlugin): Extension {
	return ViewPlugin.fromClass(
		class {
			private readonly view: EditorView;
			private destroyed = false;

			constructor(view: EditorView) {
				this.view = view;
			}

			update(update: ViewUpdate): void {
				if (!update.docChanged || !plugin.settings.autoExpand) {
					return;
				}
				const isInput = update.transactions.some((transaction) =>
					transaction.isUserEvent('input'),
				);
				if (!isInput) {
					return;
				}
				const selection = update.state.selection.main;
				if (selection.from !== selection.to) {
					return;
				}
				const cursor = selection.head;
				const line = update.state.doc.lineAt(cursor);
				const ch = cursor - line.from;
				const before = line.text.slice(0, ch);

				if (ch > 0) {
					const delimiter = before.charAt(before.length - 1);
					if (isDelimiterChar(delimiter)) {
						const text = before.slice(0, -1);
						const target = findTriggerBefore(
							text,
							plugin.settings.profiles,
							plugin.settings.prefix,
						);
						if (target) {
							this.scheduleExpansion(
								update,
								line.from,
								line.number,
								line.text,
								target,
								cursor,
							);
							return;
						}
					}
					if (stripLinePrefixes(before).length === 0 && line.number > 1) {
						this.expandPreviousLine(update, line.number, cursor);
					}
					return;
				}

				if (line.number > 1) {
					this.expandPreviousLine(update, line.number, cursor);
				}
			}

			destroy(): void {
				this.destroyed = true;
			}

			private expandPreviousLine(
				update: ViewUpdate,
				lineNumber: number,
				cursor: number,
			): void {
				const previous = update.state.doc.line(lineNumber - 1);
				const target = findTriggerBefore(
					previous.text,
					plugin.settings.profiles,
					plugin.settings.prefix,
				);
				if (!target) {
					return;
				}
				this.scheduleExpansion(
					update,
					previous.from,
					previous.number,
					previous.text,
					target,
					cursor,
				);
			}

			private scheduleExpansion(
				update: ViewUpdate,
				lineFrom: number,
				lineNumber: number,
				lineText: string,
				target: TriggerTarget,
				expectedCursor: number,
			): void {
				const snippet = target.profile.snippet ?? '';
				if (snippet.trim().length === 0) {
					return;
				}
				const tokenText = `${plugin.settings.prefix}${(
					target.profile.trigger ?? ''
				).trim()}`;
				if (
					!isTriggerAllowed(
						update.state.doc.toString(),
						lineNumber,
						lineText,
						target.start,
						tokenText,
					)
				) {
					return;
				}
				const prepared = prepareSnippet(snippet);
				const from = lineFrom + target.start;
				const to = from + target.length;
				const anchor = from + prepared.cursorOffset;
				window.setTimeout(() => {
					if (this.destroyed) {
						return;
					}
					const current = this.view.state;
					if (current.selection.main.head !== expectedCursor) {
						return;
					}
					if (
						current.doc.sliceString(from, to).toLowerCase() !==
						tokenText.toLowerCase()
					) {
						return;
					}
					this.view.dispatch({
						changes: { from, to, insert: prepared.text },
						selection: { anchor },
						scrollIntoView: true,
					});
				}, 0);
			}
		},
	);
}
