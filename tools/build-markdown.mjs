/* ============================================================================
   Gera index.md a partir do index.html.

       node tools/build-markdown.mjs

   O index.md é a versão que o nginx devolve quando um agente pede
   `Accept: text/markdown`. Ele é DERIVADO — não edite à mão, edite o HTML e
   rode isto (o deploy.sh já roda).

   O script conhece a estrutura de classes da página e falha alto se ela mudar,
   em vez de emitir um markdown mutilado em silêncio: markdown errado é pior
   que markdown ausente, porque o agente confia nele.
   ========================================================================== */

import { readFileSync, writeFileSync } from "node:fs";

const html = readFileSync("index.html", "utf8");

/* ── Conversão de trechos inline ──────────────────────────────────────── */

const ENTIDADES = {
  "&nbsp;": " ", "&amp;": "&", "&lt;": "<", "&gt;": ">",
  "&quot;": '"', "&#39;": "'", "&middot;": "·",
};

const inline = (frag) =>
  frag
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<strong[^>]*>([\s\S]*?)<\/strong>/gi, "**$1**")
    .replace(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, "[$2]($1)")
    .replace(/<[^>]+>/g, "")
    .replace(/&[a-z#0-9]+;/gi, (e) => ENTIDADES[e] ?? e)
    .replace(/\s+/g, " ")
    .trim();

/* Conteúdo de um elemento, respeitando aninhamento da mesma tag. */
function conteudo(fonte, tag, inicio) {
  const re = new RegExp(`<${tag}\\b[^>]*>|</${tag}\\s*>`, "gi");
  re.lastIndex = inicio;
  let nivel = 1, m;
  while ((m = re.exec(fonte))) {
    if (m[0][1] === "/") {
      if (--nivel === 0) return { texto: fonte.slice(inicio, m.index), fim: re.lastIndex };
    } else nivel++;
  }
  throw new Error(`<${tag}> sem fechamento a partir do byte ${inicio}`);
}

/* ── Varredura ────────────────────────────────────────────────────────── */

const corpo = (() => {
  const i = html.indexOf("<main");
  const f = html.indexOf("</main>");
  if (i < 0 || f < 0) throw new Error("não achei <main> no index.html");
  return html.slice(i, f);
})();

const linhas = [];
let etiquetas = [];   // .mw-tag acumuladas até o próximo bloco
let pendente = null;  // primeira metade de um par rótulo/valor

const soltarEtiquetas = () => {
  if (!etiquetas.length) return;
  linhas.push(etiquetas.map((t) => `\`${t}\``).join(" · "), "");
  etiquetas = [];
};

const escrever = (texto) => { soltarEtiquetas(); linhas.push(texto, ""); };

/* Pares rótulo → valor: pilar, etapa, métrica, canal de contato. */
const ROTULO = new Set(["mw-pillar__title", "mw-step__title", "mw-stat__value", "mw-channel__label"]);
const VALOR  = new Set(["mw-pillar__text", "mw-step__text", "mw-stat__label", "mw-channel__value"]);

const contagem = { h1: 0, h2: 0, h3: 0 };
const RE = /<(h1|h2|h3|p|span)\b([^>]*)>/gi;

let pular = 0, m;
while ((m = RE.exec(corpo))) {
  if (m.index < pular) continue;

  const tag = m[1].toLowerCase();
  const classes = (m[2].match(/class="([^"]*)"/) ?? [, ""])[1].split(/\s+/);
  const abrirFim = m.index + m[0].length;

  const capturar = () => {
    const { texto, fim } = conteudo(corpo, tag, abrirFim);
    pular = fim;
    return inline(texto);
  };

  if (tag === "h1" || tag === "h2" || tag === "h3") {
    const t = capturar();
    contagem[tag]++;
    escrever(`${"#".repeat(Number(tag[1]))} ${t}`);
    continue;
  }

  if (tag === "p") {
    const t = capturar();
    if (t) escrever(t);
    continue;
  }

  // span: só as classes que carregam conteúdo. O resto (eyebrow, badge,
  // hints do formulário, decoração) fica de fora de propósito.
  if (classes.includes("mw-card__kicker")) { escrever(`*${capturar()}*`); continue; }
  if (classes.includes("mw-claim"))        { escrever(`- ${capturar()}`); continue; }
  if (classes.includes("mw-tag"))          { etiquetas.push(capturar()); continue; }
  if (classes.some((c) => ROTULO.has(c)))  { pendente = capturar(); continue; }
  if (classes.some((c) => VALOR.has(c))) {
    const v = capturar();
    escrever(pendente ? `- **${pendente}** — ${v}` : `- ${v}`);
    pendente = null;
    continue;
  }
}
soltarEtiquetas();

/* ── Verificações ─────────────────────────────────────────────────────── */

const problemas = [];
if (contagem.h1 !== 1) problemas.push(`esperava 1 <h1>, achei ${contagem.h1}`);
if (contagem.h2 < 5) problemas.push(`esperava ao menos 5 <h2>, achei ${contagem.h2}`);
if (contagem.h3 < 12) problemas.push(`esperava ao menos 12 <h3>, achei ${contagem.h3}`);
if (problemas.length) {
  console.error("build-markdown: a estrutura do index.html mudou —\n  " + problemas.join("\n  "));
  console.error("Ajuste os seletores em tools/build-markdown.mjs antes de publicar.");
  process.exit(1);
}

/* ── Saída ────────────────────────────────────────────────────────────── */

const titulo = inline((html.match(/<title>([\s\S]*?)<\/title>/i) ?? [, "MWTECH"])[1]);
const descricao = (html.match(/<meta name="description" content="([^"]*)"/i) ?? [, ""])[1];

const md = [
  "---",
  `title: ${titulo}`,
  `description: ${descricao}`,
  "canonical: https://mwaibel.com.br/",
  "language: pt-BR",
  "---",
  "",
  ...linhas,
  "---",
  "",
  "Contato: mat.waibel@gmail.com · (15) 99155-2928 · https://linkedin.com/in/mathias-waibel",
  "",
  "> Versão em Markdown de https://mwaibel.com.br/, servida por negociação de",
  "> conteúdo (`Accept: text/markdown`). Gerada a partir do HTML — a página",
  "> continua sendo a fonte.",
  "",
]
  .join("\n")
  .replace(/\n{3,}/g, "\n\n")
  // Itens consecutivos viram uma lista fechada; com linha em branco entre
  // eles o markdown vira "loose list" e cada item ganha um <p>.
  .replace(/(^- .*)\n\n(?=- )/gm, "$1\n");

writeFileSync("index.md", md);
console.log(`build-markdown: index.md gerado (${md.length} bytes, ${contagem.h2} seções)`);
