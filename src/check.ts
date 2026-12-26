/** What the check found for one acronym. */
export interface Finding {
	acronym: string;
	kind: 'missing' | 'late' | 'single';
	/** Where to jump to in the note. */
	offset: number;
	uses: number;
	meaning?: string;
}

interface Definition {
	offset: number;
	meaning: string;
}

const ROMAN = /^(?=[IVXLC]{2,}$)C{0,3}(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/;
/** At least two capitals: GDP, RCTs, PhD, COVID-19. */
const ACRONYM = /(^|[^\p{L}\p{N}_#@.-])(?=\p{L}*\p{Lu}\p{Ll}?\p{Lu})(\p{Lu}[\p{L}\p{N}]{0,8}(?:-\d{1,3})?)(?![\p{L}\p{N}_@]|-\p{L})/gu;

/** Blanks out text that is not prose, keeping every offset the same. */
export function mask(text: string): string {
	const blank = (s: string) => s.replace(/[^\n]/g, ' ');
	return text
		.replace(/^---\r?\n[\s\S]*?\n(?:---|\.\.\.)[ \t]*(?=\r?\n|$)/, blank)
		.replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1[`~]*[ \t]*$|$(?![\s\S]))/gm, blank)
		.replace(/%%[\s\S]*?%%|<!--[\s\S]*?-->/g, blank)
		.replace(/\$\$[\s\S]*?\$\$/g, blank)
		.replace(/`[^`\n]+`/g, blank)
		.replace(/\$[^\s$](?:[^$\n]*[^\s$])?\$(?!\d)/g, blank)
		.replace(/!?\[\[[^\]\n|]*\|/g, blank)
		.replace(/!\[\[[^\]\n]*\]\]/g, blank)
		.replace(/\]\([^)\n]*\)/g, blank)
		.replace(/\[(?:@[^\]\n]*|\^[^\]\n]*)\]/g, blank)
		.replace(/<?https?:\/\/[^\s>]+>?/g, blank)
		.replace(/<\/?[A-Za-z][^>\n]*>/g, blank)
		.replace(/^.*$/gm, line => (isShouting(line) ? blank(line) : line));
}

/** A heading or line written fully in capitals says nothing about acronyms. */
function isShouting(line: string): boolean {
	const words = line.match(/\p{L}{2,}/gu) ?? [];
	return words.length >= 3 && words.filter(w => w === w.toUpperCase()).length > words.length * 0.7;
}

/** "RCTs" and "RCT" are the same acronym. */
function singular(acronym: string): string {
	return acronym.replace(/^(\p{Lu}[\p{Lu}\p{N}]+)s$/u, '$1');
}

/**
 * Finds the words that an acronym stands for, reading both from right to left.
 * This is the method of Schwartz and Hearst (2003).
 */
export function expand(acronym: string, before: string): string | undefined {
	const letters = singular(acronym).replace(/[^\p{L}\p{N}]/gu, '');
	const limit = Math.min(letters.length + 5, letters.length * 2);
	const words = [...before.matchAll(/\S+/g)].slice(-limit);
	const first = words[0];
	if (!first) {
		return undefined;
	}
	const from = first.index ?? 0;
	const source = before.slice(from);
	let at = source.length;
	for (let i = letters.length - 1; i >= 0; i--) {
		const wanted = letters.charAt(i).toLowerCase();
		do {
			at--;
		} while (
			at >= 0 &&
			(source.charAt(at).toLowerCase() !== wanted ||
				(i === 0 && at > 0 && /[\p{L}\p{N}]/u.test(source.charAt(at - 1))))
		);
		if (at < 0) {
			return undefined;
		}
	}
	const meaning = source.slice(at).trim();
	return meaning.length > letters.length && meaning.includes(' ') ? meaning : undefined;
}

function findDefinition(text: string, acronym: string, start: number, end: number): Definition | undefined {
	const nearby = text.slice(Math.max(0, start - 300), start);
	const before = nearby.slice(nearby.lastIndexOf('\n') + 1);
	// "randomised controlled trial (RCT)"
	if (/[([]\s*["'“‘*_]*$/.test(before) && /^["'”’*_]*\s*[)\];,]/.test(text.slice(end, end + 6))) {
		const prose = before.replace(/\s*[([]\s*["'“‘*_]*$/, '').replace(/[*_]/g, ' ');
		const meaning = expand(acronym, prose.split(/[.;:!?()]\s/).pop() ?? '');
		if (meaning) {
			return { offset: start, meaning };
		}
	}
	// "RCT (randomised controlled trial)"
	const after = /^["'”’*_]*\s*\(([^()\n]{3,120})\)/.exec(text.slice(end, end + 140));
	const inside = after?.[1]?.replace(/[*_]/g, '').trim();
	if (inside && expand(acronym, inside) === inside) {
		return { offset: start, meaning: inside };
	}
	return undefined;
}

export function check(note: string, ignored: readonly string[] = []): Finding[] {
	const text = mask(note);
	const skip = new Set(ignored.map(singular));
	const uses = new Map<string, number[]>();
	const definitions = new Map<string, Definition>();
	for (const match of text.matchAll(ACRONYM)) {
		const written = match[2] ?? '';
		const start = (match.index ?? 0) + (match[1] ?? '').length;
		const acronym = singular(written);
		if (skip.has(acronym) || ROMAN.test(acronym) || /\p{Ll}{3,}/u.test(acronym)) {
			continue;
		}
		const places = uses.get(acronym);
		if (places) {
			places.push(start);
		} else {
			uses.set(acronym, [start]);
		}
		if (!definitions.has(acronym)) {
			const definition = findDefinition(text, written, start, start + written.length);
			if (definition) {
				definitions.set(acronym, definition);
			}
		}
	}
	const findings: Finding[] = [];
	for (const [acronym, places] of uses) {
		const offset = places[0] ?? 0;
		const definition = definitions.get(acronym);
		if (!definition) {
			findings.push({ acronym, kind: 'missing', offset, uses: places.length });
		} else if (offset < definition.offset) {
			findings.push({ acronym, kind: 'late', offset, uses: places.length, meaning: definition.meaning });
		} else if (places.length === 1) {
			findings.push({ acronym, kind: 'single', offset, uses: 1, meaning: definition.meaning });
		}
	}
	return findings.sort((a, b) => a.offset - b.offset);
}
