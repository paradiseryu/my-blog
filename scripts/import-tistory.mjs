// 티스토리 백업 폴더 → Astro 콘텐츠(src/content/posts/*.md) + WebP 이미지(public/images/<id>/)
//
// 사용법:  npm run import -- "C:\Users\parad\Desktop\tistory-drafts (2)\mynews65103-1-1"
//
// - 글마다 폴더 하나(<id>/<id>-제목.html + img/)인 티스토리 백업 형식을 읽는다.
// - 본문 HTML은 그대로 보존한다(색 강조·인용·표 유지). 마크다운 파서가 건드리지 않도록
//   빈 줄 없이 <div class="tt-body"> 하나로 감싼다.
// - 이미지는 가로 1200px 이하 WebP(품질 80)로 줄인다. 이미 변환된 이미지는 건너뛴다.
// - HTML이 없는 폴더(이미지만 있음)는 건너뛰고 목록을 scripts/skipped.txt에 남긴다.

import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import sharp from 'sharp';

const SRC = process.argv[2];
if (!SRC) {
  console.error('백업 폴더 경로를 넘겨주세요. 예) npm run import -- "C:\\...\\mynews65103-1-1"');
  process.exit(1);
}
const ROOT = path.resolve(import.meta.dirname, '..');
const POSTS_DIR = path.join(ROOT, 'src', 'content', 'posts');
const IMG_DIR = path.join(ROOT, 'public', 'images');
const MAX_WIDTH = 1200;
const QUALITY = 80;
const CONCURRENCY = 6;

await fs.mkdir(POSTS_DIR, { recursive: true });
await fs.mkdir(IMG_DIR, { recursive: true });

const yaml = (v) => JSON.stringify(v); // JSON 문자열은 그대로 유효한 YAML

function toIsoKst(s) {
  // "2026-12-04 11:00:40" → "2026-12-04T11:00:40+09:00"
  const m = s?.trim().match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)/);
  return m ? `${m[1]}T${m[2].length === 5 ? m[2] + ':00' : m[2]}+09:00` : null;
}

function webpName(file) {
  return file.replace(/\.[^.]+$/, '') + '.webp';
}

async function convertImage(srcFile, outFile) {
  if (existsSync(outFile)) return { skipped: true };
  try {
    await sharp(srcFile, { failOn: 'none' })
      .rotate()
      .resize({ width: MAX_WIDTH, withoutEnlargement: true })
      .webp({ quality: QUALITY })
      .toFile(outFile);
    return { ok: true };
  } catch (e) {
    // HEIC 등 sharp가 못 읽는 형식은 원본을 그대로 복사
    const fallback = outFile.replace(/\.webp$/, path.extname(srcFile).toLowerCase());
    await fs.copyFile(srcFile, fallback);
    return { fallback: path.basename(fallback), error: e.message };
  }
}

async function pool(items, n, fn) {
  let i = 0;
  const workers = Array.from({ length: n }, async () => {
    while (i < items.length) {
      const idx = i++;
      await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
}

function excerpt($, $body) {
  const parts = [];
  $body.find('p').each((_, el) => {
    const t = $(el).text().replace(/\s+/g, ' ').trim();
    if (t && t !== '\u00a0') parts.push(t);
  });
  const text = parts.join(' ');
  return text.length > 150 ? text.slice(0, 150).trim() + '…' : text;
}

const dirs = (await fs.readdir(SRC, { withFileTypes: true }))
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

const skipped = [];
const imageJobs = [];
const fallbacks = [];
let written = 0;

for (const id of dirs) {
  const dir = path.join(SRC, id);
  const files = await fs.readdir(dir);
  const htmlFile = files.find((f) => f.endsWith('.html'));
  if (!htmlFile) {
    skipped.push(id);
    continue;
  }

  const html = await fs.readFile(path.join(dir, htmlFile), 'utf8');
  const $ = cheerio.load(html, { decodeEntities: false });

  const title = $('.title-article').first().text().trim() || $('title').text().trim();
  const category = $('.box-info .category').first().text().trim() || '미분류';
  const date = toIsoKst($('.box-info .date').first().text());
  const tags = $('.tags a')
    .map((_, a) => $(a).text().replace(/^#/, '').trim())
    .get()
    .filter(Boolean);

  const $body = $('.contents_style').first();

  // 이미지 경로 교체 + 변환 작업 등록
  const outImgDir = path.join(IMG_DIR, id);
  let thumbnail = null;
  $body.find('img').each((_, img) => {
    const src = $(img).attr('src') || '';
    const m = src.match(/^\.\/img\/(.+)$/);
    if (!m) return;
    const file = decodeURIComponent(m[1]);
    const srcFile = path.join(dir, 'img', file);
    if (!existsSync(srcFile)) return;
    const out = webpName(file);
    const url = `/images/${id}/${encodeURIComponent(out)}`;
    $(img).attr('src', url).attr('loading', 'lazy').attr('decoding', 'async');
    if (!$(img).attr('alt')) $(img).attr('alt', title);
    thumbnail ??= url;
    imageJobs.push({ id, srcFile, outFile: path.join(outImgDir, out), url });
  });

  // 티스토리 라이트박스 래퍼 제거(이미지만 남김)
  $body.find('span[data-lightbox]').each((_, el) => {
    $(el).replaceWith($(el).html());
  });
  // 빈 figcaption 제거
  $body.find('figcaption').each((_, el) => {
    if (!$(el).text().trim()) $(el).remove();
  });

  const description = excerpt($, $body);

  let bodyHtml = ($body.html() || '').trim();
  // 마크다운이 HTML 블록을 끊지 않도록 빈 줄 제거, 줄 앞 공백 정리
  bodyHtml = bodyHtml
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .join('\n');

  const fm = [
    '---',
    `title: ${yaml(title)}`,
    `date: ${yaml(date)}`,
    `category: ${yaml(category)}`,
    `tags: ${yaml(tags)}`,
    `description: ${yaml(description)}`,
    thumbnail ? `thumbnail: ${yaml(thumbnail)}` : null,
    `tistoryId: ${Number(id)}`,
    '---',
  ]
    .filter(Boolean)
    .join('\n');

  await fs.writeFile(
    path.join(POSTS_DIR, `${id}.md`),
    `${fm}\n\n<div class="tt-body">\n${bodyHtml}\n</div>\n`,
    'utf8',
  );
  written++;
}

console.log(`글 ${written}편 변환 완료, 이미지 ${imageJobs.length}장 처리 시작…`);

let done = 0;
await pool(imageJobs, CONCURRENCY, async (job) => {
  await fs.mkdir(path.dirname(job.outFile), { recursive: true });
  const r = await convertImage(job.srcFile, job.outFile);
  if (r.fallback) {
    fallbacks.push(job);
    // 원본 복사본으로 본문 경로 갱신
    const md = path.join(POSTS_DIR, `${job.id}.md`);
    const newUrl = `/images/${job.id}/${encodeURIComponent(r.fallback)}`;
    const txt = await fs.readFile(md, 'utf8');
    await fs.writeFile(md, txt.split(job.url).join(newUrl), 'utf8');
    console.warn(`  ! ${job.srcFile} → 변환 실패, 원본 복사 (${r.error})`);
  }
  if (++done % 100 === 0) console.log(`  이미지 ${done}/${imageJobs.length}`);
});

await fs.writeFile(
  path.join(ROOT, 'scripts', 'skipped.txt'),
  `# HTML 없이 이미지만 있던 백업 폴더 (${skipped.length}개)\n` +
    skipped.sort((a, b) => Number(a) - Number(b)).join('\n') +
    '\n',
  'utf8',
);

console.log(`완료: 글 ${written}편, 이미지 ${imageJobs.length}장 (원본 복사 ${fallbacks.length}장), 건너뛴 폴더 ${skipped.length}개`);
