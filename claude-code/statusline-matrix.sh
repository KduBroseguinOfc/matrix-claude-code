#!/bin/bash
# Barra de status do Claude Code no estilo Matrix: painel com moldura (3 linhas de dados, uma linha vazia entre elas).
#  1: projeto, pasta, modelo, ramo do git (±N = arquivos alterados sem commit), VPN (opcional) e hora
#  2: limites de uso (o de 5 h so quando o Claude Code manda o dado), com quanto falta e quando zera, e o contexto
#  3: a maquina: CPU (uso desde o redesenho anterior), RAM e disco da pasta de trabalho
# Precisa de: bash, jq, coreutils (date/df), /proc (Linux/WSL).
# Opcoes (variaveis de ambiente; no Claude Code, em "env" do settings.json):
#   MATRIX_ESCALA=85        brilho das cores, em %       MATRIX_NEGRITO=1     texto em negrito (0 = normal)
#   MATRIX_MOLDURA=grossa   grossa ou fina               MATRIX_FUNDO_PAINEL  fundo do painel "R;G;B" (vazio = sem fundo)
#   MATRIX_TZ               fuso da hora (ex.: America/Sao_Paulo; vazio = o da maquina)
#   MATRIX_VPN              interface de VPN a mostrar (ex.: wg0; vazio = nao mostra)
# A chuva animada fica no mod chuva-matrix; este script grava onde o painel esta para o mod nao chover dentro dele.
export LC_ALL=C.UTF-8
input=$(cat)
eval "$(echo "$input" | jq -r '@sh "cwd=\(.workspace.current_dir // .cwd // "?") model=\(.model.display_name // "") five=\(.rate_limits.five_hour.used_percentage // "") five_r=\(.rate_limits.five_hour.resets_at // "") week=\(.rate_limits.seven_day.used_percentage // "") week_r=\(.rate_limits.seven_day.resets_at // "") ctx=\(.context_window.used_percentage // "") cold=\(if .prompt_cache.caching_observed == true and .prompt_cache.warm == false then (.prompt_cache.last_miss_cause.causes[0] // "desconhecida") else "" end)"')"

E=$'\033'
ESCALA=${MATRIX_ESCALA:-85}         # brilho das cores do painel, em % (todas sobem ou descem na mesma proporcao)
NEGRITO=${MATRIX_NEGRITO:-1}        # 1 = todo o texto do painel em negrito (letra mais grossa); 0 = normal
MOLDURA=${MATRIX_MOLDURA:-grossa}   # grossa (┏━┓┃┗┛) ou fina (┌─┐│└┘)
N=""; [ "$NEGRITO" = 1 ] && N="1;"
if [ "$MOLDURA" = grossa ]; then H='━'; V='┃'; C1='┏'; C2='┓'; C3='┗'; C4='┛'; else H='─'; V='│'; C1='┌'; C2='┐'; C3='└'; C4='┘'; fi
cor(){ printf '%s[%s38;2;%d;%d;%dm' "$E" "$N" $(( $1*ESCALA/100 )) $(( $2*ESCALA/100 )) $(( $3*ESCALA/100 )); }
VERDE=$(cor 0 255 65); MEDIO=$(cor 0 175 48); MOLD=$(cor 0 110 35); DIM=$(cor 0 85 28)
LIMAO=$(cor 212 255 58); ALERTA=$(cor 255 80 80)
FUNDO_PAINEL=${MATRIX_FUNDO_PAINEL:-}   # fundo do painel (R;G;B). Vazio: sem fundo (em alguns terminais o fundo aparece
                                        # cinza); a chuva fica fora do painel porque o mod abre um buraco nela.
BG=""; [ -n "$FUNDO_PAINEL" ] && BG="$E[48;2;${FUNDO_PAINEL}m"
FIM="$E[0m"; RST="$E[0m$BG"   # RST volta a cor padrao mas mantem o fundo do painel; FIM encerra a linha
dt(){ if [ -n "${MATRIX_TZ:-}" ]; then TZ="$MATRIX_TZ" date "$@"; else date "$@"; fi; }
agora=$(date +%s)

bar(){ # paralelogramos em degrade: cheio do verde-escuro ao neon com a ponta clara; vazio quase apagado
  local p=${1%.*}; [ -z "$p" ] && p=0; local n=$(( (p*10+50)/100 )) o="" i g b
  [ $n -gt 10 ] && n=10; [ $n -lt 0 ] && n=0
  for ((i=0;i<n;i++)); do
    if [ $i -eq $((n-1)) ]; then o+="$E[${N}38;2;$((190*ESCALA/100));$((255*ESCALA/100));$((200*ESCALA/100))m▰"
    else g=$(( (90 + 165*i/9)*ESCALA/100 )); b=$(( (28 + 37*i/9)*ESCALA/100 )); o+="$E[${N}38;2;0;${g};${b}m▰"; fi
  done
  for ((i=n;i<10;i++)); do o+="$E[${N}38;2;0;$((55*ESCALA/100));$((18*ESCALA/100))m▱"; done
  printf '%s%s' "$o" "$RST"; }
cor_pct(){ local p=${1%.*}; [ -z "$p" ] && p=0; if [ $p -ge 90 ]; then printf '%s' "$ALERTA"; elif [ $p -ge 75 ]; then printf '%s' "$LIMAO"; else printf '%s' "$VERDE"; fi; }
falta(){ local s=$(( $1 - agora )); [ $s -lt 0 ] && s=0
  if [ $s -ge 86400 ]; then printf '%dd%02dh' $((s/86400)) $(((s%86400)/3600))
  elif [ $s -ge 3600 ]; then printf '%dh%02d' $((s/3600)) $(((s%3600)/60))
  else printf '%dmin' $((s/60)); fi; }
dias=(dom seg ter qua qui sex sáb)
quando(){ local w; w=$(dt -d "@$1" +%w); if [ $(( $1 - agora )) -ge 86400 ]; then printf '%s %s' "${dias[w]}" "$(dt -d "@$1" +%H:%M)"; else dt -d "@$1" +%H:%M; fi; }
limite(){ # $1 rotulo $2 pct $3 resets_at
  if [ -z "$2" ]; then printf '%s%s %s▱▱▱▱▱▱▱▱▱▱ --%s' "$VERDE" "$1" "$DIM" "$RST"; return; fi
  printf '%s%s %s %s%.0f%%%s' "$VERDE" "$1" "$(bar "$2")" "$(cor_pct "$2")" "$2" "$RST"
  [ -n "$3" ] && printf ' %s⟳ %s%s %s(%s)%s' "$MEDIO" "$(falta "$3")" "$RST" "$DIM" "$(quando "$3")" "$RST"; }

# Projeto (pasta raiz do git, ou a pasta atual) e pasta
raiz=$(git -C "$cwd" --no-optional-locks rev-parse --show-toplevel 2>/dev/null) || raiz=$cwd
PROJ=$(basename "$raiz" | tr '[:lower:]' '[:upper:]')
pasta=$cwd; [ ${#pasta} -gt 40 ] && pasta="…${pasta: -39}"

# Git (sem trava opcional: nunca segura o index de quem esta usando a mesma pasta)
git_txt=""
if ramo=$(git -C "$cwd" --no-optional-locks rev-parse --abbrev-ref HEAD 2>/dev/null); then
  alt=$(git -C "$cwd" --no-optional-locks status --porcelain 2>/dev/null | wc -l)
  git_txt="${MEDIO}⎇ ${VERDE}${ramo}${RST}"; [ "$alt" -gt 0 ] && git_txt+=" ${LIMAO}±${alt}${RST}"   # ±N = arquivos alterados sem commit
fi

# VPN (opcional): a interface informada em MATRIX_VPN
vpn_txt=""
if [ -n "${MATRIX_VPN:-}" ]; then
  if [ ! -e "/sys/class/net/$MATRIX_VPN" ]; then vpn_txt="${ALERTA}VPN ○ ausente${RST}"
  elif ip -br link show "$MATRIX_VPN" 2>/dev/null | grep -q 'UP'; then vpn_txt="${VERDE}VPN ●${RST}"; else vpn_txt="${ALERTA}VPN ○ caída${RST}"; fi
fi

# CPU: uso entre este redesenho e o anterior (contadores do /proc/stat); na 1a vez, a carga media
cpu=""
read -r _ u n sy id io irq sirq st _ < /proc/stat 2>/dev/null
if [ -n "$id" ]; then
  tot=$(( u+n+sy+id+io+irq+sirq+st )); ocioso=$(( id+io ))
  cpuf="${XDG_RUNTIME_DIR:-/tmp}/statusline-cpu-$(id -u)"
  tot0=""; ocioso0=""; { read -r tot0 ocioso0; } 2>/dev/null < "$cpuf"
  printf '%s %s\n' "$tot" "$ocioso" > "$cpuf" 2>/dev/null
  if [ -n "$tot0" ] && [ $(( tot - tot0 )) -gt 0 ]; then cpu=$(( 100 * ( (tot-tot0) - (ocioso-ocioso0) ) / (tot-tot0) ))
  else cpu=$(awk -v n="$(nproc 2>/dev/null || echo 1)" '{v=$1/n*100; if (v>100) v=100; printf "%.0f", v}' /proc/loadavg 2>/dev/null); fi
fi
# Disco da pasta de trabalho
disco=$(df -P "$cwd" 2>/dev/null | awk 'NR==2{gsub("%","",$5); print $5}')
# Memoria do servidor
mem=$(awk '/^MemTotal:/{t=$2} /^MemAvailable:/{a=$2} END{if (t>0) printf "%.0f", (t-a)/t*100}' /proc/meminfo 2>/dev/null)

hora=$(dt +%H:%M)
# Itens de cada linha (com cor); a moldura distribui o espaco entre eles
I1=("${VERDE}◆ $E[1m${PROJ}${RST}" "${MEDIO}${pasta}${RST}" "${MEDIO}${model}${RST}")
[ -n "$git_txt" ] && I1+=("$git_txt")
[ -n "$vpn_txt" ] && I1+=("$vpn_txt")
I1+=("${VERDE}${hora}${RST}")
[ -n "$cold" ] && I1+=("${ALERTA}cache frio: ${cold}${RST}")
medidor(){ printf '%s%s %s %s%s%%%s' "$VERDE" "$1" "$(bar "$2")" "$(cor_pct "$2")" "$2" "$RST"; }
I2=(); [ -n "$five" ] && I2+=("$(limite 5h "$five" "$five_r")")   # o 5h so aparece quando o Claude Code manda o dado
I2+=("$(limite 7d "$week" "$week_r")" "$(medidor ctx "$(printf '%.0f' "${ctx:-0}")")")
I3=()
[ -n "$cpu" ] && I3+=("$(medidor cpu "$cpu")")
[ -n "$mem" ] && I3+=("$(medidor ram "$mem")")
[ -n "$disco" ] && I3+=("$(medidor disco "$disco")")
[ ${#I3[@]} -eq 0 ] && I3+=("${DIM}servidor sem dados${RST}")

vis(){ local s; s=$(printf '%s' "$1" | sed 's/\x1b\[[0-9;]*m//g'); printf '%s' "${#s}"; }
rep(){ local n=$1 c=$2 o="" i; for ((i=0;i<n;i++)); do o+="$c"; done; printf '%s' "$o"; }
soma(){ local t=0 x; for x in "$@"; do t=$(( t + $(vis "$x") )); done; printf '%s' "$t"; }
# Separador de largura g: " ━━━ " nas linhas da moldura; espacos com um ┃ no meio na linha do meio
sep(){ local g=$1 tipo=$2 e d
  if [ "$tipo" = meio ]; then e=$(( (g-1)/2 )); d=$(( g-1-e )); printf '%s%s%s%s%s' "$(rep $e ' ')" "$DIM" "$V" "$RST" "$(rep $d ' ')"
  else printf ' %s%s%s ' "$MOLD" "$(rep $((g-2)) "$H")" "$RST"; fi; }
# Junta os itens ocupando exatamente $1 colunas (ou o minimo, se nao couber)
justifica(){ local larg=$1 tipo=$2; shift 2; local n=$# itens=("$@") tot gaps base resto i out="" g min=3
  tot=$(soma "${itens[@]}"); gaps=$(( n-1 ))
  [ "$tipo" = meio ] && min=5
  if [ $gaps -le 0 ]; then local sobra=$(( larg - tot > 0 ? larg - tot : 0 )); printf '%s%s%s' "$(rep $((sobra/2)) ' ')" "${itens[0]}" "$(rep $((sobra - sobra/2)) ' ')"; return; fi   # item sozinho: centralizado
  base=$(( (larg - tot) / gaps )); resto=$(( (larg - tot) % gaps ))
  if [ $base -lt $min ]; then base=$min; resto=0; fi
  for ((i=0;i<n;i++)); do
    out+="${itens[i]}"
    if [ $i -lt $gaps ]; then g=$base; [ $i -lt $resto ] && g=$((g+1)); out+="$(sep $g $tipo)"; fi
  done
  printf '%s' "$out"; }

# Largura natural (itens com o separador minimo) e largura alvo (a tela, ate 160 colunas)
nat1=$(( $(soma "${I1[@]}") + 3*(${#I1[@]}-1) )); nat2=$(( $(soma "${I2[@]}") + 5*(${#I2[@]}-1) )); nat3=$(( $(soma "${I3[@]}") + 3*(${#I3[@]}-1) ))
NAT=$nat1; [ $nat2 -gt $NAT ] && NAT=$nat2; [ $nat3 -gt $NAT ] && NAT=$nat3
TELA=$(( ${COLUMNS:-0} - 4 )); MAXW=160
if [ $TELA -gt 0 ]; then W=$(( TELA < MAXW ? TELA : MAXW )); else W=$(( NAT + 6 )); fi
[ $W -lt $(( NAT + 6 )) ] && W=$(( NAT + 6 ))
esq=0; [ $TELA -gt $W ] && esq=$(( (TELA - W) / 2 ))   # centraliza quando a tela passa de 160
IN=$(( W - 6 ))
pad=$(rep $esq ' ')
# Onde o painel esta (colunas da tela, largura, recuo e linhas): o mod chuva-matrix le e tira a chuva so de dentro dele
printf '%s %s %s %s %s %s\n' "${COLUMNS:-0}" "$W" "$esq" 5 "$(( NAT + 6 ))" "$MAXW" > "${XDG_RUNTIME_DIR:-/tmp}/statusline-geometria-$(id -un)" 2>/dev/null   # + largura minima e maxima, para o mod refazer a conta se a janela mudar
printf '%s%s%s%s%s %s%s %s%s%s\n' "$FIM" "$pad" "$BG$MOLD" "$C1" "$H" "$(justifica $IN moldura "${I1[@]}")" "$MOLD" "$H" "$C2" "$FIM"
vazia="$(printf '%s%s%s%s%s%s%s' "$FIM" "$pad" "$BG$MOLD" "$V" "$(rep $((W-2)) ' ')" "$V" "$FIM")"   # linha so com as bordas, para arejar o painel
printf '%s\n' "$vazia"
printf '%s%s%s%s  %s%s  %s%s\n'  "$FIM" "$pad" "$BG$MOLD" "$V" "$(justifica $IN meio "${I2[@]}")" "$MOLD" "$V" "$FIM"
printf '%s\n' "$vazia"
printf '%s%s%s%s%s %s%s %s%s%s'    "$FIM" "$pad" "$BG$MOLD" "$C3" "$H" "$(justifica $IN moldura "${I3[@]}")" "$MOLD" "$H" "$C4" "$FIM"
