#!/usr/bin/env bash
# =============================================================================
# Publica a LP da MWTECH na VPS pessoal (mwaibel.com.br).
#
#   bash deploy/deploy.sh
#
# Envia só os arquivos do site para /var/www/mwtech e recarrega o nginx.
# Não mexe em DNS, vhost nem certificado — isso é o setup inicial, descrito
# no README.
#
# Usa tar por SSH em vez de rsync de propósito: o Git Bash do Windows não traz
# rsync, e este é o ambiente de onde o deploy sai.
# =============================================================================
set -euo pipefail

HOST="${MWTECH_HOST:-vps-pessoal}"
DEST="${MWTECH_DEST:-/var/www/mwtech}"

# O conteúdo publicável — tudo que não está aqui não sobe.
CONTEUDO=(index.html index.md robots.txt sitemap.xml assets styles scripts vps-pessoal)

cd "$(dirname "$0")/.."

# index.md é derivado do HTML. Regenerar aqui garante que os dois nunca saiam
# desencontrados: o gerador aborta se a estrutura da página mudou, e o
# `set -e` derruba o deploy junto — melhor não publicar do que publicar um
# markdown que descreve uma página que não existe mais.
echo "→ gerando index.md"
node tools/build-markdown.mjs

for item in "${CONTEUDO[@]}"; do
  [[ -e "$item" ]] || { echo "erro: '$item' não existe — rodando da raiz do repo?" >&2; exit 1; }
done

echo "→ enviando para ${HOST}:${DEST}"

# Empacota, manda por SSH e desempacota num diretório novo; a troca pelo
# antigo é um mv, então o site nunca fica meio publicado. O diretório
# anterior vira .prev, que serve de rollback imediato.
tar czf - "${CONTEUDO[@]}" | ssh "$HOST" "
  set -euo pipefail
  rm -rf '${DEST}.new'
  mkdir -p '${DEST}.new'
  tar xzf - -C '${DEST}.new'
  chown -R www-data:www-data '${DEST}.new'
  find '${DEST}.new' -type d -exec chmod 755 {} +
  find '${DEST}.new' -type f -exec chmod 644 {} +
  rm -rf '${DEST}.prev'
  if [ -d '${DEST}' ]; then mv '${DEST}' '${DEST}.prev'; fi
  mv '${DEST}.new' '${DEST}'
  nginx -t
  systemctl reload nginx
"

echo "→ publicado. Conferindo:"
curl -sS -o /dev/null -w "   https://mwaibel.com.br → %{http_code}\n" --max-time 20 https://mwaibel.com.br || true
echo "   rollback, se precisar: ssh ${HOST} 'rm -rf ${DEST} && mv ${DEST}.prev ${DEST} && systemctl reload nginx'"
