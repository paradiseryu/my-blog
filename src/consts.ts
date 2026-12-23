// 사이트 기본 정보: 여기만 바꾸면 전체에 반영됩니다.
export const SITE_TITLE = '생소하지만 타먹을수 있는 보험';
export const SITE_DESCRIPTION =
  '실손·질병·상해 보험, 내 증권에 숨어 있는 보장과 실제 청구 사례를 쉽게 풀어 드립니다.';
export const POSTS_PER_PAGE = 20;

// 검색엔진 소유 확인 코드 (HTML 태그 방식의 content="..." 값만 넣으세요)
export const GOOGLE_SITE_VERIFICATION = 'b0A43nXOG_TnjKdsc-dMiWKalLgqFHUUjKayswIEF38';
export const NAVER_SITE_VERIFICATION = '0bfc4e2711ec2faff5026efa1112c83bef7c2d39';

// 카테고리 이름 → 주소(영문 슬러그). 새 카테고리를 만들면 여기에 한 줄 추가하세요.
export const CATEGORY_SLUGS: Record<string, string> = {
  '이런 상황에도 보험이?': 'insurance-situations', // 갈래 A: 생활습관·질병·사고
  '어려운 보험용어??': 'insurance-terms', // 갈래 B: 보험 용어·특약·제도
  '실제 청구 사례': 'claim-cases',
  미분류: 'etc',
};

export function categorySlug(name: string): string {
  return CATEGORY_SLUGS[name] ?? encodeURIComponent(name.replace(/\s+/g, '-'));
}

export function formatDate(d: Date): string {
  return d.toLocaleDateString('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}
