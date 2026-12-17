const test = require('node:test');
const assert = require('node:assert/strict');
const cheerio = require('cheerio');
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

  await t.test('array', () => {
    const echoHTML = echo(['a', 'b', 'c']);
    const $ = cheerio.load(echoHTML);
    assert.equal($('li').length, 3);
    assert.equal($('li:nth-of-type(1) span').text(), '"a"');
  });

  await t.test('object', () => {
    const echoHTML = echo({ a: '1', b: '2', c: '3' });
    const $ = cheerio.load(echoHTML);
    assert.equal($('li').length, 3);
  });

  await t.test('core html structure', () => {
    const echoHTML = echo({ a: '1', b: '2', c: '3' });
    const $ = cheerio.load(echoHTML);

    const $echoDiv = $('div.echo');
    assert.equal($echoDiv.length, 1);

    const echoId = $echoDiv.data('echo');
    assert.ok(echoId.length > 0);

    const $echoInput = $echoDiv.find('.echo-path-input');
    assert.equal($echoInput.length, 1);

    const $echoList = $echoDiv.find('datalist');
    assert.equal($echoList.length, 1);

    const inputListId = $echoInput.attr('list');
    const listId = $echoList.attr('id');

    assert.ok(inputListId.endsWith(echoId));
    assert.equal(inputListId, listId);
  });

  // Returned markup without the fixed <style> and <script> blocks
  const markup = value => echo(value)
    .replace(/<style[\s\S]*?<\/style>/, '')
    .replace(/<script[\s\S]*?<\/script>/, '');
  const hostile = '<img src=x onerror=alert(1)>';
  const escaped = '&lt;img src=x onerror=alert(1)&gt;';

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
