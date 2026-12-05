// 새 글 추가: 본문 HTML + 카드 PNG → src/content/posts/<번호>.md + public/images/<번호>/card.webp
//
// 사용법:
//   node scripts/new-post.mjs --body "<본문.html>" --card "<카드.png>" --title "제목" \
//        --tags "태그1,태그2,..." [--category "내 보험에 이런게?"] [--date "2026-12-05T14:00:00+09:00"] [--dry-run]
//
// - 글 번호는 기존 숫자 번호 중 가장 큰 값 + 1 (티스토리 번호를 이어감 → 주소 /posts/<번호>/)
// - 본문 맨 위에 카드 이미지를 넣는다. 본문 HTML에 이미 <img>/<figure>가 있으면 넣지 않는다.
// - 본문 안의 "#태그 #태그" 줄은 빼고, 태그는 --tags 로 받은 값을 머리말(tags)에 넣는다.
// - 마지막 줄에 결과를 JSON 한 줄로 출력한다: {"id":..,"url":..,"file":..,"chars":..}

import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import * as cheerio from 'cheerio';
import sharp from 'sharp';

const { values: a } = parseArgs({
  options: {
    body: { type: 'string' },
    card: { type: 'string' },
    title: { type: 'string' },
    tags: { type: 'string', default: '' },
    category: { type: 'string', default: '내 보험에 이런게?' },
    date: { type: 'string' },
    'dry-run': { type: 'boolean', default: false },
  },
});

function fail(msg) {
  console.error(`오류: ${msg}`);
  process.exit(1);
}
if (!a.body || !existsSync(a.body)) fail('--body 본문 HTML 파일이 없습니다');
if (!a.title?.trim()) fail('--title 제목이 필요합니다');
if (a.card && !existsSync(a.card)) fail(`--card 파일이 없습니다: ${a.card}`);

const ROOT = path.resolve(import.meta.dirname, '..');
const POSTS_DIR = path.join(ROOT, 'src', 'content', 'posts');
const SITE = (await fs.readFile(path.join(ROOT, 'astro.config.mjs'), 'utf8')).match(/site:\s*'([^']+)'/)?.[1] ?? '';

// 다음 번호
const ids = (await fs.readdir(POSTS_DIR))
  .map((f) => f.match(/^(\d+)\.md$/)?.[1])
  .filter(Boolean)
  .map(Number);
const id = Math.max(0, ...ids) + 1;

// 날짜: 지정 없으면 지금(한국 시간)
function nowKst() {
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return d.toISOString().slice(0, 19) + '+09:00';
}
const date = a.date ?? nowKst();
if (Number.isNaN(Date.parse(date))) fail(`--date 형식이 잘못됐습니다: ${date}`);

const title = a.title.trim();
const splitTags = (s) => s.split(/[,\s]+/).map((t) => t.replace(/^#/, '').trim()).filter(Boolean);
let tagList = splitTags(a.tags);

// 본문 정리
const raw = (await fs.readFile(a.body, 'utf8')).replace(/^﻿/, '');
const $ = cheerio.load(`<div id="__root">${raw}</div>`, null, false);
const $root = $('#__root');
$root.find('script, style, iframe').remove();
// "#태그 #태그" 줄 제거(머리말 tags로 옮김). --tags가 없으면 이 줄에서 태그를 가져온다.
$root.find('p').each((_, el) => {
  const t = $(el).text().trim();
  if (/^(#\S+\s*){3,}$/.test(t)) {
    if (tagList.length === 0) tagList = splitTags(t);
    $(el).remove();
  }
});
const tags = [...new Set(tagList)];
// 옛 티스토리 글 링크 → 새 블로그 주소 (글 번호가 같음)
$root.find('a[href]').each((_, el) => {
  const m = ($(el).attr('href') || '').match(/^https?:\/\/mynews65103\.tistory\.com\/(\d+)\/?$/);
  if (m) $(el).attr('href', `/posts/${m[1]}/`);
});
// 최상위 h1은 제목과 겹치므로 제거
$root.children('h1').remove();

let thumbnail;
if (a.card && $root.find('img').length === 0) {
  thumbnail = `/images/${id}/card.webp`;
  $root.prepend(
    `<figure class="imageblock alignCenter"><img src="${thumbnail}" loading="lazy" decoding="async" alt="${title.replace(/"/g, '&quot;')}" width="1080" height="1920"></figure>`,
  );
} else {
  thumbnail = $root.find('img').first().attr('src');
}

// 검사
const text = $root.text().replace(/\s+/g, ' ').trim();
const problems = [];
if (text.includes('�')) problems.push('깨진 문자(U+FFFD)');
if (/&lt;\/?(p|h2|b|span)/.test($root.html())) problems.push('이스케이프된 태그');
if ($root.find('h2').length < 2) problems.push(`H2가 ${$root.find('h2').length}개`);
if (text.length < 1500) problems.push(`본문이 짧음(${text.length}자)`);
if (tags.length < 5) problems.push(`태그가 ${tags.length}개`);
if (problems.length) fail(`본문 점검 실패: ${problems.join(', ')}`);

// 요약(첫 문단들, 범례 인용 제외)
const desc = $root
  .find('p')
  .map((_, el) => $(el).text().replace(/\s+/g, ' ').trim())
  .get()
  .filter(Boolean)
  .join(' ');
const description = desc.length > 150 ? desc.slice(0, 150).trim() + '…' : desc;

const bodyHtml = ($root.html() || '')
  .split('\n')
  .map((l) => l.trim())
  .filter(Boolean)
  .join('\n');

const y = (v) => JSON.stringify(v);
const md = [
  '---',
  `title: ${y(title)}`,
  `date: ${y(date)}`,
  `category: ${y(a.category)}`,
  `tags: ${y(tags)}`,
  `description: ${y(description)}`,
  thumbnail ? `thumbnail: ${y(thumbnail)}` : null,
  '---',
  '',
  '<div class="tt-body">',
  bodyHtml,
  '</div>',
  '',
]
  .filter((l) => l !== null)
  .join('\n');

const file = path.join(POSTS_DIR, `${id}.md`);
if (!a['dry-run']) {
  if (a.card && thumbnail === `/images/${id}/card.webp`) {
    const outDir = path.join(ROOT, 'public', 'images', String(id));
    await fs.mkdir(outDir, { recursive: true });
    await sharp(a.card).resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 80 }).toFile(path.join(outDir, 'card.webp'));
  }
  await fs.writeFile(file, md, 'utf8');
}

console.log(
  JSON.stringify({
    id,
    url: `${SITE}/posts/${id}/`,
    file: path.relative(ROOT, file),
    image: thumbnail,
    chars: text.length,
    h2: $root.find('h2').length,
    tags: tags.length,
    dryRun: a['dry-run'],
  }),
);
