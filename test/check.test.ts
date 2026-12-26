import test from 'node:test';
import assert from 'node:assert/strict';
import { check, expand, mask } from '../src/check';

const run = (t: string, ignored: string[] = []) => check(t, ignored).map(f => `${f.acronym}:${f.kind}:${f.uses}`).join(' ');

test('explained first and used again', () => assert.equal(run('A randomised controlled trial (RCT) helps. The RCT ran. Two RCTs ended.'), ''));
test('never explained', () => assert.equal(run('The GDP rose. GDP fell.'), 'GDP:missing:2'));
test('used too early', () => {
	const f = check('GDP rose. Gross domestic product (GDP) is a total.');
	assert.deepEqual(f, [{ acronym: 'GDP', kind: 'late', offset: 0, uses: 2, meaning: 'Gross domestic product' }]);
});
test('explained but used once', () => assert.equal(run('Structural equation modelling (SEM) was used.'), 'SEM:single:1'));
test('meaning after the acronym', () => assert.equal(run('We used SEM (structural equation modelling). SEM is common.'), ''));
test('brackets that are not a meaning', () => assert.equal(run('We used SEM (see chapter two). SEM works.'), 'SEM:missing:2'));
test('small words and hyphens', () => {
	assert.equal(expand('WHO', 'the World Health Organization'), 'World Health Organization');
	assert.equal(expand('DoE', 'the Department of Education'), 'Department of Education');
	assert.equal(expand('CAQDAS', 'computer-assisted qualitative data analysis software'), 'computer-assisted qualitative data analysis software');
	assert.equal(expand('RCT', 'we saw many people'), undefined);
});
test('extra text in the bracket', () => assert.equal(run('The National Health Service (NHS, 2024) said so. The NHS agreed.'), ''));
test('bold acronym', () => assert.equal(run('**Gross domestic product** (**GDP**) rose. GDP fell.'), ''));
test('ignore list and plurals', () => assert.equal(run('PDFs and the UK.', ['PDF', 'UK']), ''));
test('roman numerals, names and single capitals', () => assert.equal(run('Part II and World War IV. A McDonald JavaScript I am.'), ''));
test('mixed case and numbers', () => assert.equal(run('The PhD and COVID-19 and mRNA.'), 'PhD:missing:1 COVID-19:missing:1'));
test('code, maths, links, tags and front matter are skipped', () =>
	assert.equal(run('---\ntags: ABC\n---\n`DEF` $GHI$ [text](JKL.md) https://x.org/MNO #PQR [@STU] %%VWX%%\n```\nYZA\n```\n[[BCD|note]]\n'), ''));
test('capital headings are skipped', () => assert.equal(run('# THE FINAL CHAPTER HERE\ntext'), ''));
test('masking keeps offsets', () => {
	const t = 'a `XX`\n```js\nYY\n```\nGDP';
	assert.equal(mask(t).length, t.length);
	assert.equal(check(t)[0]?.offset, t.indexOf('GDP'));
});
test('Windows line ends', () => assert.equal(run('---\r\na: ABC\r\n---\r\nGDP is\r\nhigh'), 'GDP:missing:1'));
test('empty and large notes', () => {
	assert.equal(run(''), '');
	const t = Date.now();
	check('The GDP (gross) `x` $5 and $6 costs [a](b). '.repeat(20000));
	assert.ok(Date.now() - t < 2000);
});
test('neighbouring acronyms', () => assert.equal(run('The usual GDP RCT link and the HIV/AIDS work with others (XYZ) here'), 'GDP:missing:1 RCT:missing:1 HIV:missing:1 AIDS:missing:1 XYZ:missing:1'));
