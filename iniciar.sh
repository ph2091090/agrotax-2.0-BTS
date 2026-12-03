#!/usr/bin/env bash
# Inicia o AgroTax no Linux/macOS no MODO LOCAL:
# confere o Node, instala dependências, cria o .env, inicializa o banco,
# sobe a API + site, verifica a resposta e abre o navegador.
set -euo pipefail

RAIZ="$(cd "$(dirname "$0")" && pwd)"
cd "$RAIZ/API"

falhar() {
  echo
  echo "ERRO: $*" >&2
  echo "Se precisar de ajuda, consulte o README.md (seção Solução de problemas)." >&2
  exit 1
}

command -v node >/dev/null 2>&1 || falhar "Node.js não encontrado. Instale a versão LTS em https://nodejs.org e tente de novo."
command -v npm >/dev/null 2>&1 || falhar "npm não encontrado. Reinstale o Node.js (o npm vem junto) e tente de novo."

VERSAO_NODE="$(node -p 'process.versions.node')"
MAIOR_NODE="$(node -p 'process.versions.node.split(".")[0]')"
[ "$MAIOR_NODE" -ge 18 ] || falhar "Node.js 18 ou superior é necessário (versão atual: $VERSAO_NODE)."

if [ ! -d node_modules ]; then
  echo "Instalando dependências (npm install)..."
  npm install --no-audit --no-fund || falhar "Não foi possível instalar as dependências."
fi

if [ ! -f .env ]; then
  cp .env.example .env
  echo "Arquivo API/.env criado a partir de API/.env.example."
fi

echo "Inicializando/atualizando o banco de dados..."
npm run banco || falhar "Não foi possível inicializar o banco de dados."

PORTA="$(node -e "require('dotenv').config(); process.stdout.write(String(Number(process.env.PORT) || 3000));")"
URL="http://localhost:${PORTA}"

respondendo() {
  node -e "fetch(process.argv[1] + '/api/saude').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))" "$URL" >/dev/null 2>&1
}

abrir_navegador() {
  if [ "${AGROTAX_NO_BROWSER:-0}" = "1" ]; then
    echo "Modo sem navegador ativado. Acesse: $URL"
    return
  fi
  if [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ] || [ "$(uname -s)" = "Darwin" ]; then
    if command -v xdg-open >/dev/null 2>&1; then
      xdg-open "$URL" >/dev/null 2>&1 || true
      return
    fi
    if command -v open >/dev/null 2>&1; then
      open "$URL" >/dev/null 2>&1 || true
      return
    fi
  fi
  echo "Ambiente sem interface gráfica detectado. Abra manualmente no navegador: $URL"
}

# Evita iniciar uma segunda instância do mesmo servidor.
if respondendo; then
  echo "O AgroTax já está rodando em $URL"
  abrir_navegador
  exit 0
fi

echo "Iniciando o servidor em $URL (Ctrl+C para parar)..."
# Executa o Node diretamente (sem o wrapper do npm) para que o Ctrl+C encerre o servidor de fato.
node src/server.js &
PID=$!

encerrar() {
  if [ -n "${PID:-}" ] && kill -0 "$PID" 2>/dev/null; then
    kill "$PID" 2>/dev/null || true
    wait "$PID" 2>/dev/null || true
  fi
}
trap encerrar INT TERM EXIT

PRONTO=0
for _ in $(seq 1 40); do
  if respondendo; then
    PRONTO=1
    break
  fi
  if ! kill -0 "$PID" 2>/dev/null; then
    wait "$PID" || true
    falhar "O servidor encerrou antes de responder. Veja as mensagens acima (porta ocupada ou erro no banco)."
  fi
  sleep 0.5
done

if [ "$PRONTO" -ne 1 ]; then
  falhar "O servidor não respondeu em 20 segundos. Verifique se a porta $PORTA está livre."
fi

echo "Servidor respondendo em $URL"
echo "API de verificação: $URL/api/saude"
abrir_navegador
wait "$PID" || true
