/**
 * worker.js — Cloudflare Worker Anycast para OCR Documental, CNH & CIN Pro API
 *
 * @license MIT
 */

import { OcrPro } from './ocr-pro.js';

const SECURITY_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key',
  'Access-Control-Max-Age': '86400',
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-API-Version': '1.0.0'
};

const ipBuckets = new Map();
function checkRateLimit(ip, limit = 60) {
  const now = Date.now();
  let b = ipBuckets.get(ip);
  if (!b || now > b.resetAt) { b = { count: 1, resetAt: now + 60000 }; ipBuckets.set(ip, b); return { ok: true, remaining: limit - 1 }; }
  b.count++;
  return b.count > limit ? { ok: false, remaining: 0 } : { ok: true, remaining: limit - b.count };
}

function jsonResponse(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data, null, 2), { status, headers: { ...SECURITY_HEADERS, ...extra } });
}

export default {
  async fetch(request) {
    if (!['GET', 'HEAD', 'POST', 'OPTIONS'].includes(request.method)) {
      return new Response(JSON.stringify({ ok: false, error: 'METODO_NAO_PERMITIDO', mensagem: 'API somente leitura: metodo nao permitido.' }), { status: 405, headers: { 'Content-Type': 'application/json; charset=utf-8', Allow: 'GET, HEAD, POST, OPTIONS', 'Access-Control-Allow-Origin': '*' } });
    }
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: SECURITY_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, '') || '/';
    const ip = request.headers.get('cf-connecting-ip') || '127.0.0.1';
    const rl = checkRateLimit(ip, 60);
    if (!rl.ok && path !== '/health') {
      return jsonResponse({ ok: false, error: 'RATE_LIMIT_EXCEEDED' }, 429, { 'Retry-After': '60', 'X-RateLimit-Limit': '60', 'X-RateLimit-Remaining': '0' });
    }

    if (path === '/' || path === '/health' || path === '/status' || path === '/api/ocr/health') {
      return jsonResponse({
        ok: true,
        service: 'OCR Documental, CNH & CIN Pro API',
        version: '1.0.0',
        status: 'online',
        rotas: [
          'GET /api/ocr/cnh/validar?cnh=...',
          'POST /api/ocr/extrair',
          'POST /api/ocr/mrz'
        ]
      });
    }

    if (path === '/api/ocr/cnh/validar' || path === '/api/cnh/validar') {
      const cnh = url.searchParams.get('cnh') || '';
      const res = OcrPro.validarCnhSenatran(cnh);
      return jsonResponse({ ok: true, ...res });
    }

    if (path === '/api/ocr/mrz') {
      let mrz = url.searchParams.get('mrz') || '';
      if (request.method === 'POST') {
        try {
          const b = await request.json();
          mrz = b.mrz || mrz;
        } catch (_) {}
      }
      return jsonResponse(OcrPro.decodificarMrzCin(mrz));
    }

    if (path.startsWith('/api/ocr')) {
      let textoOcr = url.searchParams.get('texto') || '';
      let tipo = url.searchParams.get('tipo') || 'CNH';
      if (request.method === 'POST') {
        try {
          const b = await request.json();
          textoOcr = b.textoOcr || b.texto || textoOcr;
          tipo = b.tipo || tipo;
        } catch (_) {}
      }
      return jsonResponse(OcrPro.extrairDadosDocumento({ textoOcr, tipo }));
    }

    return jsonResponse({ ok: false, error: 'NOT_FOUND' }, 404);
  }
};
