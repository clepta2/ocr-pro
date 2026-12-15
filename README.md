# ocr-pro

Extrator estruturado de campos a partir de **texto OCR já pronto**, validador
matemático de CNH e decodificador de MRZ (ICAO 9303), em JavaScript para
Cloudflare Workers, com um SDK local em módulo ES.

> **Estado atual: sem deployment confirmado.** Em 2026-12-15, nenhum Worker
> deste projeto foi encontrado nas contas Cloudflare conectadas que foram
> checadas, e **não há host público publicado nem prometido**. O
> `wrangler.toml` do repositório é apenas configuração pretendida — ele não
> prova que algo esteja no ar. Não envie documentos reais para nenhum
> endereço presumido deste projeto.

## O que ele é — e o que ele não é

- É um **extrator de texto**: recebe texto que um OCR externo já produziu e
  procura campos nele com expressões regulares. **Não há rota de imagem** e
  ele não faz OCR de foto/documento escaneado.
- A validação de CNH é **matemática e local** (duplo módulo 11, padrão
  SENATRAN): ela confere dígitos verificadores, **não** consulta órgão
  oficial, não confirma autenticidade do documento nem situação do condutor.
- O decodificador de MRZ apenas **interpreta as linhas informadas**
  (formato TD1, 3 linhas, usado na CIN); não valida documento físico.
- Não é serviço de KYC pronto para produção: faltam autenticação, limites
  de uso e redação de dados pessoais no código atual (ver
  [Segurança e privacidade](#segurança-e-privacidade-lgpd)).

## Stack e estrutura

- **Linguagem:** JavaScript (módulos ES, `"type": "module"`).
- **Runtime alvo:** Cloudflare Workers (`worker.js` + `wrangler.toml`,
  nome configurado `ocr-pro-api`, `compatibility_date = "2026-10-01"`,
  observability ligada, variáveis `SERVICE_NAME` / `ENVIRONMENT` /
  `API_VERSION`). **Sem bindings** declarados (sem KV, D1, R2 ou filas):
  o processamento atual é em memória, sem armazenamento próprio.
- **Versão declarada:** `1.0.0` (`package.json` e `API_VERSION`).
- **Dependências:** nenhuma declarada no `package.json` (nem o Wrangler);
  rodar localmente exige instalar/configurar a ferramenta por fora.

| Arquivo | Papel |
| --- | --- |
| `ocr-pro.js` | SDK/núcleo: `validarCnhSenatran`, `decodificarMrzCin`, `extrairDadosDocumento` (exportados também como objeto `OcrPro`) |
| `worker.js` | Entrada HTTP do Worker: roteamento, CORS e headers de segurança básicos |
| `wrangler.toml` | Configuração pretendida do Worker (não é prova de deployment) |
| `index.html` | Página estática de demonstração |
| `package.json` | Metadados e scripts (`test`, `security:check`) |
| `test.js`, `scripts/` | Teste e checagem de segurança do repositório |

## Rotas reais no código atual

| Método e rota | Entrada | Comportamento atual |
| --- | --- | --- |
| `GET /`, `/health`, `/status`, `/api/ocr/health` | — | Status e lista resumida de rotas |
| `GET /api/ocr/cnh/validar` (alias `/api/cnh/validar`) | query `cnh` | Valida os dígitos verificadores — **documento na URL: risco de log/cache, ver abaixo** |
| `POST /api/ocr/mrz` | JSON `{ "mrz": "..." }` (também aceita query) | Decodifica as linhas MRZ; **sem MRZ, devolve decodificação de exemplo** |
| `POST /api/ocr/extrair` | JSON `{ "textoOcr": "...", "tipo": "CNH" }` (também aceita query `texto`/`tipo`) | Extrai CPF, registro de CNH, datas e CEP do texto, quando presentes |

Observações honestas sobre o roteamento atual:

- Qualquer caminho iniciado por `/api/ocr` que não seja os acima cai no
  extrator genérico; não há uma lista fechada de rotas de extração.
- JSON inválido é ignorado silenciosamente e a resposta pode vir `200`
  mesmo sem nenhum campo encontrado. Não trate `200` como "extraiu algo".
- Não há autenticação aplicada, apesar de os headers permitirem
  `Authorization` / `x-api-key`, e o CORS atual é aberto (`*`).

## Uso (exemplos fictícios e redigidos)

Como não há host publicado, os exemplos usam um placeholder. **Nunca**
substitua os valores redigidos por documento real em ambiente público,
compartilhado ou sem as proteções da seção de segurança.

Saúde do serviço (quando existir um host aprovado pelo dono):

```bash
curl "https://<HOST_NAO_PUBLICADO>/health"
```

Extração a partir de texto OCR (valor fictício e redigido):

```bash
curl -X POST "https://<HOST_NAO_PUBLICADO>/api/ocr/extrair" \
  -H "Content-Type: application/json" \
  -d '{"textoOcr": "<texto-ocr-redigido>", "tipo": "CNH"}'
```

Resposta **ilustrativa e redigida** (não literal — o código atual devolve os
campos completos, o que é justamente um dos riscos listados abaixo):

```json
{
  "ok": true,
  "tipoDocumento": "CNH",
  "camposExtraidos": {
    "cpf": "***",
    "registroCnh": "***",
    "cnhValidaSenatran": null,
    "datasDetectadas": [],
    "cepComprovante": "***"
  }
}
```

MRZ (linhas fictícias e redigidas):

```bash
curl -X POST "https://<HOST_NAO_PUBLICADO>/api/ocr/mrz" \
  -H "Content-Type: application/json" \
  -d '{"mrz": "<linhas-mrz-redigidas>"}'
```

Validação de CNH: a rota atual é `GET` com o número na query string.
**Não use essa rota com documento real** — URL vai para log, cache e
histórico. Ela está documentada aqui só para transparência do estado
atual; a forma segura (POST com corpo redigido em log) ainda precisa ser
implementada e aprovada antes de qualquer uso.

Uso local do SDK, sem rede, com valores mantidos fora do código:

```js
import { OcrPro } from './ocr-pro.js';

const resultado = OcrPro.extrairDadosDocumento({
  textoOcr: process.env.TEXTO_OCR_REDACTED,
  tipo: 'CNH',
});
// Trate `resultado` como dado pessoal: não logue, não persista sem necessidade.
```

## Segurança e privacidade (LGPD)

Os campos tratados aqui (CPF, CNH, CEP, datas, nome no MRZ) são **dados
pessoais**. Quem operar este código é responsável por finalidade, base
legal, minimização, retenção e direitos do titular nos termos da LGPD.
Este README não é parecer jurídico.

Riscos conhecidos do código atual, antes de qualquer deployment:

1. **Sem redação (redact):** extração devolve CPF/CNH/CEP/datas completos;
   a validação devolve a CNH informada e o dígito verificador esperado; o
   MRZ devolve nome. Resposta completa só faria sentido, se um dia, com
   chave do próprio cliente — nunca em rota pública.
2. **Documento na URL:** a validação de CNH (e opções por query nas outras
   rotas) expõe dado pessoal a logs — inclusive com observability ligada —
   caches e histórico. Dado pessoal não deve trafegar em query string.
3. **MRZ vazio devolve exemplo:** sem linhas informadas, a resposta traz
   uma decodificação de demonstração. Isso pode ser confundido com dado
   real e deve virar erro explícito.
4. **Sem limites antiabuso:** não há limite por IP, limite de tamanho de
   corpo nem autenticação no código atual.
5. **Erros silenciosos:** JSON inválido e texto sem campos podem responder
   `200`, mascarando falha de integração.

Regras mínimas para qualquer uso futuro:

- Não enviar documento real para host público, de teste ou de terceiros
  sem avaliação de privacidade e autorização do dono do projeto.
- Não registrar (log) texto OCR, documento, MRZ nem resposta completa.
- Preferir presença/validade de campo e valores mascarados (`***`) a
  campo completo; coletar só o necessário para a finalidade declarada.
- Definir retenção zero por padrão: processar em memória e descartar.
- Restringir CORS e exigir credencial por cliente antes de expor rota.

### Preview antiabuso (local, não publicado)

Existe um preview local, fora deste repositório e **sem deployment**, que
testou uma direção mais segura: redação total sempre ativa (cliente não
consegue desligar), limite por IP, teto de tamanho de corpo e de texto,
rejeição de imagem, erros explícitos para JSON inválido/texto sem campos/
MRZ vazio e validação de CNH só por POST. Ele passou em smoke test
sintético local (7 de 7, sem rede e sem dado pessoal). Isso é **proposta
validada localmente**, não comportamento do código atual nem promessa de
publicação: limite por IP em memória, por exemplo, não basta em produção
(exigiria binding de rate limiting ou regra de WAF).

## Limites conhecidos

- Extração por regex: reconhece padrões de CPF, CNH de 11 dígitos, datas
  `dd/mm/aaaa` e CEP no texto; não entende layout, não corrige OCR ruim e
  pode capturar número parecido que não é o campo esperado.
- Sem OCR de imagem, sem leitura de QR/barras e sem conferência com base
  oficial de nenhum órgão.
- Sem autenticação, cota, limite de corpo ou redação no código atual
  (ver riscos acima).
- Sem testes de carga ou garantia de latência publicados; nenhuma
  promessa de desempenho é feita neste README.
- Página estática e Worker ainda não foram validados em host real, porque
  não há deployment confirmado.

## Antes de publicar (decisões do dono)

1. Em qual conta Cloudflare o Worker deve morar e qual host será oficial.
2. Redação total como padrão público e, se houver campo completo, somente
   com credencial do cliente e registro de finalidade.
3. Limite global real (binding de rate limiting ou WAF), teto de corpo e
   remoção das rotas que aceitam documento em query string.
4. Remoção da decodificação de exemplo do MRZ vazio e códigos de erro
   explícitos para entrada inválida.
5. Revisão de privacidade/LGPD e definição da licença (abaixo).

## Licença

**Pendente de definição do dono.** Não há arquivo `LICENSE` na raiz do
repositório, e o campo de licença do `package.json` ainda precisa ser
confirmado e acompanhado do texto correspondente. Até lá, este README não
concede direito de uso, cópia ou redistribuição do código.
