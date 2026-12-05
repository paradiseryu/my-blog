// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { fileURLToPath } from 'node:url';

/**
 * 빌드가 끝나면 Pagefind 검색 색인(dist/pagefind)을 만든다.
 * Cloudflare가 어떤 빌드 명령(astro build / npm run build)을 쓰든 검색이 들어가게 하려고
 * package.json 스크립트가 아니라 Astro 빌드 과정 안에서 실행한다.
 */
function pagefindIndex() {
  return {
    name: 'pagefind-index',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const { createIndex, close } = await import('pagefind');
        const out = fileURLToPath(dir);
        const { index, errors } = await createIndex({});
        if (!index) throw new Error(`Pagefind 색인 생성 실패: ${errors.join(', ')}`);
        const { page_count } = await index.addDirectory({ path: out });
        await index.writeFiles({ outputPath: `${out}/pagefind` });
        await close();
        logger.info(`검색 색인 완료: ${page_count}페이지`);
      },
    },
  };
}

export default defineConfig({
  // 배포 주소. 도메인을 연결하면 여기를 바꾸세요 (사이트맵·RSS·대표 주소에 쓰입니다)
  site: 'https://alldaycost.paradiseryu.workers.dev',
  integrations: [sitemap(), pagefindIndex()],
  build: { format: 'directory' },
});
