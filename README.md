# 생소하지만 타먹을수 있는 보험 (Astro 블로그)

티스토리(mynews65103)에서 옮겨 온 블로그입니다. Astro로 만들고 Cloudflare Pages에 배포합니다.

## 새 글 쓰기

`src/content/posts/` 에 파일 하나를 추가하면 됩니다. 파일 이름이 주소가 됩니다
(`my-post.md` → `/posts/my-post/`).

```md
---
title: "글 제목"
date: "2026-12-05T09:00:00+09:00"
category: "이런 상황에도 보험이?"
description: "목록과 검색 결과에 보이는 한두 문장 요약"
thumbnail: "/images/my-post/card.webp"
---

<div class="tt-body">
<p>본문 HTML을 그대로 넣어도 되고</p>
</div>

그냥 마크다운으로 써도 됩니다.
```

- 이미지는 `public/images/<글이름>/` 에 넣고 `/images/<글이름>/파일명` 으로 씁니다.
  PNG보다 WebP가 훨씬 가볍습니다.
- `draft: true` 를 넣으면 사이트에 나오지 않습니다.
- 카테고리를 새로 만들면 `src/consts.ts` 의 `CATEGORY_SLUGS` 에 영문 주소를 한 줄 추가하세요.

## 명령어

| 명령 | 하는 일 |
|---|---|
| `npm install` | 처음 한 번, 필요한 패키지 설치 |
| `npm run dev` | 글을 쓰면서 http://localhost:4321 에서 바로 보기 |
| `npm run build` | 배포용 사이트(`dist/`)와 검색 색인 만들기 |
| `npm run preview` | 빌드 결과 미리보기 |
| `npm run import -- "<백업폴더>"` | 티스토리 백업을 다시 가져오기(이미 변환한 이미지는 건너뜀) |

## 배포 (Cloudflare Workers)

주소: https://alldaycost.com (기존 주소 https://alldaycost.paradiseryu.workers.dev 도 계속 열립니다)

GitHub `main`에 push하면 Cloudflare가 자동으로 빌드·배포합니다.

- 빌드: `npm run build` (= `astro build`, 검색 색인도 이때 같이 만들어짐)
- 배포 설정: `wrangler.jsonc` (정적 파일 폴더 `dist`, 404 페이지 처리)
- Node 버전: `.node-version` 파일(24)
- 도메인을 연결하면 `astro.config.mjs` 의 `site` 를 새 주소로 바꾸세요.

## 이전 기록

- 2026-12-05 티스토리 백업에서 글 751편, 이미지 760장(PNG 1.7GB → WebP 44MB) 이전
- HTML 없이 이미지만 있던 백업 폴더 240개는 `scripts/skipped.txt` 에 목록이 있습니다
