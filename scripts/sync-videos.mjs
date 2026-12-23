// public/videos 안의 영상 중 새로 생기거나 바뀐 것만 R2 버킷에 올린다. 지우지는 않는다.
//   node scripts/sync-videos.mjs            올리기 (먼저 npx wrangler login 필요)
//   node scripts/sync-videos.mjs --dry-run  무엇을 올릴지 보기만
//   node scripts/sync-videos.mjs --local    내 컴퓨터의 시험용 버킷에 올리기
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUCKET = 'blog-videos';
const args = process.argv.slice(2);
const local = args.includes('--local');
const dry = args.includes('--dry-run');
const LIST = path.join(ROOT, local ? '.wrangler/videos-local.json' : 'scripts/videos-uploaded.json');
const done = fs.existsSync(LIST) ? JSON.parse(fs.readFileSync(LIST, 'utf8')) : {};
const DIR = path.join(ROOT, 'public', 'videos');
const files = fs.existsSync(DIR) ? fs.readdirSync(DIR, { recursive: true }).map(String).filter((f) => f.endsWith('.mp4')) : [];

let up = 0;
for (const f of files.sort()) {
  const key = 'videos/' + f.replaceAll('\\', '/');
  if (!/^videos\/[\w./-]+$/.test(key)) throw new Error(`이름에 쓸 수 없는 글자가 있습니다: ${key}`);
  const file = path.join(DIR, f);
  const md5 = createHash('md5').update(fs.readFileSync(file)).digest('hex');
  if (done[key] === md5) continue;
  if (!dry) {
    const r = spawnSync(`npx --yes wrangler r2 object put "${BUCKET}/${key}" --file "${file}" --content-type video/mp4 ${local ? '--local' : '--remote'}`, { cwd: ROOT, shell: true, encoding: 'utf8' });
    if (r.status !== 0) {
      console.error(`올리기 실패: ${key}\n${(r.stderr || r.stdout || '').slice(-600)}`);
      process.exit(1);
    }
    done[key] = md5;
    fs.mkdirSync(path.dirname(LIST), { recursive: true });
    fs.writeFileSync(LIST, JSON.stringify(done, null, 1) + '\n');
  }
  up += 1;
  console.log(`${dry ? '올릴 것' : '올림'}: ${key}`);
}
console.log(JSON.stringify({ total: files.length, uploaded: dry ? 0 : up, pending: dry ? up : 0 }));
