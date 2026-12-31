import { createHtmlElement } from './dom';

export class TFile {
	path: string;
	name: string;
	basename: string;
	extension: string;

	constructor(path = '') {
		this.path = path;
		this.name = path.split('/').pop() ?? path;
		const dot = this.name.lastIndexOf('.');
		this.basename = dot === -1 ? this.name : this.name.slice(0, dot);
		this.extension = dot === -1 ? '' : this.name.slice(dot + 1);
	}
}

export class TFolder {
	path: string;
	name: string;

	constructor(path = '') {
		this.path = path;
		this.name = path.split('/').pop() ?? path;
	}
}

export class TAbstractFile {
	path = '';
	name = '';
}

export class MarkdownRenderChild {
	containerEl: HTMLElement;
	private children: unknown[] = [];

	constructor(containerEl: HTMLElement) {
		this.containerEl = containerEl;
	}

	addChild<T>(child: T): T {
		this.children.push(child);
		(child as { load?: () => void }).load?.();
		return child;
	}

	removeChild<T>(child: T): T {
		const index = this.children.indexOf(child);
		if (index >= 0) {
			this.children.splice(index, 1);
		}
		return child;
	}

	registerDomEvent(
		el: HTMLElement,
		type: string,
		callback: EventListenerOrEventListenerObject,
	): void {
		el.addEventListener(type, callback);
	}

	registerEvent(_ref: unknown): void {}

	load(): void {}

	unload(): void {
		(this as { onunload?: () => void }).onunload?.();
	}
}

export const MarkdownRenderer = {
	async render(
		_app: unknown,
		markdown: string,
		el: HTMLElement,
		_sourcePath: string,
		_component: unknown,
	): Promise<void> {
		el.textContent = markdown;
	},
};

export class Notice {
	message: string;
	duration?: number;

	constructor(message: string, duration?: number) {
		this.message = message;
		this.duration = duration;
	}
}

export class EditorSuggest {
	app: unknown;
	context: unknown = null;
	limit = 0;

	constructor(app: unknown) {
		this.app = app;
	}

	close(): void {}
}

export class Plugin {
	app: unknown;
	manifest = { id: 'oneline', version: '0.1.0' };

	constructor(app?: unknown) {
		this.app = app;
	}

	addCommand(): void {}
	addSettingTab(): void {}
	registerEditorExtension(): void {}
	registerEditorSuggest(): void {}
	registerEvent(): void {}
	register(): void {}
	registerMarkdownCodeBlockProcessor(): void {}

	async loadData(): Promise<unknown> {
		return null;
	}

	async saveData(): Promise<void> {}
}

export class MarkdownView {
	editor = {
		setCursor: (): void => {},
		scrollIntoView: (): void => {},
	};
}

export class PluginSettingTab {
	app: unknown;
	plugin: unknown;
	containerEl: HTMLElement;

	constructor(app: unknown, plugin: unknown) {
		this.app = app;
		this.plugin = plugin;
		this.containerEl = createHtmlElement('div');
	}

	display(): void {}
	hide(): void {}
}

export class Setting {
	readonly descEl: HTMLElement;
	readonly settingEl: HTMLElement;
	readonly controlEl: HTMLElement;

	constructor(private readonly containerEl: HTMLElement) {
		this.settingEl = containerEl;
		this.controlEl = containerEl;
		this.descEl = createHtmlElement('div');
		this.containerEl.appendChild(this.descEl);
	}

	private append(tag: string, text?: string): HTMLElement {
		const element = createHtmlElement(tag);
		if (text !== undefined) {
			element.textContent = text;
		}
		this.containerEl.appendChild(element);
		return element;
	}

	setName(name: string): this {
		this.append('div', name);
		return this;
	}

	setDesc(desc: string): this {
		this.descEl.textContent = desc;
		return this;
	}

	setHeading(): this {
		return this;
	}

	addText(callback: (component: unknown) => void): this {
		const input = this.append('input') as HTMLInputElement;
		const component = {
			inputEl: input,
			setValue: (value: string) => {
				input.value = value;
				return component;
			},
			setPlaceholder: (value: string) => {
				input.placeholder = value;
				return component;
			},
			onChange: (handler: (value: string) => void) => {
				input.addEventListener('input', () => handler(input.value));
				return component;
			},
		};
		callback(component);
		return this;
	}

	addTextArea(callback: (component: unknown) => void): this {
		const input = this.append('textarea') as HTMLTextAreaElement;
		const component = {
			inputEl: input,
			setValue: (value: string) => {
				input.value = value;
				return component;
			},
			onChange: (handler: (value: string) => void) => {
				input.addEventListener('input', () => handler(input.value));
				return component;
			},
		};
		callback(component);
		return this;
	}

	addDropdown(callback: (component: unknown) => void): this {
		const select = this.append('select') as HTMLSelectElement;
		const component = {
			addOption: (value: string, label: string) => {
				const option = createHtmlElement('option') as HTMLOptionElement;
				option.value = value;
				option.textContent = label;
				select.appendChild(option);
				return component;
			},
			setValue: (value: string) => {
				select.value = value;
				return component;
			},
			onChange: (handler: (value: string) => void) => {
				select.addEventListener('change', () => handler(select.value));
				return component;
			},
		};
		callback(component);
		return this;
	}

	addToggle(callback: (component: unknown) => void): this {
		const input = this.append('input') as HTMLInputElement;
		input.type = 'checkbox';
		const component = {
			setValue: (value: boolean) => {
				input.checked = value;
				return component;
			},
			onChange: (handler: (value: boolean) => void) => {
				input.addEventListener('change', () => handler(input.checked));
				return component;
			},
		};
		callback(component);
		return this;
	}

	addButton(callback: (component: unknown) => void): this {
		const button = this.append('button') as HTMLButtonElement;
		const component = {
			setButtonText: (text: string) => {
				button.textContent = text;
				return component;
			},
			setCta: () => component,
			setWarning: () => component,
			setDisabled: (disabled: boolean) => {
				button.disabled = disabled;
				return component;
			},
			onClick: (handler: () => void) => {
				button.addEventListener('click', handler);
				return component;
			},
		};
		callback(component);
		return this;
	}
}

export class Modal {
	app: unknown;
	contentEl: HTMLElement;
	titleEl: HTMLElement;

	constructor(app: unknown) {
		this.app = app;
		this.contentEl = createHtmlElement('div');
		this.titleEl = createHtmlElement('div');
	}

	open(): void {}
	close(): void {}
	onOpen(): void {}
	onClose(): void {}
}

export class FuzzySuggestModal<T> extends Modal {
	setPlaceholder(_value: string): void {}
	getItems(): T[] {
		return [];
	}
	getItemText(_item: T): string {
		return '';
	}
	onChooseItem(_item: T): void {}
}

export const moment = {
	_locale: 'en',
	locale(value?: string): string {
		if (value === undefined) {
			return this._locale;
		}
		this._locale = value;
		return value;
	},
};

let appLanguage: string | null = null;

export function getLanguage(): string {
	return appLanguage ?? moment.locale();
}

export function setAppLanguage(value: string | null): void {
	appLanguage = value;
}
