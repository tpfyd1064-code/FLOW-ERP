// Shared API relay. Local Vite is loopback-only; hosted callers must supply an authorization guard.
const ACTIONS = new Set(['items.list', 'items.create', 'items.update', 'items.delete', 'inventory.snapshot', 'movements.create','partners.create','partners.update','partners.delete','orders.create','orders.receive','orders.cancel','bom.create','bom.update','bom.delete','production.create','items.archive','items.restore','bom.archive','bom.restore','bom.revise','catalog.search','items.import','settings.get','settings.save','partners.status','public.industries','public.pps']);
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;
const LOCAL_IP = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
function send(res, status, result) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(result));
}
function fail(res, status, message) {
  send(res, status, {success: false, message});
}
export function erpMiddleware(env, fetcher = globalThis.fetch, authorize = null) {
  const token = env.ERP_API_TOKEN;
  let url;
  try {
    const u = new URL(env.GAS_API_URL);
    if (u.origin === 'https://script.google.com' &&
        /^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(u.pathname) &&
        !u.search && !u.hash && !u.username && !u.password) url = u.href;
  } catch {}
  return async (req, res) => {
    const host = req.headers.host || '';
    if (authorize ? !authorize(req) : (!LOCAL_IP.has(req.socket.remoteAddress) || !LOCAL_HOST.test(host) ||
        (req.headers.origin && req.headers.origin !== 'http://' + host))) {
      return authorize ? fail(res, 401, '관리자 로그인 후 이용하세요.') : fail(res, 403, '로컬 개발 환경에서만 사용할 수 있습니다.');
    }
    if (req.method !== 'POST') return fail(res, 405, 'POST 요청만 허용됩니다.');
    if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) {
      return fail(res, 415, 'JSON 요청만 허용됩니다.');
    }
    if (!url || !token || token.length < 32) {
      return fail(res, 503, '서버 환경변수 GAS_API_URL 및 ERP_API_TOKEN을 확인하세요. URL은 /exec로 끝나야 합니다.');
    }
    let body;
    try {
      if (req.body !== undefined) {
        const raw = typeof req.body === 'string' ? req.body : Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body);
        if (Buffer.byteLength(raw) > 256 * 1024) return fail(res, 413, '요청이 너무 큽니다.');
        body = JSON.parse(raw);
      } else {
      const chunks = [];
      let length = 0;
      for await (const chunk of req) {
        length += chunk.length;
        if (length > 256 * 1024) {
          return fail(res, 413, '요청이 너무 큽니다.');
        }
        chunks.push(chunk);
      }
      body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      }
    } catch {
      return fail(res, 400, '요청 형식을 확인하세요.');
    }
    if (!body || !ACTIONS.has(body.action)) return fail(res, 400, '지원하지 않는 요청입니다.');
    try {
      const response = await fetcher(url, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ action: body.action, data: body.data, token }),
        redirect: 'follow',
        signal: AbortSignal.timeout(45000),
      });
      if (!response.ok) return fail(res, 502, 'Google Apps Script 응답 오류: HTTP ' + response.status);
      let result;
      try { result = await response.json(); }
      catch { return fail(res, 502, 'JSON 응답이 아닙니다. 웹 앱 URL과 액세스 권한(모든 사용자)을 확인하세요.'); }
      if (!result || typeof result.success !== 'boolean') return fail(res, 502, 'API 응답 형식이 올바르지 않습니다.');
      if (!result.success) return fail(res, 400, String(result.message || 'ERP 요청 실패').split(token).join('[숨김]'));
      // Only forward the supported public data fields; never forward raw secrets.
      if (body.action === 'items.list') {
        if (!Array.isArray(result.data)) return fail(res, 502, '품목 목록 형식이 올바르지 않습니다.');
        const fields = ['id','name','category','barcode','specification','unit','stock','min','cost','salePrice','location','dataSource','createdAt','archivedAt'];
        return send(res, 200, {success:true,data:result.data.map(item => Object.fromEntries(fields.map(k => [k,item[k]])))});
      }
      if (body.action === 'inventory.snapshot') {
        const d = result.data;
        if (!d || !Array.isArray(d.items) || !Array.isArray(d.moves) || !Array.isArray(d.partners) || !Array.isArray(d.orders) || !Array.isArray(d.boms) || !Array.isArray(d.production)) {
          return fail(res, 502, '재고 데이터 형식이 올바르지 않습니다.');
        }
        const pick=(rows,fields)=>rows.map(row=>Object.fromEntries(fields.map(k=>[k,row[k]])));
        return send(res,200,{success:true,data:{
          items:pick(d.items,['id','name','category','barcode','specification','unit','stock','min','cost','salePrice','location','dataSource','createdAt','archivedAt']),
          moves:pick(d.moves,['id','date','item','type','qty','partner','referenceId','memo']),
          partners:pick(d.partners,['id','name','businessNumber','type','representative','phone','email','address','businessStatus']),
          orders:pick(d.orders,['id','date','partner','item','qty','unitPrice','status']),
          boms:d.boms.map(b=>({id:b.id,product:b.product,createdAt:b.createdAt,archivedAt:b.archivedAt,parts:pick(b.parts,['item','qty'])})),
          production:pick(d.production,['id','date','bom','product','qty','status'])
        }});
      }
      if (['catalog.search','items.import','settings.get','settings.save','partners.status','public.industries','public.pps'].includes(body.action)) {
        // These newly added actions return normalized, explicitly selected fields from Router.gs.
        return send(res,200,{success:true,data:result.data});
      }
      return send(res, 200, {success:true,data:{id:String(result.data?.id || ''),name:String(result.data?.name || ''),stock:result.data?.stock}});
    } catch {
      return fail(res, 502, 'Google Apps Script 연결에 실패했습니다. 저장 요청이었다면 재조회로 등록 여부를 먼저 확인하세요.');
    }
  };
}
