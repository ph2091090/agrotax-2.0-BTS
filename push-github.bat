@echo off
cd /d "%~dp0"
echo ====================================
echo  AGROTAX - Envio para o GitHub
echo ====================================
echo.
echo 1. Adicionando todos os arquivos...
git add -A
if errorlevel 1 (
    echo ERRO ao adicionar arquivos.
    pause
    exit /b 1
)

echo.
echo 2. Fazendo commit...
git commit -m "feat: adiciona icone agrotaxicon para executaveis APK e AppImage Linux"
if errorlevel 1 (
    echo Nenhuma alteracao para commit ou erro no commit.
)

echo.
echo 3. Enviando para o GitHub (https://github.com/ph2091090/agrotax-2.0-BTS)...
git push origin main
if errorlevel 1 (
    echo ERRO ao enviar para o GitHub.
    echo Voce pode precisar configurar credenciais (Personal Access Token).
    pause
    exit /b 1
)

echo.
echo ====================================
echo  Envio concluido com sucesso!
echo ====================================
pause