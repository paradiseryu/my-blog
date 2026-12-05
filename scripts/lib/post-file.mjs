// 글 파일(.md) 읽기/쓰기: 머리말(JSON 값의 YAML) + <div class="tt-body"> 본문

const ORDER = ['title', 'date', 'category', 'tags', 'description', 'notice', 'thumbnail', 'tistoryId', 'draft'];

export function splitPost(src) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) throw new Error('머리말(---)을 찾지 못했습니다');
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z]+):\s*(.*)$/);
    if (!kv) continue;
    const raw = kv[2].trim();
    try {
      data[kv[1]] = JSON.parse(raw);
    } catch {
      data[kv[1]] = raw.replace(/^['"]|['"]$/g, '');
    }
  }
  let body = m[2].trim();
  const w = body.match(/^<div class="tt-body">\s*([\s\S]*?)\s*<\/div>\s*$/);
  if (w) body = w[1];
  return { data, body };
}

/** 본문은 빈 줄 없이 한 HTML 블록으로 써서 마크다운 처리를 피한다 */
export function joinPost(data, bodyHtml) {
  const keys = [...ORDER.filter((k) => k in data), ...Object.keys(data).filter((k) => !ORDER.includes(k))];
  const fm = keys
    .filter((k) => data[k] !== undefined && data[k] !== null)
    .map((k) => `${k}: ${JSON.stringify(data[k])}`)
    .join('\n');
  const body = bodyHtml
    .replace(/>\s*(<(p|h[1-6]|figure|blockquote|ul|ol|table|hr|div)\b)/g, '>\n$1')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n');
  return `---\n${fm}\n---\n\n<div class="tt-body">\n${body}\n</div>\n`;
}
