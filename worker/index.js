// /videos/* 요청만 여기로 온다. R2 버킷에 있으면 R2에서, 없으면 예전처럼 배포에 든 파일에서 보낸다.
const TYPES = { mp4: 'video/mp4', webm: 'video/webm' };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/videos/') || !env.VIDEOS) return env.ASSETS.fetch(request);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method Not Allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    const key = decodeURIComponent(url.pathname.slice(1));
    const headers = new Headers({
      'accept-ranges': 'bytes',
      'cache-control': 'public, max-age=3600',
      'content-type': TYPES[key.split('.').pop().toLowerCase()] ?? 'application/octet-stream',
    });

    if (request.method === 'HEAD') {
      const head = await env.VIDEOS.head(key);
      if (!head) return env.ASSETS.fetch(request);
      headers.set('etag', head.httpEtag);
      headers.set('content-length', String(head.size));
      return new Response(null, { headers });
    }

    const wantsRange = request.headers.has('range');
    let object;
    try {
      object = await env.VIDEOS.get(key, { onlyIf: request.headers, range: request.headers });
    } catch {
      // 파일 끝을 넘는 구간 요청
      const head = await env.VIDEOS.head(key);
      if (!head) return env.ASSETS.fetch(request);
      return new Response('Range Not Satisfiable', { status: 416, headers: { 'content-range': `bytes */${head.size}` } });
    }
    if (!object) return env.ASSETS.fetch(request);
    const from = /^bytes=(\d+)-/.exec(request.headers.get('range') ?? '');
    if (from && Number(from[1]) >= object.size) return new Response('Range Not Satisfiable', { status: 416, headers: { 'content-range': `bytes */${object.size}` } });
    headers.set('etag', object.httpEtag);
    if (!('body' in object) || !object.body) return new Response(null, { status: request.headers.has('if-match') || request.headers.has('if-unmodified-since') ? 412 : 304, headers });

    if (wantsRange && object.range) {
      const r = object.range;
      const start = r.suffix !== undefined ? Math.max(0, object.size - r.suffix) : (r.offset ?? 0);
      const end = r.suffix !== undefined ? object.size - 1 : Math.min(object.size, start + (r.length ?? object.size - start)) - 1;
      headers.set('content-range', `bytes ${start}-${end}/${object.size}`);
      headers.set('content-length', String(end - start + 1));
      return new Response(object.body, { status: 206, headers });
    }
    headers.set('content-length', String(object.size));
    return new Response(object.body, { headers });
  },
};
