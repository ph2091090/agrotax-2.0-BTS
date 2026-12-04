# Passo a Passo para Enviar Alteracoes ao GitHub

## Arquivo criado/modificado

- `app/assets/icons/agrotaxicon` — novo arquivo, copia do icone `agrotax.ico` para usar como icone dos executaveis APK e AppImage Linux

## Comandos para executar

Abra o terminal (Prompt de Comando ou PowerShell) na pasta:

```
f:\downloads\agrotax-2.0-BTS-main\agrotax-2.0-BTS-main
```

### Opcao 1: Usando o script batch criado

```bat
push-github.bat
```

### Opcao 2: Comandos manualmente

```bat
git add -A
git commit -m "feat: adiciona icone agrotaxicon para executaveis APK e AppImage Linux"
git push origin main
```

### Opcao 3: Usando PowerShell

```pwsh
powershell -ExecutionPolicy Bypass -File atualizar-github.ps1
```

## Se o GitHub solicitar autenticacao

O GitHub nao aceita mais senha direta para operacoes via linha de comando. Voce precisa usar um **Personal Access Token (PAT)**:

1. Acesse: https://github.com/settings/tokens
2. Clique em "Generate new token (classic)"
3. Selecione o escopo `repo` (acesso total a repositorios)
4. Gere o token e copie-o
5. Quando o Git pedir usuario, use seu usuario do GitHub
6. Quando pedir senha, cole o PAT (nao a senha da conta)

## O que ja estava configurado (nao precisou de alteracao)

- **APK (Android)**: `AndroidManifest.xml` ja usa `android:icon="@mipmap/ic_launcher"` e o script `generate-assets.js` ja gera os icones para todas as densidades (mdpi, hdpi, xhdpi, xxhdpi, xxxhdpi)
- **AppImage (Linux)**: `package.json` (secao `build.linux`) ja aponta `"icon": "assets/linux"` e o script ja gera PNGs em `assets/linux/` nos tamanhos 16, 32, 48, 64, 128, 256, 512
- **Windows**: `package.json` ja aponta `"icon": "assets/icons/agrotax.ico"` e o script `mark-exe.js` ja aplica o icone nos executaveis via `resedit`

## Repositorio remoto

O remote ja esta configurado:
- URL: https://github.com/ph2091090/agrotax-2.0-BTS.git
- Branch: main