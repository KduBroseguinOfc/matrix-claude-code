# Matrix para o Claude Code e o Windows Terminal

Visual "Matrix" completo para o **Claude Code** (terminal) e para o **Windows Terminal**: chuva de código verde
animada no fundo, tema verde, barra de status em painel e frases do filme enquanto o Claude pensa.

![Prévia da chuva](docs/chuva-previa.png)

## O que vem

**Claude Code** (pasta `claude-code/` e o mod em `plugin/chuva-matrix/`):

| Parte | O que faz |
|---|---|
| Tema **Matrix Verde** | todas as cores do Claude Code em tons de verde; diferenças de código em verde/vermelho escuros |
| Barra de status em painel | moldura com projeto, pasta, modelo, ramo do git (`±N` = arquivos alterados), hora, limites de uso com quanto falta para zerar, contexto, CPU, RAM e disco; a largura acompanha a janela |
| Mensagem de abertura | "Wake up, <seu login>... ZION ONLINE" ao abrir a sessão |
| 300 frases do "pensando" | "Seguindo o coelho branco", "Percebendo que não há colher"... |
| Mod `chuva-matrix` | chuva animada **atrás da tela toda** (só nos espaços vazios: nunca cobre texto) com **profundidade** (fios perto, vivos e rápidos com ponta de **cometa**; fios longe, apagados e lentos), que **acelera enquanto o Claude trabalha** e de vez em quando **escreve uma mensagem** ("WAKE UP NEO", o seu login...); no lugar do logo de abertura, "ZION ONLINE · operador <seu login>" (a chuva ali é a do fundo), frase do "pensando" trocando a cada 30 s **sem repetir**, suas mensagens em verde fósforo, texto digitado em negrito com um caractere da chuva antes, frase da Matrix na caixa vazia e as dicas sob a caixa em português |

**Windows Terminal** (pasta `windows-terminal/`): esquema de cores **Matrix Verde** e a **chuva como fundo animado**
(GIF em loop) em todos os perfis — PowerShell 7, Windows PowerShell, Prompt de comando, WSL/Ubuntu, Git Bash.

## Requisitos

- **Claude Code** 2.1 ou mais novo (testado na 2.1.337), em Linux, macOS ou WSL, com `bash`, `jq` e `python3`.
- A chuva de fundo precisa do Claude Code em **tela cheia** (`/tui fullscreen`; o instalador já liga).
- Um terminal com cores de 24 bits (Windows Terminal, iTerm2, kitty, GNOME Terminal...).
- **Windows Terminal** 1.25 ou mais novo, com Windows PowerShell 5.1 ou PowerShell 7.

## Instalar no Claude Code

```bash
git clone https://github.com/KduBroseguinOfc/matrix-claude-code.git
cd matrix-claude-code
./claude-code/instalar.sh            # --simular para ver antes; --sem-mod / --sem-tela-cheia se quiser
```

O instalador guarda uma cópia do seu `~/.claude/settings.json` antes de mexer, não apaga ganchos que você já tenha
e instala o mod a partir da pasta do repositório. Depois, abra uma **sessão nova**. Se o tema não aparecer, use
`/theme` e escolha "Matrix Verde".

Só o mod, sem o resto, dentro do Claude Code:

```
/plugin install chuva-matrix --marketplace KduBroseguinOfc/matrix-claude-code
```

## Instalar no Windows Terminal

No PowerShell, dentro da pasta do repositório:

```powershell
powershell -ExecutionPolicy Bypass -File .\windows-terminal\instalar.ps1                  # só para você
powershell -ExecutionPolicy Bypass -File .\windows-terminal\instalar.ps1 -TodosUsuarios   # todos do computador (como administrador)
```

Opções: `-SemFundo` (só as cores), `-Opacidade 0.15` (chuva mais apagada; padrão 0.25), `-Simular` (mostra o que
faria), `-Desinstalar`. Ele usa um *fragmento* do Windows Terminal: não edita o `settings.json` de ninguém, e quem
escolher outro esquema no próprio perfil continua com o dele. Feche e abra o Windows Terminal para ver.

O GIF já vem pronto (densidade média, loop de 12 s, mesmo modelo da chuva do Claude Code). Para gerar outro:
`python3 windows-terminal/gerar-gif-chuva.py saida.gif --densidade densa --largura 1920 --altura 1080`
(precisa de Pillow e de uma fonte com katakana de meia largura, como a GNU Unifont).

## Personalizar

| O quê | Onde |
|---|---|
| Brilho, negrito, moldura e fundo do painel; fuso da hora; VPN a mostrar | variáveis `MATRIX_ESCALA`, `MATRIX_NEGRITO`, `MATRIX_MOLDURA`, `MATRIX_FUNDO_PAINEL`, `MATRIX_TZ`, `MATRIX_VPN` (em `"env"` do `settings.json`); detalhes no topo de `claude-code/statusline-matrix.sh` |
| Caracteres da chuva | `~/.claude/chuva-caracteres.txt` (o mod relê a cada 5 s) |
| Frases do "pensando" | `spinnerVerbs` do `~/.claude/settings.json` (o mod relê a cada minuto) |
| Densidade da chuva de fundo | comando **`/chuva densa`** (brilho que apaga com o tempo, ~16% da tela), **`/chuva media`** (padrão: fios com camadas e cometa, o mesmo modelo do GIF do Windows Terminal, ~5%) ou **`/chuva leve`** (~3%); vale na hora e fica gravado em `~/.claude/chuva-matrix.json` |
| Cor das suas mensagens, transparência da chuva de fundo, intervalo das frases | constantes no topo de `plugin/chuva-matrix/hooks/register.tsx` (`COR_MINHAS_MENSAGENS`, `FUNDO_INTENSIDADE`, `TROCA_FRASE_MS`); depois `/reload-plugins` |

## O que não dá (limites do Claude Code)

- A **caixa de digitação** não muda de formato: ela é desenhada pelo Claude Code e nenhum tema ou mod alcança a borda.
- O texto **"⏵⏵ auto mode on"** fica em inglês: o Claude Code desenha o nome do modo fora do alcance dos mods.
- A **barra de status** não anima: ela é redesenhada no máximo uma vez por segundo. A chuva fluida vem do mod.
- Em alguns terminais um **fundo de cor** no painel aparece cinza; por isso o painel vem sem fundo e o mod tira a
  chuva só de dentro dele.
- Terminais embutidos em outros programas (ex.: gerenciadores de conexão) podem não ter imagem de fundo; lá só as
  cores e a chuva do mod funcionam.

## Desinstalar

- Claude Code: restaure o `~/.claude/settings.json.antes-matrix-*` e rode
  `claude plugin uninstall chuva-matrix@matrix-claude-code`.
- Windows Terminal: `.\windows-terminal\instalar.ps1 -Desinstalar` (com `-TodosUsuarios` se instalou assim).

## Licença

MIT — veja [LICENSE](LICENSE).
