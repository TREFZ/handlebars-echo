const test = require('node:test');
const assert = require('node:assert/strict');
const echo = require('../echo');

test('echo', async t => {
  await t.test('empty string', () => {
    assert.match(
      echo(''),
      /<div class="echo-display"><span class="string value">""<\/span><\/div><script type="text\/javascript" data-echo=/,
    );
  });

  await t.test('escaped html string', () => {
    assert.match(
      echo('<p>test</p>'),
      /<div class="echo-display"><span class="string value">"&lt;p&gt;test&lt;\/p&gt;"<\/span><\/div><script type="text\/javascript" data-echo=/,
    );
  });

  // The part of the output between the fixed <style> and <script> blocks
  const markup = value => {
    const output = echo(value);
    const start = output.indexOf('</style>') + '</style>'.length;
    return output.slice(start, output.lastIndexOf('<script'));
  };
  const hostile = '<img src=x onerror=alert(1)>';
  const escaped = '&lt;img src=x onerror=alert(1)&gt;';

  const count = (html, pattern) => (html.match(pattern) || []).length;

  await t.test('array', () => {
    const html = markup(['a', 'b', 'c']);
    assert.equal(count(html, /<li\b/g), 3);
    assert.match(html, /<li [^>]*data-path="root\.0">0: <span class="string value">"a"<\/span><\/li>/);
  });

  await t.test('object', () => {
    assert.equal(count(markup({ a: '1', b: '2', c: '3' }), /<li\b/g), 3);
  });

  await t.test('core html structure', () => {
    const html = markup({ a: '1', b: '2', c: '3' });
    assert.equal(count(html, /<div [^>]*class="echo"/g), 1);
    assert.equal(count(html, /class="echo-path-input"/g), 1);
    assert.equal(count(html, /<datalist\b/g), 1);

    const [, echoId] = html.match(/<div data-echo="([^"]+)" class="echo">/);
    const [, inputListId] = html.match(/ list="([^"]+)"/);
    const [, listId] = html.match(/<datalist id="([^"]+)"/);
    assert.ok(inputListId.endsWith(echoId));
    assert.equal(inputListId, listId);
  });

  await t.test('escapes object keys and their paths', () => {
    const html = markup({ [hostile]: 1 });
    assert.ok(!html.includes('<img'));
    assert.ok(html.includes(`<span class="string key">"${escaped}"</span>`));
    assert.ok(html.includes(`data-path="root.${escaped}"`));
  });

  await t.test('escapes nested keys containing quotes', () => {
    const html = markup({ a: { '"><img src=y>': { b: [1] } } });
    assert.ok(!html.includes('<img'));
    assert.ok(html.includes('data-path="root.a.&quot;&gt;&lt;img src=y&gt;.b.0"'));
  });

  await t.test('escapes keys inside arrays', () => {
    assert.ok(!markup([{ [hostile]: 1 }]).includes('<img'));
  });

  await t.test('escapes the text of other objects', () => {
    class Custom {
      toString() {
        return hostile;
      }
    }
    const html = markup(new Custom());
    assert.ok(!html.includes('<img'));
    assert.ok(html.includes(`<span class="other value">${escaped}</span>`));
  });

  await t.test('keeps ordinary values and paths unchanged', () => {
    assert.ok(markup(new Map()).includes('<span class="other value">[object Map]</span>'));
    assert.ok(markup(42).includes('<span class="other value">42</span>'));
    const html = markup({ a: { b: ['c'] } });
    assert.ok(html.includes('data-path="root.a.b"'));
    assert.ok(html.includes('data-path="root.a.b.0"'));
  });

  await t.test('browser script does not parse paths as HTML', () => {
    assert.doesNotMatch(echo({ a: 1 }), /innerHTML/);
  });
});
