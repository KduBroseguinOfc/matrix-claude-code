# Matrix para o Claude Code e o Windows Terminal

Visual "Matrix" completo para o **Claude Code** (terminal) e para o **Windows Terminal**: chuva de código verde
animada no fundo, tema verde, barra de status em painel e frases do filme enquanto o Claude pensa.

![Claude Code com o visual Matrix: chuva de fundo, caixa de digitação e barra de status em painel](docs/claude-code-matrix.png)

*Claude Code com o visual Matrix no Windows Terminal (print real; o login e a pasta foram trocados por exemplos).*

![Prévia da chuva usada como fundo do Windows Terminal](docs/chuva-previa.png)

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

Opções na seção [Comandos](#comandos). Ele usa um *fragmento* do Windows Terminal: não edita o `settings.json` de ninguém, e quem
escolher outro esquema no próprio perfil continua com o dele. Feche e abra o Windows Terminal para ver.

O GIF já vem pronto (densidade média, loop de 12 s, mesmo modelo da chuva do Claude Code). Para gerar outro:
`python3 windows-terminal/gerar-gif-chuva.py saida.gif --densidade densa --largura 1920 --altura 1080`
(precisa de Pillow e de uma fonte com katakana de meia largura, como a GNU Unifont).

## Comandos

### Dentro do Claude Code (digite na caixa de mensagem)

| Comando | O que faz |
|---|---|
| `/chuva` | mostra como a chuva está (densidade e brilho) e a ajuda |
| `/chuva densa` | muita chuva: o brilho de cada caractere apaga com o tempo (~16% da tela acesa) |
| `/chuva media` | **padrão**: fios de comprimento próprio, camadas perto/longe e ponta de cometa, igual ao GIF do Windows Terminal (~5%) |
| `/chuva leve` | os mesmos fios, com mais espaço entre eles (~3%) |
| `/chuva clara` | chuva no brilho total (100%) |
| `/chuva normal` | brilho padrão (70%): mais "transparente" sobre o fundo preto |
| `/chuva escura` | chuva bem apagada (45%), para não disputar com o texto |
| `/chuva brilho 55` | qualquer brilho de 10 a 100 (também aceita `/chuva 55%`) |
| `/chuva densa escura` | densidade e tom juntos, em qualquer ordem |
| `/tui fullscreen` | liga a tela cheia: **necessária para a chuva de fundo** (o instalador já liga) |
| `/tui classic` | volta à tela comum (a chuva de fundo some; o resto continua) |
| `/theme` | escolher o tema: selecione **Matrix Verde** (refaça depois de editar o tema) |
| `/reload-plugins` | recarrega o mod numa sessão já aberta, depois de atualizar o repositório |
| `/plugin install chuva-matrix --marketplace KduBroseguinOfc/matrix-claude-code` | instala só o mod, sem clonar nada |

A escolha do `/chuva` vale na hora e fica gravada em `~/.claude/chuva-matrix.json` (`{"densidade": "media", "brilho": 70}`):
dá para editar esse arquivo à mão também; o mod relê a cada 5 s.

### No terminal (Linux, macOS ou WSL)

| Comando | O que faz |
|---|---|
| `./claude-code/instalar.sh` | instala tudo no Claude Code do seu usuário (guarda cópia do `settings.json` antes) |
| `./claude-code/instalar.sh --simular` | só mostra o que faria, sem gravar nada |
| `./claude-code/instalar.sh --sem-mod` | instala tema, painel, abertura e frases, sem o mod da chuva |
| `./claude-code/instalar.sh --sem-tela-cheia` | não liga a tela cheia (a chuva de fundo não aparece) |
| `claude plugin uninstall chuva-matrix@matrix-claude-code` | desinstala o mod |
| `claude plugin test plugin/chuva-matrix` | roda os testes do mod |
| `python3 windows-terminal/gerar-gif-chuva.py saida.gif` | gera outro GIF de fundo; opções `--densidade densa\|media\|leve`, `--largura`, `--altura`, `--segundos` (padrão 12), `--fps`, `--fonte`, `--previa imagem.png` |

### No Windows (PowerShell, dentro da pasta do repositório)

| Comando | O que faz |
|---|---|
| `powershell -ExecutionPolicy Bypass -File .\windows-terminal\instalar.ps1` | esquema Matrix Verde + chuva animada de fundo no Windows Terminal, **só para você** |
| `... instalar.ps1 -TodosUsuarios` | para **todos os usuários** do computador (abra o PowerShell como administrador) |
| `... instalar.ps1 -SemFundo` | só as cores, sem a chuva de fundo |
| `... instalar.ps1 -Opacidade 0.15` | chuva de fundo mais apagada (0.05 a 1; padrão 0.25); mais alto = mais forte |
| `... instalar.ps1 -Simular` | só mostra o que faria |
| `... instalar.ps1 -Desinstalar` | remove (junte `-TodosUsuarios` se instalou assim) |

Depois de instalar ou mudar, **feche e abra** o Windows Terminal.

### Barra de status (variáveis de ambiente)

Coloque em `"env"` do `~/.claude/settings.json` (ex.: `"env": {"MATRIX_TZ": "America/Sao_Paulo"}`):

| Variável | Padrão | O que faz |
|---|---|---|
| `MATRIX_ESCALA` | `85` | brilho das cores do painel, em %: menor = mais escuro, maior = mais claro (todas na mesma proporção) |
| `MATRIX_NEGRITO` | `1` | `1` = texto do painel em negrito; `0` = normal |
| `MATRIX_MOLDURA` | `grossa` | `grossa` (┏━┓) ou `fina` (┌─┐) |
| `MATRIX_FUNDO_PAINEL` | vazio | cor de fundo do painel em `R;G;B` (ex.: `0;0;0`); vazio = sem fundo |
| `MATRIX_TZ` | o da máquina | fuso da hora (ex.: `America/Sao_Paulo`) |
| `MATRIX_VPN` | vazio | interface de VPN a mostrar (ex.: `wg0`); vazio = não mostra |

### Outros ajustes

| O quê | Onde |
|---|---|
| Caracteres da chuva | `~/.claude/chuva-caracteres.txt` (separados por espaço; o mod relê a cada 5 s; só caracteres de largura simples) |
| Frases do "pensando" | `spinnerVerbs` do `~/.claude/settings.json` (o mod relê a cada minuto; troca a cada 30 s, sem repetir) |
| Cor das suas mensagens, intervalo das frases, frequência das mensagens escondidas | constantes no topo de `plugin/chuva-matrix/hooks/register.tsx` (`COR_MINHAS_MENSAGENS`, `TROCA_FRASE_MS`, `MENSAGEM_A_CADA_S`); depois `/reload-plugins` |
| Cores do Claude Code | `~/.claude/themes/matrix-verde.json`; depois `/theme` e escolha "Matrix Verde" de novo |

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
