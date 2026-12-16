# OCR Pro — validador/parser de documentos (sem OCR de imagem)

> **Estado honesto (2026-12-15): este repositório não faz OCR.**
> Não há motor de leitura de imagem (sem Tesseract, sem Workers AI, sem
> upload de foto). O que existe é parsing/validação de texto já extraído:
> dígito verificador de CNH (SENATRAN, duplo módulo 11), decodificação de
> MRZ ICAO 9303 (CIN/passaporte) e extração de campos de um texto OCR
> fornecido pelo chamador.

## Rotas

- `GET /health`
- `GET /api/ocr/cnh/validar?cnh=...` — só o dígito verificador; não prova
  que a CNH existe nem está válida no SENATRAN.
- `POST /api/ocr/mrz` — `{ "mrz": "..." }`
- `POST /api/ocr/extrair` — `{ "textoOcr": "...", "tipo": "CNH" }`

Sem chave obrigatória; cota de 60 req/min por IP; escrita recusada (405).
Prefira POST para documento pessoal (GET fica em log de URL). Nada é
armazenado pelo Worker.

## Para OCR de verdade (decisão do dono)

Exigiria um motor (ex.: Workers AI / serviço externo) com custo por imagem,
limite de tamanho/tipo, antiabuso mais forte e política de retenção zero
de documento pessoal. Não está implementado aqui.

## Licença

MIT — ver `LICENSE` (licença já declarada em `package.json`).
