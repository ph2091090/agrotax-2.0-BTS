#!/usr/bin/env bash
# Duplo clique no macOS: abre o Terminal e inicia o AgroTax no MODO LOCAL.
# Delega para iniciar.sh, que confere Node/npm, instala dependências, cria o .env,
# inicializa o banco, sobe o servidor, verifica /api/saude e abre o navegador.
cd "$(dirname "$0")" || exit 1
SCRIPT="$(pwd)/iniciar.sh"
chmod +x "$SCRIPT" 2>/dev/null || true
exec /bin/bash "$SCRIPT"
