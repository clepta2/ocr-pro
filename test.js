import { OcrPro } from './ocr-pro.js';
import worker from './worker.js';

console.log('🧪 Iniciando Bateria de Testes do OCR & CNH Pro...');

let pass = 0;
function assert(cond, msg) {
  if (!cond) throw new Error('FALHA: ' + msg);
  pass++;
  console.log('  ✅ ' + msg);
}

const cnhOk = OcrPro.validarCnhSenatran('10852385850');
assert(cnhOk.valida === true, 'Valida registro de CNH autêntica pelo Duplo Módulo 11 SENATRAN');

const cnhFake = OcrPro.validarCnhSenatran('10852385899');
assert(cnhFake.valida === false, 'Rejeita CNH com dígito verificador adulterado');

const mrz = OcrPro.decodificarMrzCin();
assert(mrz.ok === true && mrz.padrao === 'ICAO_9303_TD1', 'Decodifica zona MRZ ICAO 9303 da Carteira de Identidade Nacional (CIN)');

const ext = OcrPro.extrairDadosDocumento({ textoOcr: 'CPF 529.982.247-25 CNH 10852385850' });
assert(ext.ok === true && ext.camposExtraidos.cnhValidaSenatran === true, 'Extrai e valida campos estruturados do OCR');

const resHttp = await worker.fetch(new Request('https://api.test/api/ocr/cnh/validar?cnh=10852385850'));
assert(resHttp.status === 200, 'Worker responde HTTP 200 na rota /api/ocr/cnh/validar');

console.log(`\n🎉 Todos os ${pass} testes do OCR Pro passaram com 100% de sucesso!`);
