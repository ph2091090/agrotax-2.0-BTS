#!/usr/bin/env pwsh
# Script para atualizar o repositório GitHub com todos os arquivos modificados/criados

Set-Location -Path $PSScriptRoot

Write-Host "====================================" -ForegroundColor Cyan
Write-Host " AGROTAX - Atualizacao do GitHub" -ForegroundColor Cyan
Write-Host "====================================" -ForegroundColor Cyan
Write-Host ""

# 1. Adicionar todos os arquivos
Write-Host "1. Adicionando todos os arquivos (git add -A)..." -ForegroundColor Yellow
git add -A 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERRO ao adicionar arquivos." -ForegroundColor Red
    exit 1
}

# 2. Verificar status
Write-Host ""
Write-Host "2. Status dos arquivos:" -ForegroundColor Yellow
git status --short 2>&1

# 3. Commit
Write-Host ""
Write-Host "3. Fazendo commit..." -ForegroundColor Yellow
git commit -m "feat: atualiza icone agrotaxicon e sincroniza arquivos para APK e AppImage Linux" 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "Nenhuma alteracao para commit ou erro no commit." -ForegroundColor Yellow
}

# 4. Push
Write-Host ""
Write-Host "4. Enviando para o GitHub (origin/main)..." -ForegroundColor Yellow
git push origin main 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "" -ForegroundColor Red
    Write-Host "ERRO ao enviar para o GitHub." -ForegroundColor Red
    Write-Host "Voce pode precisar configurar credenciais (Personal Access Token)." -ForegroundColor Red
    Write-Host "Gere um token em: https://github.com/settings/tokens" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "====================================" -ForegroundColor Green
Write-Host " Atualizacao concluida com sucesso!" -ForegroundColor Green
Write-Host "====================================" -ForegroundColor Green