import { App, Editor, Modal, Plugin, PluginSettingTab, Setting } from 'obsidian';
import { check, Finding } from './check';

interface AcronymCheckSettings {
	ignored: string;
}

const DEFAULTS: AcronymCheckSettings = {
	ignored: 'UK, US, USA, EU, UN, PhD, MSc, BSc, MA, BA, AM, PM, ID, PDF, DOI, ISBN, OK, TV',
};

const GROUPS: { kind: Finding['kind']; title: string; help: string }[] = [
	{ kind: 'missing', title: 'Never explained', help: 'Write the full term at first use, with the acronym in brackets.' },
	{ kind: 'late', title: 'Used before it is explained', help: 'Move the full term to the first use.' },
	{ kind: 'single', title: 'Explained but used only once', help: 'The full term alone may be enough.' },
];

export default class AcronymCheckPlugin extends Plugin {
	settings: AcronymCheckSettings = DEFAULTS;

	async onload() {
		const saved = (await this.loadData()) as Partial<AcronymCheckSettings> | null;
		this.settings = { ...DEFAULTS, ...saved };
		this.addCommand({
			id: 'check-note',
			name: 'Check acronyms in this note',
			editorCallback: editor => {
				const ignored = this.settings.ignored.split(/[\s,;]+/).filter(Boolean);
				new ResultsModal(this.app, editor, check(editor.getValue(), ignored)).open();
			},
		});
		this.addSettingTab(new AcronymCheckSettingTab(this.app, this));
	}
}

class ResultsModal extends Modal {
	constructor(app: App, private editor: Editor, private findings: Finding[]) {
		super(app);
	}

	onOpen() {
		this.setTitle('Acronym check');
		if (this.findings.length === 0) {
			this.contentEl.createEl('p', { text: 'Every acronym is explained at its first use.' });
			return;
		}
		for (const group of GROUPS) {
			const found = this.findings.filter(f => f.kind === group.kind);
			if (found.length === 0) {
				continue;
			}
			new Setting(this.contentEl).setName(`${group.title} (${found.length})`).setDesc(group.help).setHeading();
			const list = this.contentEl.createEl('ul', { cls: 'acronym-check-list' });
			for (const finding of found) {
				const line = this.editor.offsetToPos(finding.offset).line + 1;
				const button = list.createEl('li').createEl('button', { cls: 'acronym-check-item' });
				button.createEl('strong', { text: finding.acronym });
				if (finding.meaning) {
					button.createSpan({ text: finding.meaning });
				}
				button.createSpan({
					cls: 'acronym-check-place',
					text: `line ${line}, ${finding.uses === 1 ? 'used once' : `used ${finding.uses} times`}`,
				});
				button.addEventListener('click', () => this.jumpTo(finding));
			}
		}
	}

	onClose() {
		this.contentEl.empty();
	}

	private jumpTo(finding: Finding) {
		this.close();
		const from = this.editor.offsetToPos(finding.offset);
		const to = this.editor.offsetToPos(finding.offset + finding.acronym.length);
		this.editor.setSelection(from, to);
		this.editor.scrollIntoView({ from, to }, true);
		this.editor.focus();
	}
}

class AcronymCheckSettingTab extends PluginSettingTab {
	constructor(app: App, private plugin: AcronymCheckPlugin) {
		super(app, plugin);
	}

	display() {
		this.containerEl.empty();
		new Setting(this.containerEl)
			.setName('Acronyms to ignore')
			.setDesc('These need no explanation. Separate them with commas.')
			.addTextArea(area =>
				area.setValue(this.plugin.settings.ignored).onChange(async value => {
					this.plugin.settings.ignored = value;
					await this.plugin.saveData(this.plugin.settings);
				}),
			);
	}
}
