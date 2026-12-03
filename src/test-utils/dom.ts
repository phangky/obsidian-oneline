interface ElementOptions {
	cls?: string | readonly string[];
	text?: string;
	attr?: Record<string, string>;
	type?: string;
	value?: string;
	href?: string;
	title?: string;
}

interface ElementCreator {
	createEl(tag: string, options?: ElementOptions): HTMLElement;
}

export function createHtmlElement(tag: string): HTMLElement {
	return document.createElementNS(
		'http://www.w3.org/1999/xhtml',
		tag,
	) as HTMLElement;
}

let installed = false;

export function installObsidianDom(): void {
	if (installed || typeof HTMLElement === 'undefined') {
		return;
	}
	installed = true;
	const proto = HTMLElement.prototype as unknown as Record<string, unknown>;

	proto.addClass = function (this: HTMLElement, ...classes: string[]) {
		for (const value of classes) {
			for (const cls of value.split(/\s+/)) {
				if (cls.length > 0) {
					this.classList.add(cls);
				}
			}
		}
	};
	proto.removeClass = function (this: HTMLElement, ...classes: string[]) {
		for (const value of classes) {
			for (const cls of value.split(/\s+/)) {
				if (cls.length > 0) {
					this.classList.remove(cls);
				}
			}
		}
	};
	proto.toggleClass = function (
		this: HTMLElement,
		cls: string,
		value?: boolean,
	) {
		this.classList.toggle(cls, value);
	};
	proto.empty = function (this: HTMLElement) {
		this.replaceChildren();
	};
	proto.setText = function (this: HTMLElement, text: string) {
		this.textContent = text;
	};
	proto.setAttr = function (
		this: HTMLElement,
		name: string,
		value: string | null,
	) {
		if (value === null) {
			this.removeAttribute(name);
		} else {
			this.setAttribute(name, value);
		}
	};
	proto.createEl = function (
		this: HTMLElement,
		tag: string,
		options: ElementOptions = {},
	) {
		const element = createHtmlElement(tag);
		if (options.cls) {
			const classes =
				typeof options.cls === 'string' ? [options.cls] : options.cls;
			for (const value of classes) {
				for (const cls of value.split(/\s+/)) {
					if (cls.length > 0) {
						element.classList.add(cls);
					}
				}
			}
		}
		if (options.text !== undefined) {
			element.textContent = options.text;
		}
		if (options.attr) {
			for (const [name, value] of Object.entries(options.attr)) {
				element.setAttribute(name, value);
			}
		}
		if (options.type !== undefined && 'type' in element) {
			(element as HTMLInputElement).type = options.type;
		}
		if (options.value !== undefined && 'value' in element) {
			(element as HTMLInputElement).value = options.value;
		}
		if (options.href !== undefined && element.tagName === 'A') {
			(element as HTMLAnchorElement).href = options.href;
		}
		if (options.title !== undefined) {
			element.title = options.title;
		}
		this.appendChild(element);
		return element;
	};
	proto.createDiv = function (
		this: HTMLElement,
		options: ElementOptions = {},
	) {
		return (this as unknown as ElementCreator).createEl('div', options);
	};
	proto.createSpan = function (
		this: HTMLElement,
		options: ElementOptions = {},
	) {
		return (this as unknown as ElementCreator).createEl('span', options);
	};

	if (typeof Range !== 'undefined') {
		const rect = {
			x: 0,
			y: 0,
			width: 0,
			height: 0,
			top: 0,
			right: 0,
			bottom: 0,
			left: 0,
			toJSON: () => ({}),
		};
		const rects: DOMRect[] = [];
		const rectList = {
			length: 0,
			item: () => null,
			[Symbol.iterator]: () => rects[Symbol.iterator](),
		};
		Range.prototype.getClientRects = () => rectList;
		Range.prototype.getBoundingClientRect = () => rect as unknown as DOMRect;
	}
}
