// 모든 글(src/content/posts/*.md)에 본문 가독성 정리(scripts/lib/format.mjs)를 적용한다.
// 사용법: node scripts/reformat-all.mjs [--dry-run] [글번호 ...]
// 여러 번 실행해도 안전하다(이미 정리된 글은 바뀌지 않음).

import fs from 'node:fs/promises';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { formatBody } from './lib/format.mjs';
import { splitPost, joinPost } from './lib/post-file.mjs';

const args = process.argv.slice(2);
const dry = args.includes('--dry-run');
const only = args.filter((a) => /^\d+$/.test(a));

const DIR = path.resolve(import.meta.dirname, '..', 'src', 'content', 'posts');
const files = (await fs.readdir(DIR)).filter((f) => f.endsWith('.md') && (!only.length || only.includes(f.slice(0, -3))));

let changed = 0;
let withNotice = 0;
let withTags = 0;
const noNotice = [];

for (const f of files) {
  const file = path.join(DIR, f);
  const src = await fs.readFile(file, 'utf8');
  const { data, body } = splitPost(src);

  const $ = cheerio.load(`<div id="__root">${body}</div>`, null, false);
  const $root = $('#__root');
  const { notice, tags } = formatBody($, $root);

  if (notice && !data.notice) data.notice = notice;
  if (tags.length) data.tags = [...new Set([...(data.tags || []), ...tags])];
  if (data.notice) withNotice++;
  else noNotice.push(f);
  if (data.tags?.length) withTags++;

  const out = joinPost(data, $root.html());
  if (out !== src) {
    changed++;
    if (!dry) await fs.writeFile(file, out, 'utf8');
  }
}

console.log(
  `글 ${files.length}편 중 ${changed}편 변경${dry ? '(미리보기)' : ''} · 안내문 있음 ${withNotice} · 태그 있음 ${withTags}`,
);
if (noNotice.length) console.log(`안내문 없는 글 ${noNotice.length}편: ${noNotice.slice(0, 20).join(', ')}${noNotice.length > 20 ? ' …' : ''}`);
