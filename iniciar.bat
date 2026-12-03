@echo off
chcp 65001 >nul
setlocal EnableExtensions
rem Inicia o AgroTax no Windows no MODO LOCAL:
rem confere o Node, instala dependencias, cria o .env, inicializa o banco,
rem sobe a API + site, verifica a resposta e abre o navegador.

cd /d "%~dp0API"
if errorlevel 1 ( echo ERRO: nao foi possivel entrar na pasta API. & pause & exit /b 1 )

where node >nul 2>nul
if errorlevel 1 (
  echo ERRO: Node.js nao encontrado. Instale a versao LTS em https://nodejs.org e tente de novo.
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo ERRO: npm nao encontrado. Reinstale o Node.js e tente de novo.
  pause
  exit /b 1
)

for /f "delims=" %%V in ('node -p "process.versions.node.split('.')[0]"') do set "MAIOR_NODE=%%V"
if %MAIOR_NODE% LSS 18 (
  echo ERRO: Node.js 18 ou superior e necessario. Versao atual:
  node --version
  pause
  exit /b 1
)

if not exist node_modules (
  echo Instalando dependencias ^(npm install^)...
  call npm install --no-audit --no-fund
  if errorlevel 1 ( echo ERRO: falha no npm install. & pause & exit /b 1 )
)

if not exist .env (
  copy .env.example .env >nul
  echo Arquivo API\.env criado a partir de API\.env.example.
)

echo Inicializando/atualizando o banco de dados...
call npm run banco
if errorlevel 1 ( echo ERRO: falha ao inicializar o banco de dados. & pause & exit /b 1 )

for /f "delims=" %%P in ('node -e "require('dotenv').config(); process.stdout.write(String(Number(process.env.PORT) || 3000));"') do set "PORTA=%%P"
if "%PORTA%"=="" set "PORTA=3000"
set "URL=http://localhost:%PORTA%"

node -e "fetch(process.argv[1] + '/api/saude').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))" "%URL%" >nul 2>nul
if not errorlevel 1 (
  echo O AgroTax ja esta rodando em %URL%
  if not "%AGROTAX_NO_BROWSER%"=="1" start "" "%URL%"
  exit /b 0
)

echo Iniciando o servidor em %URL% ^(Ctrl+C para parar^)...
if not "%AGROTAX_NO_BROWSER%"=="1" (
  start "" /b powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 40;$i++){ try { $r=Invoke-WebRequest -UseBasicParsing '%URL%/api/saude' -TimeoutSec 1; if($r.StatusCode -eq 200){ Start-Process '%URL%'; break } } catch {}; Start-Sleep -Milliseconds 500 }"
)

call npm start
if errorlevel 1 (
  echo.
  echo ERRO: o servidor encerrou com falha. Verifique se a porta %PORTA% esta livre.
  pause
  exit /b 1
)
endlocal
