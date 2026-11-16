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
  'X-Ponte-Version': '3.0.0'
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), { status, headers: SECURITY_HEADERS });
}

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: SECURITY_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, '') || '/';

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
