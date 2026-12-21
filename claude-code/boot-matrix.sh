#!/bin/bash
# Mensagem de abertura estilo Matrix (gancho SessionStart do Claude Code). So escreve um texto na tela,
# com o login de quem abriu a sessao.
hora=$(date +%H:%M)
printf '{"systemMessage": "Wake up, %s... ZION ONLINE às %s. A Matrix tem você."}\n' "$(id -un)" "$hora"
