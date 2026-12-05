// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  // Cloudflare Pages 주소가 정해지면 바꾸세요 (사이트맵·RSS·대표 주소에 쓰입니다)
  site: 'https://my-blog.pages.dev',
  integrations: [sitemap()],
  build: { format: 'directory' },
});
