'use strict';

const fs = require('node:fs');
const katex = require('katex');

function replaceJsonScript(html, id, value) {
  const pattern = new RegExp(`(<script type="application/json" id="${id}">)[\\s\\S]*?(</script>)`);
  const serialized = JSON.stringify(value).replace(/</g, '\\u003c');
  if (!pattern.test(html)) {
    if (id !== 'mathml-data') throw new Error(`Missing application/json script: ${id}`);
    return html.replace(/(<script type="application\/json" id="lesson-data">[\s\S]*?<\/script>)/,
      `$1<script type="application/json" id="mathml-data">${serialized}</script>`);
  }
  return html.replace(pattern, (_match, open, close) => `${open}${serialized}${close}`);
}

function renderDocument(html) {
  const sourceMatch = html.match(/<script type="application\/json" id="lesson-data">([\s\S]*?)<\/script>/);
  if (!sourceMatch) throw new Error('Missing lesson-data JSON script');
  const lesson = JSON.parse(sourceMatch[1]);
  const sources = new Set();
  function visit(value) {
    if (typeof value === 'string') {
      for (const match of value.matchAll(/\$([^$\n]+)\$/g)) sources.add(match[1]);
    } else if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === 'object') Object.values(value).forEach(visit);
  }
  visit(lesson);
  const rendered = Object.fromEntries([...sources].sort().map(tex => [tex,
    katex.renderToString(tex, { output: 'mathml', throwOnError: true }).replace(/<annotation encoding="application\/x-tex">[\s\S]*?<\/annotation>/g, '')
  ]));
  return replaceJsonScript(html, 'mathml-data', rendered);
}

if (require.main === module) {
  const file = process.argv[2];
  if (!file) throw new Error('Usage: node scripts/render-math.cjs LESSON.html');
  fs.writeFileSync(file, renderDocument(fs.readFileSync(file, 'utf8')));
}

module.exports = { renderDocument };
