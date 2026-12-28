// 사이드 배너 설정: 문구·주소를 여기서 바꾸면 전체 페이지에 반영됩니다.

/** 왼쪽: 상담 배너 (url을 ''로 두면 숨김) */
export const CONTACT_BANNER = {
  // 2026-12-28 임시 숨김. 복원 시 아래 originalUrl 값을 url에 되돌리면 됨.
  // originalUrl: 'https://open.kakao.com/me/bo_chung_gi_',
  url: '',
  eyebrow: '카카오톡 1:1',
  title: '궁금한 점 물어보기',
  text: '보험금 청구가 막막할 때 편하게 물어보세요',
  button: '오픈채팅 열기',
};

/** 오른쪽: 생활 정보 사이트 배너 */
export type InfoBanner = {
  url: string;
  title: string;
  text: string;
  org: string;
  icon: 'search' | 'won' | 'cross' | 'heart' | 'doc';
  color: string; // 포인트 색
};

export const INFO_BANNERS: InfoBanner[] = [
  {
    url: 'https://cont.insure.or.kr/',
    title: '숨은 보험금 찾기',
    text: '내 이름으로 된 모든 보험과 안 찾아간 보험금을 한 번에 조회',
    org: '내보험찾아줌 · 생명·손해보험협회',
    icon: 'search',
    color: '#1f6f8b',
  },
  {
    url: 'https://www.hira.or.kr/',
    title: '병원비 비교',
    text: '도수치료·MRI 등 병원별 비급여 진료비를 미리 비교',
    org: '건강보험심사평가원',
    icon: 'won',
    color: '#2f7d4f',
  },
  {
    url: 'https://www.e-gen.or.kr/',
    title: '지금 문 연 병원·약국',
    text: '밤·주말·공휴일에 진료하는 응급실과 약국 찾기',
    org: '응급의료포털 E-Gen',
    icon: 'cross',
    color: '#c0392b',
  },
  {
    url: 'https://www.nhis.or.kr/',
    title: '건강검진·본인부담금',
    text: '올해 건강검진 대상인지, 병원비 본인부담 상한액 확인',
    org: '국민건강보험공단',
    icon: 'heart',
    color: '#b5651d',
  },
  {
    url: 'https://www.gov.kr/',
    title: '증명서·정부 혜택',
    text: '주민등록등본 같은 증명서 발급과 받을 수 있는 지원금 조회',
    org: '정부24',
    icon: 'doc',
    color: '#5b4b9a',
  },
];
