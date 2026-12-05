// 본문 가독성 정리 (기존 글 일괄 변환 + 새 글 추가에 같이 쓰임)
//
// 1) <br>로 이어 붙인 문단 → 별도 문단으로 나눔
// 2) 긴 문단 → 2~3문장 단위로 나눔 (내용별 줄 띄움)
// 3) 강조 통일: 파란 강조 → <strong class="em-key">, 붉은 강조 → <strong class="em-warn">
// 4) "본 글은 ~ 바랍니다." 안내 문단 → 본문에서 빼서 notice로 돌려줌 (글 맨 위에 강조 표시)
// 5) "#태그 #태그" 문단 → 본문에서 빼서 tags로 돌려줌 (글 아래 따로 표시)
// 6) 빈 문단·티스토리 잔여 속성 정리, 범례 인용에 class="legend"
//
// 여러 번 실행해도 결과가 같다(이미 정리된 글은 그대로).

const BLUE = /^#?(1f6f8b|006dd7|1a5490)$/i;
const RED = /^#?(c0392b|ee2323|ff0010|ef5369)$/i;
const TAG_LINE = /^(#[^\s#]+\s*){3,}$/;
const SPLIT_MIN = 170; // 이 글자 수보다 긴 문단만 나눈다
const CHUNK_TARGET = 110; // 나눈 문단 하나의 목표 길이
const CHUNK_MIN = 45; // 이보다 짧은 꼬리는 앞 문단에 붙인다

const textOf = ($, el) => $(el).text().replace(/ /g, ' ').replace(/\s+/g, ' ').trim();

function colorKind(style = '') {
  const m = style.match(/color:\s*(#[0-9a-f]{3,6})/i);
  if (!m) return null;
  if (BLUE.test(m[1])) return 'key';
  if (RED.test(m[1])) return 'warn';
  return null;
}

/** 강조 통일 */
function normalizeEmphasis($, $root) {
  $root.find('span[style]').each((_, el) => {
    const $s = $(el);
    const kind = colorKind($s.attr('style'));
    if (!kind) return;
    let inner = $s.html();
    // <span><b>…</b></span> → 안쪽 b 벗기기
    const kids = $s.contents();
    if (kids.length === 1 && ['b', 'strong'].includes(kids[0].tagName)) inner = $(kids[0]).html();
    const $p = $s.parent();
    const strong = `<strong class="em-${kind}">${inner}</strong>`;
    // <b><span>…</span></b> → 바깥 b까지 교체
    if (['b', 'strong'].includes($p[0]?.tagName) && $p.contents().length === 1) $p.replaceWith(strong);
    else $s.replaceWith(strong);
  });
  // 중첩된 같은 강조 정리
  $root.find('strong.em-key strong.em-key, strong.em-warn strong.em-warn').each((_, el) => {
    $(el).replaceWith($(el).html());
  });
}

/** <p> 안의 최상위 <br>로 문단 나누기 */
function splitBreaks($, $root) {
  $root.find('p').each((_, el) => {
    const $p = $(el);
    if (!$p.children('br').length) return;
    const parts = [[]];
    $p.contents().each((_, n) => {
      if (n.type === 'tag' && n.tagName === 'br') parts.push([]);
      else parts[parts.length - 1].push(n);
    });
    const html = parts
      .map((nodes) => nodes.map((n) => $.html(n)).join('').trim())
      .filter((h) => h && h.replace(/&nbsp;|\s/g, '') !== '')
      .map((h) => `<p>${h}</p>`)
      .join('\n');
    $p.replaceWith(html || '');
  });
}

/** 긴 문단을 문장 경계에서 나누기 (인라인 태그 안은 자르지 않음) */
function splitLong($, $root) {
  $root.find('p').each((_, el) => {
    const $p = $(el);
    if ($p.parents('li, blockquote, td, th, figure').length) return;
    if (textOf($, el).length <= SPLIT_MIN) return;
    // 최상위 노드를 문장 조각 단위로 펼침
    const pieces = []; // { html, len, end } end=문장 끝
    $p.contents().each((_, n) => {
      if (n.type === 'text') {
        const segs = n.data.split(/(?<=[다요까죠음임함][.?!]|[.?!]["”’'」)]?)(\s+)/);
        for (let i = 0; i < segs.length; i += 2) {
          const t = segs[i] + (segs[i + 1] ?? '');
          if (!t) continue;
          pieces.push({ html: escapeText(t), len: t.trim().length, end: segs[i + 1] !== undefined });
        }
      } else {
        const h = $.html(n);
        pieces.push({ html: h, len: $(n).text().length, end: false });
      }
    });
    const chunks = [];
    let cur = '';
    let len = 0;
    for (const pc of pieces) {
      cur += pc.html;
      len += pc.len;
      if (pc.end && len >= CHUNK_TARGET) {
        chunks.push({ html: cur.trim(), len });
        cur = '';
        len = 0;
      }
    }
    if (cur.trim()) {
      if (chunks.length && len < CHUNK_MIN) chunks[chunks.length - 1].html += ' ' + cur.trim();
      else chunks.push({ html: cur.trim(), len });
    }
    if (chunks.length > 1) $p.replaceWith(chunks.map((c) => `<p>${c.html}</p>`).join('\n'));
  });
}

function escapeText(t) {
  return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/ /g, '&nbsp;');
}

/**
 * @param {import('cheerio').CheerioAPI} $
 * @param {import('cheerio').Cheerio<any>} $root  본문을 감싼 요소
 * @returns {{ notice: string|null, tags: string[] }}
 */
export function formatBody($, $root) {
  // 티스토리 잔여 속성 정리
  $root.find('p').removeAttr('class').removeAttr('data-ke-size').removeAttr('id');
  $root.find('p[style]').each((_, el) => {
    const s = ($(el).attr('style') || '').replace(/text-align:\s*left;?/i, '').trim();
    s ? $(el).attr('style', s) : $(el).removeAttr('style');
  });

  normalizeEmphasis($, $root);
  splitBreaks($, $root);

  let notice = null;
  const tags = [];
  $root.find('p').each((_, el) => {
    const t = textOf($, el);
    if (!t && !$(el).find('img').length) return void $(el).remove(); // 빈 문단
    if (TAG_LINE.test(t)) {
      tags.push(...t.split(/\s+/).map((x) => x.replace(/^#/, '')).filter(Boolean));
      return void $(el).remove();
    }
    if (/^본 글은/.test(t) && /바랍니다\.?$/.test(t)) {
      notice ??= t;
      return void $(el).remove();
    }
    // 문단 끝에 붙어 있는 안내문만 떼어 냄
    const html = $(el).html() || '';
    const m = html.match(/(?:<(?:i|em)>)?\s*(본 글은[^<]*?바랍니다\.?)\s*(?:<\/(?:i|em)>)?/);
    if (m) {
      notice ??= m[1].replace(/\s+/g, ' ').trim();
      const rest = (html.slice(0, m.index) + ' ' + html.slice(m.index + m[0].length)).trim();
      rest ? $(el).html(rest) : $(el).remove();
    }
  });

  // 옛 티스토리 글 링크 → 새 블로그 주소 (글 번호가 같음)
  $root.find('a[href]').each((_, el) => {
    const m = ($(el).attr('href') || '').match(/^https?:\/\/mynews65103\.tistory\.com\/(\d+)\/?$/);
    if (m) $(el).attr('href', `/posts/${m[1]}/`).removeAttr('target');
  });

  // 범례 인용 / 인용 상자로 들어간 안내문
  $root.find('blockquote').each((_, el) => {
    const t = textOf($, el);
    if (/^이 글에서 파란색은/.test(t)) $(el).attr('class', 'legend').removeAttr('data-ke-style');
    else if (/본 글은/.test(t) && /바랍니다\.?$/.test(t) && t.length < 400) {
      notice ??= t.slice(t.indexOf('본 글은'));
      $(el).remove();
    }
  });

  splitLong($, $root);

  return { notice, tags: [...new Set(tags)] };
}
