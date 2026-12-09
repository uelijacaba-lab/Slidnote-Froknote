import test from 'node:test';
import assert from 'node:assert/strict';
import './builder-core.js';

const {
  parseSmartTemplate,
  toSmartTemplate,
  fillTemplate,
  indentText,
  renderBlockOutput,
  renderSectionBlocks,
  getContrastInk,
  buildFullBackup,
  validateFullBackup,
  injectSlidnotePreviewConsole
} = globalThis.BuilderCore;

test('parseSmartTemplate extracts unique params and preserves defaults', () => {
  const res = parseSmartTemplate('for [[i=idx]] in range([[n=5]]):\n    print([[i=ignored]])');
  assert.equal(res.template, 'for {i} in range({n}):\n    print({i})');
  assert.deepEqual(res.vars, { i: 'idx', n: '5' });
  assert.deepEqual(res.params, [
    { key: 'i', defaultVal: 'idx' },
    { key: 'n', defaultVal: '5' }
  ]);
});

test('toSmartTemplate round-trips block template and vars', () => {
  const smart = toSmartTemplate({
    template: '<a href="{url}">{label}</a>',
    vars: { url: 'https://example.com', label: 'Open' }
  });
  assert.equal(smart, '<a href="[[url=https://example.com]]">[[label=Open]]</a>');
});

test('fillTemplate substitutes variables cleanly including empty strings', () => {
  assert.equal(
    fillTemplate({ template: 'def {fn}({args}):', vars: { fn: 'run', args: '' } }),
    'def run():'
  );
  assert.equal(
    fillTemplate({ template: 'keep {missing}', vars: {} }),
    'keep {missing}'
  );
});

test('indentText and renderBlockOutput indent multi-line blocks without trailing spaces on blank lines', () => {
  assert.equal(indentText('line1\n\nline2', 4), '    line1\n\n    line2');
  const out = renderBlockOutput(
    { template: 'if {cond}:\n    {body}', vars: { cond: 'ok', body: 'return 1' }, indent: 1 },
    { stepSpaces: 4 }
  );
  assert.equal(out, '    if ok:\n        return 1');
});

test('renderSectionBlocks skips disabled blocks and honors baseIndent + block indent', () => {
  const blocks = [
    { template: '<h1>{t}</h1>', vars: { t: 'Hi' }, indent: 0, disabled: false },
    { template: '<p>{t}</p>', vars: { t: 'Hidden' }, indent: 0, disabled: true },
    { template: '<button>{t}</button>', vars: { t: 'Go' }, indent: 1, disabled: false }
  ];
  const out = renderSectionBlocks(blocks, { baseIndent: 2, stepSpaces: 2, joiner: '\n' });
  assert.equal(out, '  <h1>Hi</h1>\n    <button>Go</button>');
});

test('getContrastInk returns dark ink on bright swatches and white ink on dark swatches', () => {
  assert.equal(getContrastInk('#ffd33d'), '#181614');
  assert.equal(getContrastInk('#38bdf8'), '#181614');
  assert.equal(getContrastInk('#ff2a68'), '#ffffff');
  assert.equal(getContrastInk('#a855f7'), '#ffffff');
});

test('buildFullBackup and validateFullBackup validate schema and app identity', () => {
  const backup = buildFullBackup('froknote', {
    projects: { Default: { python: [] } },
    currentProject: 'Default'
  });
  const okRes = validateFullBackup(backup, 'froknote');
  assert.equal(okRes.ok, true);
  assert.equal(okRes.state.currentProject, 'Default');

  const wrongApp = validateFullBackup(backup, 'slidnote');
  assert.equal(wrongApp.ok, false);
  assert.match(wrongApp.error, /froknote/);

  const invalid = validateFullBackup({ foo: 'bar' }, 'froknote');
  assert.equal(invalid.ok, false);
});

test('injectSlidnotePreviewConsole injects bridge inside head tag', () => {
  const doc = '<!DOCTYPE html><html><head><title>Test</title></head><body></body></html>';
  const injected = injectSlidnotePreviewConsole(doc);
  assert.ok(injected.includes('__slidnoteConsole'));
  assert.ok(injected.indexOf('__slidnoteConsole') < injected.indexOf('<title>'));
});
