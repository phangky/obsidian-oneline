import { FuzzySuggestModal, TFolder } from 'obsidian';
import type { App } from 'obsidian';
import { t } from '../i18n';

export class FolderPickerModal extends FuzzySuggestModal<TFolder> {
	constructor(
		app: App,
		private readonly selected: ReadonlySet<string>,
		private readonly onChoose: (path: string) => void,
	) {
		super(app);
		this.setPlaceholder(t('settings.scope.pickFolder'));
	}

	getItems(): TFolder[] {
		return this.app.vault
			.getAllLoadedFiles()
			.filter(
				(file): file is TFolder =>
					file instanceof TFolder &&
					file.path !== '/' &&
					!this.selected.has(file.path.toLowerCase()),
			);
	}

	getItemText(folder: TFolder): string {
		return folder.path;
	}

	onChooseItem(folder: TFolder): void {
		this.onChoose(folder.path);
		this.close();
	}
}
