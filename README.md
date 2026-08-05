# MWTECH

LP da empresa MW TECH — site institucional estático, sem build.

**Assinatura:** Tecnologia construída para funcionar.

## Rodar

Não há dependências nem etapa de build. Abrir `index.html` já funciona, mas os
caminhos relativos e o `mailto:` se comportam melhor sob um servidor:

```bash
python -m http.server 8080
# http://localhost:8080
```

## Estrutura

```text
index.html            página inteira (6 seções + header + rodapé), sprite de ícones e JSON-LD
index.md              versão markdown — DERIVADA, não editar (ver "Agentes")
robots.txt            regras de crawl, incluindo crawlers de IA
sitemap.xml           uma URL; atualizar o lastmod a cada publicação
assets/               marca: símbolo, símbolo mono e wordmark (SVG)
scripts/site.js       menu mobile e validação do formulário
styles/
  tokens/             design tokens do design system MWTECH — cópia fiel
  components.css      Button, Icon, Card, Tag, Badge, Stat, Step, campos de form
  site.css            composição das seções + breakpoints
tools/                build-markdown.mjs — gera o index.md a partir do HTML
deploy/               vhost do nginx e script de publicação
```

## Design system

A página é a implementação de `LandingPage.dc.html` do projeto de design
**MWTECH** no Claude Design (design system `mwtech-design-system-0264779e`).

Os arquivos em `styles/tokens/` são cópia verbatim dos tokens do sistema, para
que uma reimportação futura dê diff limpo. As únicas mudanças em relação ao
original estão comentadas no próprio arquivo:

- `fonts.css` — o `@import` do Google Fonts virou `<link>` no `<head>`
  (um `@import` dentro de CSS já linkado serializa o download e atrasa o
  primeiro render). As variáveis de família seguem idênticas.
- `colors.css` — `--grid-line` passa a inverter no escopo `data-theme="light"`,
  para o motivo de grid não sumir em seção clara.
- `elevation.css` — no escopo claro, `--inner-top` é desligado e as sombras
  apontam para as variantes `--shadow-light-*`, conforme a regra do sistema
  ("no escuro, borda + highlight; no claro, sombra suave").

**Regra ao editar:** nenhum hex direto em `components.css` / `site.css` — só os
aliases semânticos (`--text-body`, `--surface-card`, `--border-subtle`…). É o
que faz o escopo `data-theme="light"` funcionar sem duplicar CSS.

### Ícones

Lucide 0.469.0, embutidos como `<symbol>` no topo do `index.html` e usados via
`<svg class="mw-icon"><use href="#i-nome"/></svg>`. O traço vem do CSS, então o
ícone herda `currentColor` e nunca aparece em duas cores. Para acrescentar um
ícone, copie o `<path>` do Lucide para um novo `<symbol>` com
`viewBox="0 0 24 24"`.

## O que ainda precisa de decisão

- **Formulário de contato não tem backend.** O `submit` valida os campos e
  compõe um `mailto:` para `mat.waibel@gmail.com` — endereço que já aparece na
  própria página. Para plugar um endpoint real (n8n, API própria, form
  service), trocar o corpo de `enviar()` em `scripts/site.js` por um `fetch`;
  a validação continua valendo.
- **Cases, telefone, e-mail e métricas** vieram do template de design e estão
  marcados lá como exemplos. Conferir antes de publicar.
- **Sem imagem de Open Graph.** `og:image` foi omitido de propósito: nenhuma
  arte foi produzida ainda.

## Agentes e buscadores

O que está implementado, e por quê:

- **`robots.txt`** — política aberta, com entradas explícitas para os crawlers
  de IA e uma linha `Content-Signal: search=yes, ai-input=yes, ai-train=yes`.
  Os user-agents da Anthropic são `ClaudeBot`, `Claude-SearchBot` e
  `Claude-User`; **`Claude-Web` não existe mais** na documentação, apesar de
  ainda aparecer em muitas listas de terceiros.
- **`sitemap.xml`** — uma URL só, referenciada pelo `robots.txt`.
- **JSON-LD** (`ProfessionalService`) no `<head>` do `index.html`, com os seis
  serviços, contato e área de atuação. É o que buscadores e assistentes de
  fato consomem hoje.
- **Negociação de Markdown** — `Accept: text/markdown` em `/` devolve o
  `index.md` com `Content-Type: text/markdown; charset=utf-8` e
  `Vary: Accept`; navegador continua recebendo HTML.
- **Link headers** (RFC 8288) — `rel="canonical"` e `rel="alternate"` para a
  versão markdown. Só relações registradas na IANA, apontando para recursos
  que existem. É o que torna a negociação de conteúdo *anunciada*: sem o
  `alternate`, o `/index.md` só é achado por quem adivinha o header `Accept`.

O `index.md` é **gerado**, nunca editado à mão:

```bash
node tools/build-markdown.mjs
```

O `deploy.sh` roda isso antes de publicar. Se a estrutura de classes do
`index.html` mudar, o gerador aborta com a lista de divergências em vez de
emitir markdown mutilado — e derruba o deploy junto, porque markdown que
descreve uma página inexistente é pior do que markdown nenhum.

### O que foi deliberadamente NÃO implementado

Um scanner de "agent readiness" apontou mais itens. Eles pressupõem um produto
SaaS com API, e este site é institucional de uma página. Ficaram de fora em
três categorias:

**Impossíveis sem mentir** — OAuth/OIDC discovery (RFC 8414), OAuth Protected
Resource (RFC 9728) e `auth.md`. Esses arquivos declaram endpoints que um
agente vai *chamar* (`authorization_endpoint`, `token_endpoint`, `jwks_uri`).
Sem um servidor de autorização atrás, não é metadado incompleto: é um fluxo de
autenticação que trava no primeiro request. Não existe versão honesta deles
sem o serviço.

**Destravam só depois de construir o serviço** — API catalog (RFC 9727) exige
uma API; MCP Server Card exige um servidor MCP público neste domínio; WebMCP
exige que o formulário de contato tenha um endpoint real (hoje ele monta um
`mailto:`, e uma ferramenta de agente que abre o cliente de e-mail do usuário
não serve para nada). Nessa ordem fazem sentido; invertidos, são enfeite.

**Bloqueado por infraestrutura** — DNS-AID é um draft do IETF que exige
registros SVCB/HTTPS, ausentes do editor de DNS do hPanel, e DNSSEC, que num
`.com.br` se configura no Registro.br. E mesmo vencendo os dois, apontaria
para um endpoint de agente que não existe.

**Possível, mas ruído** — índice de Agent Skills (RFC v0.2.0 da Cloudflare) é
o único que seria tecnicamente honesto sem construir nada, já que são arquivos
estáticos. Mas o conteúdo real seria "para contratar a MWTECH, escreva para X"
— marketing embalado como skill, com adoção praticamente nula hoje.

A regra que separa os grupos: publicar metadado apontando para o vazio é
**pior** que a ausência dele. Em vez de "não anuncia nada", o site passa a
anunciar recursos que retornam 404 quando um agente tenta usá-los.

## Publicar

O site roda em `https://mwaibel.com.br` (com `www` redirecionando para o apex),
servido como estático pelo nginx da **VPS pessoal** (`vps-pessoal`,
179.197.237.144) — a mesma máquina do `kanban.mwaibel.com.br`, mesmo padrão de
vhost e mesmo certbot.

Deploy do dia a dia, depois do setup pronto:

```bash
bash deploy/deploy.sh
```

O script empacota `index.html`, `assets/`, `styles/` e `scripts/`, desempacota
num diretório novo na VPS e só então troca pelo antigo — o site nunca fica meio
publicado. A versão anterior fica em `/var/www/mwtech.prev`, que é o rollback.

### Setup inicial (uma vez)

1. **DNS**, no hPanel da Hostinger **pessoal** (a conta que tem o domínio; o
   token de API usado pelas automações é o da empresa e não enxerga este
   domínio). Trocar os registros `A` de `@` e de `www`, hoje apontando para o
   parking `2.57.91.91`:

   | Tipo | Nome  | Valor              | TTL  |
   | ---- | ----- | ------------------ | ---- |
   | A    | `@`   | `179.197.237.144`  | 3600 |
   | A    | `www` | `179.197.237.144`  | 3600 |

2. **Vhost e conteúdo** — subir `deploy/mwtech.conf` para
   `/etc/nginx/sites-available/`, criar o symlink em `sites-enabled/` e rodar
   o `deploy.sh`.

3. **Certificado**, só depois que o DNS propagar (o desafio HTTP-01 precisa
   que o domínio já resolva para a VPS):

   ```bash
   certbot certonly --webroot -w /var/www/certbot \
     -d mwaibel.com.br -d www.mwaibel.com.br
   ```

   Os blocos `443` do vhost referenciam o certificado, então eles só entram no
   `sites-enabled` **depois** da emissão — senão o `nginx -t` falha por
   arquivo inexistente.
