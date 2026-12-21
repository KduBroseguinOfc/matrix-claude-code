#!/usr/bin/env bash
# Instala o visual Matrix no Claude Code do usuario atual (Linux, macOS ou WSL):
#   tema "Matrix Verde", barra de status em painel, mensagem de abertura, 300 frases do "pensando",
#   caracteres da chuva e o mod chuva-matrix (chuva animada, frases sem repetir, mensagens em cor propria).
# Guarda uma copia do settings.json antes de mexer (settings.json.antes-matrix-<data>).
#
# uso: claude-code/instalar.sh [--sem-tela-cheia] [--sem-mod] [--simular]
#   --sem-tela-cheia  nao liga "tui": "fullscreen" (sem ela a chuva de fundo nao aparece; o resto funciona)
#   --sem-mod         instala so tema, barra, abertura e frases (sem o plugin chuva-matrix)
#   --simular         mostra o que faria, sem gravar nada
set -euo pipefail
AQUI=$(cd "$(dirname "$0")" && pwd)
RAIZ=$(cd "$AQUI/.." && pwd)
CFG=${CLAUDE_CONFIG_DIR:-$HOME/.claude}
TELA_CHEIA=1; MOD=1; SIMULAR=0
for a in "$@"; do
  case "$a" in
    --sem-tela-cheia) TELA_CHEIA=0 ;;
    --sem-mod) MOD=0 ;;
    --simular) SIMULAR=1 ;;
    -h|--help) sed -n '2,12p' "$0"; exit 0 ;;
    *) echo "opcao desconhecida: $a" >&2; exit 2 ;;
  esac
done
for c in python3 jq; do command -v "$c" >/dev/null || { echo "falta o comando '$c' (instale e rode de novo)" >&2; exit 1; }; done

faz(){ if [ "$SIMULAR" = 1 ]; then echo "[simular] $*"; else "$@"; fi; }

echo "Pasta de configuracao do Claude Code: $CFG"
faz mkdir -p "$CFG/themes"
faz cp "$AQUI/themes/matrix-verde.json" "$CFG/themes/matrix-verde.json"
faz install -m 755 "$AQUI/statusline-matrix.sh" "$CFG/statusline-matrix.sh"
faz install -m 755 "$AQUI/boot-matrix.sh" "$CFG/boot-matrix.sh"
if [ -e "$CFG/chuva-caracteres.txt" ]; then echo "mantido: $CFG/chuva-caracteres.txt (ja existia)"
else faz cp "$AQUI/chuva-caracteres.txt" "$CFG/chuva-caracteres.txt"; fi

# settings.json: tema, tela cheia, barra de status, abertura e frases
python3 - "$CFG/settings.json" "$AQUI/spinner-verbs.json" "$TELA_CHEIA" "$SIMULAR" <<'PY'
import json, os, shutil, sys, time
arq, frases, tela, simular = sys.argv[1], sys.argv[2], sys.argv[3] == '1', sys.argv[4] == '1'
d = json.load(open(arq, encoding='utf-8')) if os.path.exists(arq) else {}
mud = []
def poe(k, v):
    if d.get(k) != v: d[k] = v; mud.append(k)
poe('theme', 'custom:matrix-verde')
if tela: poe('tui', 'fullscreen')
poe('statusLine', {'type': 'command', 'command': 'bash ~/.claude/statusline-matrix.sh', 'refreshInterval': 30})
poe('spinnerVerbs', json.load(open(frases, encoding='utf-8')))
abertura = {'type': 'command', 'command': 'bash ~/.claude/boot-matrix.sh', 'timeout': 5}
ganchos = d.setdefault('hooks', {}).setdefault('SessionStart', [])
if not any(h.get('command') == abertura['command'] for g in ganchos for h in g.get('hooks', [])):
    ganchos.append({'hooks': [abertura]}); mud.append('hooks.SessionStart')
if simular:
    print('[simular] settings.json mudaria:', ', '.join(mud) or 'nada'); sys.exit(0)
if not mud:
    print('settings.json: ja estava tudo certo'); sys.exit(0)
if os.path.exists(arq):
    copia, n = f"{arq}.antes-matrix-{time.strftime('%Y%m%d-%H%M%S')}", 1
    while os.path.exists(copia): copia, n = f"{arq}.antes-matrix-{time.strftime('%Y%m%d-%H%M%S')}-{n}", n + 1
    shutil.copy2(arq, copia); print('copia do settings.json:', copia)
tmp = arq + '.tmp'
with open(tmp, 'w', encoding='utf-8') as f: json.dump(d, f, ensure_ascii=False, indent=2); f.write('\n')
os.replace(tmp, arq)
print('settings.json:', ', '.join(mud) or 'ja estava tudo certo')
PY

if [ "$MOD" = 1 ]; then
  if command -v claude >/dev/null; then
    faz claude plugin marketplace add "$RAIZ" || true
    faz claude plugin install chuva-matrix@matrix-claude-code || true
  else
    echo "comando 'claude' nao encontrado: instale o mod depois com"
    echo "  claude plugin marketplace add $RAIZ && claude plugin install chuva-matrix@matrix-claude-code"
  fi
fi

cat <<'FIM'

Pronto. Abra uma sessao NOVA do Claude Code e, se o tema nao aparecer, digite /theme e escolha "Matrix Verde".
A chuva de fundo so aparece na tela cheia (/tui fullscreen). Desfazer: restaure o settings.json.antes-matrix-*
e rode: claude plugin uninstall chuva-matrix@matrix-claude-code
FIM
