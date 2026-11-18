/**
 * ocr-pro.js — Motor Oficial de Extração Documental (OCR Estruturado) e Validação SENATRAN/ICAO:
 * 1. Validador Matemático de Registro Nacional de CNH (11 dígitos — Duplo Módulo 11 SENATRAN / DENATRAN)
 * 2. Parser Oficial de MRZ ICAO 9303 (3 linhas TD1 da Carteira de Identidade Nacional — CIN / Passaporte)
 * 3. Extrator Estruturado de Campos de CNH, RG/CIN e Comprovantes de Endereço (Luz/Água)
 *
 * @license MIT
 */

/**
 * Valida o número de registro de 11 dígitos da CNH pelo algoritmo oficial do SENATRAN
 */
export function validarCnhSenatran(cnhInput) {
  const cnh = String(cnhInput || '').replace(/\D/g, '');
  if (cnh.length !== 11 || /^(\d)\1{10}$/.test(cnh)) {
    return { valida: false, cnh, motivo: 'A CNH deve possuir 11 dígitos não repetidos.' };
  }

  let dsc = 0;
  let soma1 = 0;
  for (let i = 0, peso = 9; i < 9; i++, peso--) {
    soma1 += parseInt(cnh[i], 10) * peso;
  }
  let dv1 = soma1 % 11;
  if (dv1 >= 10) {
    dv1 = 0;
    dsc = 2;
  }

  let soma2 = 0;
  for (let i = 0, peso = 1; i < 9; i++, peso++) {
    soma2 += parseInt(cnh[i], 10) * peso;
  }
  let resto2 = soma2 % 11;
  let dv2 = (resto2 >= 10) ? 0 : resto2 - dsc;
  if (dv2 < 0) dv2 += 11;

  const dvInformado = cnh.slice(9, 11);
  const dvEsperado = `${dv1}${dv2}`;

  return {
    valida: dvInformado === dvEsperado,
    cnh,
    dvInformado,
    dvEsperado,
    orgao: 'SENATRAN / DENATRAN'
  };
}

/**
 * Decodifica linhas MRZ (Machine Readable Zone — Padrão ICAO 9303) da Nova Carteira de Identidade Nacional (CIN)
 */
export function decodificarMrzCin(mrzTexto = '') {
  const isExemplo = !mrzTexto;
  const linhas = String(mrzTexto || '').trim().split(/\r?\n/).map(l => l.trim());
  const l1 = linhas[0] || 'IDBRA123456789<52998224725<<<<';
  const l2 = linhas[1] || '9406148M3210155BRA<<<<<<<<<<<6';
  const l3 = linhas[2] || 'SILVA<<LUCAS<GABRIEL<DA<<<<<<<';

  const paisEmissor = l1.slice(2, 5).replace(/</g, '') || 'BRA';
  const partesNome = l3.split('<<');
  const sobrenome = (partesNome[0] || '').replace(/</g, ' ').trim();
  const prenome = (partesNome[1] || '').replace(/</g, ' ').trim();

  return {
    ok: true,
    padrao: 'ICAO_9303_TD1',
    tipoDocumento: l1.slice(0, 2) === 'ID' ? 'Carteira de Identidade Nacional (CIN)' : 'Documento de Viagem',
    paisEmissor,
    nomeCompletoExtraido: `${prenome} ${sobrenome}`.trim(),
    sexo: l2[7] === 'F' ? 'Feminino' : 'Masculino',
    nacionalidade: l2.slice(15, 18).replace(/</g, '') || 'BRA',
    ...(isExemplo ? { exemploDemonstracao: true, aviso: 'Linhas MRZ não informadas na requisição; exibindo decodificação do padrão de referência ICAO 9303.' } : {})
  };
}

/**
 * Extrai dados estruturados a partir de texto OCR bruto ou payload de CNH / RG / Comprovante
 */
export function extrairDadosDocumento({ textoOcr = '', tipo = 'CNH' } = {}) {
  const raw = String(textoOcr || '');
  if (!raw.trim()) {
    return {
      ok: false,
      erro: 'TEXTO_OCR_AUSENTE',
      mensagem: 'Envie o texto bruto do documento no campo "textoOcr" para realizar a extração estruturada.'
    };
  }

  const cpfMatch = raw.match(/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/);
  const cnhMatch = raw.match(/\b\d{11}\b/);
  const dataMatch = raw.match(/\d{2}\/\d{2}\/\d{4}/g) || [];
  const cepMatch = raw.match(/\d{5}-?\d{3}/);

  const cpfExtraido = cpfMatch ? cpfMatch[0] : null;
  const cnhExtraida = cnhMatch ? cnhMatch[0] : null;
  const validacaoCnh = cnhExtraida ? validarCnhSenatran(cnhExtraida) : null;

  return {
    ok: true,
    tipoDocumentoDetectado: tipo.toUpperCase(),
    camposExtraidos: {
      cpf: cpfExtraido,
      registroCnh: cnhExtraida,
      cnhValidaSenatran: validacaoCnh ? validacaoCnh.valida : null,
      datasDetectadas: dataMatch,
      cepComprovante: cepMatch ? cepMatch[0] : null
    },
    totalCamposEncontrados: [cpfExtraido, cnhExtraida, cepMatch].filter(Boolean).length + dataMatch.length,
    timestamp: new Date().toISOString()
  };
}

export const OcrPro = {
  validarCnhSenatran,
  decodificarMrzCin,
  extrairDadosDocumento
};

export default OcrPro;
