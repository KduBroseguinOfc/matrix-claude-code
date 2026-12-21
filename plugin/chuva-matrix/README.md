# chuva-matrix

Mod do Claude Code com a chuva da Matrix: fundo animado da tela cheia (só nos espaços vazios), "ZION ONLINE" no lugar do logo de abertura, frase do "pensando" trocando a cada 30 s sem repetir, suas mensagens e o texto digitado em verde
fósforo, frase da Matrix na caixa vazia e as dicas sob a caixa em português.

Instalar (dentro do Claude Code):

```
/plugin install chuva-matrix --marketplace KduBroseguinOfc/matrix-claude-code
```

Comandos:

- `/chuva densa`, `/chuva media` (padrão, igual ao GIF do Windows Terminal) ou `/chuva leve`: quantidade de chuva;
- `/chuva clara` (100%), `/chuva normal` (70%), `/chuva escura` (45%) ou `/chuva brilho 10-100`: tom da chuva;
- juntos, em qualquer ordem: `/chuva densa escura`; `/chuva` sozinho mostra como está.

A escolha fica em `~/.claude/chuva-matrix.json`.

Precisa do Claude Code em tela cheia (`/tui fullscreen`) para a chuva de fundo. Caracteres em
`~/.claude/chuva-caracteres.txt` (opcional) e frases em `spinnerVerbs` do `~/.claude/settings.json` (opcional).
Testes: `claude plugin test plugin/chuva-matrix`. Licença MIT.
