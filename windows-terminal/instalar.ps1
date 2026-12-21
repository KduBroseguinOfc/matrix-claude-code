<#
.SYNOPSIS
  Instala o esquema de cores "Matrix Verde" e a chuva da Matrix como fundo animado no Windows Terminal.

.DESCRIPTION
  Usa um "fragmento" do Windows Terminal: nao edita o settings.json de ninguem.
  - Sem parametros: so para o usuario atual (%LOCALAPPDATA%\Microsoft\Windows Terminal\Fragments).
  - -TodosUsuarios: para todos os usuarios do computador (%ProgramData%\...\Fragments; precisa de administrador).
  O esquema e aplicado em todos os perfis do terminal (PowerShell 7, Windows PowerShell, Prompt de comando,
  WSL/Ubuntu, Git Bash...). Quem escolher outro esquema no proprio perfil continua com o dele.
  O PowerShell aberto no Windows Terminal usa as cores do esquema: nao precisa mexer no perfil dele.
  Vale nas janelas NOVAS do Windows Terminal (feche e abra de novo).

.EXAMPLE
  .\instalar.ps1                       # so para mim, com fundo animado
  .\instalar.ps1 -TodosUsuarios        # para todos do computador (PowerShell como administrador)
  .\instalar.ps1 -SemFundo             # so as cores, sem a chuva de fundo
  .\instalar.ps1 -Opacidade 0.15       # chuva mais apagada (0.05 a 1)
  .\instalar.ps1 -Simular              # mostra o que faria, sem gravar nada
  .\instalar.ps1 -Desinstalar          # remove (use -TodosUsuarios junto se instalou assim)
#>
[CmdletBinding()]
param(
  [switch]$TodosUsuarios,
  [switch]$SemFundo,
  [ValidateRange(0.05, 1.0)][double]$Opacidade = 0.25,
  [switch]$Simular,
  [switch]$Desinstalar
)
$ErrorActionPreference = 'Stop'
$aqui = $PSScriptRoot
$nomeEsquema = 'Matrix Verde'

if ($TodosUsuarios) {
  $base = Join-Path $env:ProgramData 'Microsoft\Windows Terminal\Fragments'
  $admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  if (-not $admin -and -not $Simular) { throw 'Para -TodosUsuarios, abra o PowerShell como administrador.' }
} else {
  $base = Join-Path $env:LOCALAPPDATA 'Microsoft\Windows Terminal\Fragments'
}
$destino = Join-Path $base 'MatrixVerde'

if ($Desinstalar) {
  if ($Simular) { "[simular] apagaria $destino"; return }
  if (Test-Path -LiteralPath $destino) { Remove-Item -LiteralPath $destino -Recurse -Force; "Removido: $destino" } else { "Nada a remover em $destino" }
  'Feche e abra o Windows Terminal.'
  return
}

# Perfis do terminal: os fixos do Windows Terminal + os que existem no settings.json do usuario atual
$guids = [ordered]@{
  '{61c54bbd-c2c6-5271-96e7-009a87ff44bf}' = 'Windows PowerShell'
  '{0caa0dad-35be-5f56-a8ff-afceeeaa6101}' = 'Prompt de comando'
  '{574e775e-4f2a-5b96-ac1e-a2962a402336}' = 'PowerShell 7'
  '{b453ae62-4e3d-5e58-b989-0a998ec441b8}' = 'Azure Cloud Shell'
}
$configs = @(
  (Join-Path $env:LOCALAPPDATA 'Packages\Microsoft.WindowsTerminal_8wekyb3d8bbwe\LocalState\settings.json'),
  (Join-Path $env:LOCALAPPDATA 'Packages\Microsoft.WindowsTerminalPreview_8wekyb3d8bbwe\LocalState\settings.json'),
  (Join-Path $env:LOCALAPPDATA 'Microsoft\Windows Terminal\settings.json')
)
foreach ($c in $configs) {
  if (Test-Path -LiteralPath $c) {
    try {
      $j = Get-Content -Raw -LiteralPath $c | ConvertFrom-Json
      foreach ($p in @($j.profiles.list)) { if ($p.guid -and -not $guids.Contains($p.guid)) { $guids[$p.guid] = $p.name } }
    } catch { Write-Warning "Nao consegui ler $c ($($_.Exception.Message)); sigo com os perfis fixos." }
  }
}

$esquema = Get-Content -Raw -LiteralPath (Join-Path $aqui 'matrix-verde.scheme.json') | ConvertFrom-Json
$gifOrigem = Join-Path $aqui 'chuva-matrix.gif'
$gifDestino = Join-Path $destino 'chuva-matrix.gif'
$perfis = foreach ($g in $guids.Keys) {
  $p = [ordered]@{ updates = $g; colorScheme = $nomeEsquema }
  if (-not $SemFundo) {
    $p.backgroundImage = $gifDestino
    $p.backgroundImageOpacity = $Opacidade
    $p.backgroundImageStretchMode = 'uniformToFill'
    $p.backgroundImageAlignment = 'center'
  }
  [pscustomobject]$p
}
$fragmento = [ordered]@{ schemes = @($esquema); profiles = @($perfis) } | ConvertTo-Json -Depth 6

if ($Simular) {
  "[simular] pasta: $destino"
  "[simular] perfis: $(($guids.Values) -join ', ')"
  if (-not $SemFundo) { "[simular] copiaria o GIF para $gifDestino (opacidade $Opacidade)" }
  "[simular] fragmento:"; $fragmento
  return
}

New-Item -ItemType Directory -Force -Path $destino | Out-Null
if (-not $SemFundo) { Copy-Item -LiteralPath $gifOrigem -Destination $gifDestino -Force }
elseif (Test-Path -LiteralPath $gifDestino) { Remove-Item -LiteralPath $gifDestino -Force }
[IO.File]::WriteAllText((Join-Path $destino 'matrix-verde.json'), $fragmento, (New-Object System.Text.UTF8Encoding($false)))
"Instalado em $destino para $($guids.Count) perfis: $(($guids.Values) -join ', ')."
'Feche e abra o Windows Terminal para ver.'
