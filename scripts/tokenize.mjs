// Splits the sample sentences of the LLM section into real tokens and writes
// them to src/data/llm-tokens.json. Run it after editing llm-samples.json:
//
//   npm run tokenize
//
// The site only ships the result, so the tokenizer never reaches the browser.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encode, decode } from 'gpt-tokenizer/encoding/o200k_base';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const samples = JSON.parse(readFileSync(resolve(ROOT, 'src/data/llm-samples.json'), 'utf8'));

const out = { encoding: 'o200k_base', samples: {} };

for (const [lang, text] of Object.entries(samples)) {
  const ids = encode(text);
  const tokens = [];
  let pending = [];
  let done = '';
  for (const id of ids) {
    pending.push(id);
    const piece = decode(pending);
    // a token can end in the middle of a multi-byte character - keep
    // collecting ids until the bytes decode to whole characters
    if (piece.includes('�')) continue;
    tokens.push({ text: piece, ids: pending });
    done += piece;
    pending = [];
  }
  if (pending.length || done !== text) throw new Error(`${lang}: tokens do not add up to the sentence`);
  out.samples[lang] = { chars: [...text].length, count: ids.length, tokens };
  console.log(`${lang}: ${ids.length} tokens, ${[...text].length} characters`);
}

writeFileSync(resolve(ROOT, 'src/data/llm-tokens.json'), `${JSON.stringify(out, null, 2)}\n`);
