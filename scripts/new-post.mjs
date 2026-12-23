// 새 글 추가: 본문 HTML + 카드 PNG → src/content/posts/<번호>.md + public/images/<번호>/card.webp
//
// 사용법:
//   node scripts/new-post.mjs --body "<본문.html>" --card "<카드.png 또는 영상 포스터>" [--reel "<reel.mp4>"] --title "제목" \
//        --tags "태그1,태그2,..." [--category "이런 상황에도 보험이?" 또는 "어려운 보험용어??"; 생략하면 안내문으로 자동 판정] [--date "2026-12-05T14:00:00+09:00"] [--dry-run]
//
// - 글 번호는 기존 숫자 번호 중 가장 큰 값 + 1 (티스토리 번호를 이어감 → 주소 /posts/<번호>/)
// - 본문 맨 위에 카드 이미지를 넣는다. 본문 HTML에 이미 <img>/<figure>가 있으면 넣지 않는다.
// - 본문은 scripts/lib/format.mjs로 정리한다(문단 나누기·강조 통일). "본 글은 ~ 바랍니다." 안내문은 글 맨 위로,
//   "#태그" 줄은 글 아래 태그 영역으로 옮긴다. --tags가 있으면 그 값을, 없으면 본문 태그 줄을 쓴다.
// - 마지막 줄에 결과를 JSON 한 줄로 출력한다: {"id":..,"url":..,"file":..,"chars":..}

import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import * as cheerio from 'cheerio';
import sharp from 'sharp';
import { formatBody } from './lib/format.mjs';
import { joinPost } from './lib/post-file.mjs';

const { values: a } = parseArgs({
  options: {
    body: { type: 'string' },
    card: { type: 'string' },
    reel: { type: 'string' },
    title: { type: 'string' },
    tags: { type: 'string', default: '' },
    category: { type: 'string' },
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
if (a.reel && !existsSync(a.reel)) fail(`--reel 영상 파일이 없습니다: ${a.reel}`);
if (a.reel && !a.card) fail('--reel을 쓰려면 --card에 포스터(첫 화면 PNG)를 함께 넘겨야 합니다');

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
// 가독성 정리: 문단 나누기·강조 통일·안내문/태그 분리·옛 티스토리 링크 변환 (scripts/lib/format.mjs)
const { notice, tags: bodyTags } = formatBody($, $root);
const tags = [...new Set(tagList.length ? tagList : bodyTags)];
// 최상위 h1은 제목과 겹치므로 제거
$root.children('h1').remove();

let thumbnail;
if (a.card && $root.find('img').length === 0) {
  thumbnail = `/images/${id}/card.webp`;
  const alt = title.replace(/"/g, '&quot;');
  $root.prepend(
    a.reel
      ? `<figure class="imageblock alignCenter reel"><video src="/videos/${id}/reel.mp4" poster="${thumbnail}" autoplay muted loop playsinline controls preload="metadata" width="1080" height="1920" aria-label="${alt}"></video></figure>`
      : `<figure class="imageblock alignCenter"><img src="${thumbnail}" loading="lazy" decoding="async" alt="${alt}" width="1080" height="1920"></figure>`,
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
if (!notice) problems.push('안내문(본 글은 ~ 바랍니다.) 없음');
// 카테고리: 갈래 A(건강 글)와 갈래 B(보험 용어 글)는 필수 안내문이 서로 다르다
const category =
  a.category ??
  (/건강·보험 정보/.test(notice ?? '') ? '이런 상황에도 보험이?' : /보험 이해를 돕/.test(notice ?? '') ? '어려운 보험용어??' : undefined);
if (!category) problems.push('카테고리 판정 불가(안내문이 갈래 A·B 문구와 다름) — --category로 지정');
if (problems.length) fail(`본문 점검 실패: ${problems.join(', ')}`);

// 요약(첫 문단들, 범례 인용 제외)
const desc = $root
  .find('p')
  .filter((_, el) => !$(el).parents('blockquote, li, td').length)
  .map((_, el) => $(el).text().replace(/\s+/g, ' ').trim())
  .get()
  .filter(Boolean)
  .join(' ');
const description = desc.length > 150 ? desc.slice(0, 150).trim() + '…' : desc;

const data = { title, date, category, tags, description, notice };
if (thumbnail) data.thumbnail = thumbnail;
const md = joinPost(data, $root.html() || '');

const file = path.join(POSTS_DIR, `${id}.md`);
if (!a['dry-run']) {
  if (a.card && thumbnail === `/images/${id}/card.webp`) {
    const outDir = path.join(ROOT, 'public', 'images', String(id));
    await fs.mkdir(outDir, { recursive: true });
    if (a.reel) {
      const vDir = path.join(ROOT, 'public', 'videos', String(id));
      await fs.mkdir(vDir, { recursive: true });
      await fs.copyFile(a.reel, path.join(vDir, 'reel.mp4'));
    }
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
    video: a.reel ? `/videos/${id}/reel.mp4` : undefined,
    chars: text.length,
    h2: $root.find('h2').length,
    tags: tags.length,
    notice: Boolean(notice),
    category,
    dryRun: a['dry-run'],
  }),
);
