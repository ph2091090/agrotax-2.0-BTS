# Relatório Final — AgroTax 2.0 (BTS)

**Projeto:** AgroTax — calculadora de estimativa tributária para o agronegócio  
**Repositório:** https://github.com/ph2091090/agrotax-2.0-BTS  
**Demo publicada:** https://agrotax-2-0-bts.onrender.com/  
**Data desta auditoria/entrega:** 03/12/2026  
**Versão do pacote desktop/Android:** 2.1.0  
**Commit desta entrega:** branch `main` (hash exato em `git log -1`; envio para `origin/main`)

> Os resultados são **estimativas**. As alíquotas continuam sendo exemplos e **não substituem a análise de um contador**.
> Os preços dos produtos são **cadastrados manualmente pelo administrador**; o sistema não busca nem inventa cotações de mercado.

---

## 1. Resumo executivo

| Item | Situação verificada |
|---|---|
| Banco de dados de produtos/preços | **Implementado** (SQLite, migração não destrutiva, histórico de preços) |
| CRUD de produtos na API | **Implementado e testado** (criar, listar, buscar, filtrar, ordenar, editar, excluir lógica/definitiva) |
| Catálogo público no site | **Implementado** (`/produtos.html`) |
| Cadastro administrativo no site | **Implementado** (`/admin-produtos.html`, token `TOKEN_ADMIN`) |
| Calculadora com contingência offline | **Implementado** (catálogo/regras locais quando a API não responde) |
| Testes da API | **40/40 passando** (`node --test` na pasta `API`) |
| Testes do aplicativo desktop | **16/16 passando** (`node --test tests` na pasta `app`) |
| Build Windows | **Concluído** — `Agrotax.exe` (portátil) e `Agrotax-Setup.exe` (instalador NSIS) |
| Build Android | **Concluído** — APK de debug, APK release não assinado e AAB |
| Build Linux | **Pacote portátil gerado** (`.tar.gz`); `.deb`/AppImage não puderam ser regerados neste Windows |
| Produção `/api/*` | **Ainda 404** — o serviço publicado no Render está entregando apenas o site estático |

---

## 2. O que foi entregue

### 2.1 Banco de dados

- Tabela `produtos` ampliada com: `nome`, `ncm`, `categoria`, `descricao`, `unidade`, `preco_centavos`, `imagem_url`, `ativo`, `criado_em`, `atualizado_em`.
- Nova tabela `produto_precos` para **histórico de preços** (valor, observação, data).
- `API/banco/schema.sql` atualizado e `API/banco/migracoes.js` criado para migrar bancos já existentes **sem apagar dados**.
- `API/iniciarBanco.js` executa schema + migrações + carga inicial no start.
- Carga inicial (`API/banco/dados_iniciais.sql`) com 5 produtos de referência, **sem preço preenchido** (`preco_centavos = NULL`), para deixar explícito que o preço real é responsabilidade do administrador:
  - Soja em grão, Milho em grão, Café cru em grão (Grãos)
  - Boi gordo, Leite in natura (Pecuária)

### 2.2 API REST

Arquivos principais:

- `API/src/modelos/produtoModelo.js` — consultas parametrizadas, busca, filtros, ordenação, paginação, estatísticas, histórico e exclusão.
- `API/src/controladores/produtoControlador.js` — respostas HTTP, validação e tratamento de erros.
- `API/src/rotas/produtoRotas.js` — rotas públicas e administrativas.
- `API/src/utilitarios/validadores.js` — `validarProduto`, `validarPreco`, `validarFiltrosProduto`, `normalizarPreco`.
- `API/src/app.js` — montagem das rotas de produto antes das rotas da calculadora (evita conflito de `/produtos`).

Endpoints:

| Método | Rota | Acesso |
|---|---|---|
| GET | `/api/produtos` | público (array, compatível com a versão anterior) |
| GET | `/api/produtos/busca` | público (busca, categoria, unidade, ordenação, paginação, `comPreco`) |
| GET | `/api/produtos/categorias` | público |
| GET | `/api/produtos/:id` | público |
| GET | `/api/produtos/:id/precos` | público (histórico) |
| GET | `/api/admin/produtos` | token (inclui inativos) |
| GET | `/api/admin/produtos/estatisticas` | token |
| POST | `/api/admin/produtos` | token |
| PUT | `/api/admin/produtos/:id` | token |
| PATCH | `/api/admin/produtos/:id/preco` | token (grava histórico) |
| DELETE | `/api/admin/produtos/:id?definitivo=1` | token |

Validações e regras aplicadas:

- Nome, NCM, categoria e unidade obrigatórios; NCM no formato `0000.00.00`.
- Preço aceito como texto (`"19,90"`) ou inteiro em centavos; convertido para `preco_centavos` sem ponto flutuante.
- `imagem_url` aceita apenas `http(s)` ou caminho iniciado por `/`.
- Exclusão padrão é **lógica** (`ativo = 0`); a definitiva só é permitida se o produto não tiver simulações vinculadas.
- Rotas administrativas exigem `Authorization: Bearer <TOKEN_ADMIN>`; sem token configurado, ficam desativadas.

### 2.3 Front-end

- `front-end/produtos.html` + `front-end/js/produtos.js` — catálogo público com busca, filtro por categoria/unidade, ordenação, paginação, estado vazio/erro, preço “Não informado” quando ausente.
- `front-end/admin-produtos.html` + `front-end/js/admin-produtos.js` — login por token, estatísticas, formulário de criação/edição, alteração de preço, exclusão lógica e definitiva.
- `front-end/js/calculo-local.mjs` — catálogo e regras locais de contingência (mesmos produtos/regras do seed).
- `front-end/js/utilitarios.js` — URL da API configurável, timeout e sinalização de “sem conexão”.
- `front-end/js/calculadora.js` — usa a API e, se ela falhar, calcula com os dados locais exibindo aviso.
- `front-end/js/i18n.js` — novas chaves em português e espanhol.
- `front-end/index.html` e `front-end/css/estilo.css` — link para produtos e estilos de cards, aviso e botão destrutivo.
- O visual, a identidade e as funcionalidades existentes foram preservados.

### 2.4 Aplicativos

- `app/windows/main.js` — menu com “Produtos e preços” (Alt+4), “Cadastro de produtos (admin)” (Alt+5) e “Painel administrativo” (Alt+6).
- `app/package.json` — build ignora `node_modules/**/android/**` e `**/ios/**` (evita caminhos longos e lixo de build Android dentro do app desktop).
- Clientes Windows, Android e Linux continuam apontando para a URL central `https://agrotax-2-0-bts.onrender.com/` (configurável por `AGROTAX_URL`).

---

## 3. Bugs corrigidos

1. **Preço em ponto flutuante** — valores monetários passaram a ser tratados em centavos (`preco_centavos`), evitando erros de arredondamento.
2. **Rota `/produtos` duplicada** — removida de `calculadoraRotas.js`; as rotas de produto são montadas antes, sem conflito.
3. **Banco antigo sem as novas colunas** — criada migração não destrutiva em vez de recriar o banco.
4. **Exclusão de produto com histórico** — exclusão definitiva bloqueada quando existem simulações; padrão é desativação.
5. **Build Windows quebrado por artefatos do Android** — resíduos `node_modules/@capacitor/**/android/build` entravam no pacote e estouravam o limite de caminho do Windows. Foram excluídos do empacotamento e removidos antes do build.
6. **Teste de estrutura do app falhando** — o snapshot `app/backup/front-end` estava desatualizado em relação ao front-end atual; foi ressincronizado.
7. **Falha de ABI do `better-sqlite3`** — o Node 26 do sistema não carrega o binário pré-compilado (ABI 115 × 147). API e builds passaram a usar o Node 20 portátil; documentado abaixo.
8. **Site sem contingência quando a API cai** — calculadora agora funciona com catálogo/regras locais e avisa o usuário.

---

## 4. Evidências de testes e builds

Os logs completos foram salvos em `evidencias/`:

- `evidencias/testes-api.log`
- `evidencias/testes-app.log`
- `evidencias/smoke-local.log`
- `evidencias/build-android.log`
- `evidencias/build-windows.log`

### 4.1 API — 40 testes

Comando (Node 20 portátil):

```text
node --test        # executado em API/
```

Resultado real:

```text
1..40
# tests 40
# pass 40
# fail 0
# cancelled 0
# skipped 0
# todo 0
```

Cobertura inclui: motor tributário, validações, CRUD de produtos, busca/filtros, histórico de preços, autenticação e integração HTTP real com banco.

### 4.2 Aplicativo desktop — 16 testes

```text
node --test tests   # executado em app/
```

Resultado real:

```text
1..16
# tests 16
# pass 16
# fail 0
```

### 4.3 Smoke test local da API e das páginas

```text
200 text/html          /                       (9.915 bytes)
200 text/html          /produtos.html          (3.144 bytes)
200 text/html          /admin-produtos.html    (3.771 bytes)
200 application/json   /api/saude
200 application/json   /api/produtos           (5 produtos)
200 application/json   /api/produtos/busca?busca=soja
200 application/json   /api/produtos/categorias
```

### 4.4 Build Windows

```text
electron-builder ... target=portable ... Agrotax.exe
[agrotax] ícone e versão aplicados: Agrotax.exe
Output: app\build\windows\Agrotax-Setup.exe
[agrotax] Build Windows concluído. Não reeditar os .exe finais.
```

Verificação de execução: o `Agrotax.exe` foi iniciado e permaneceu em execução (PID 13544) até ser encerrado pelo teste.

### 4.5 Build Android

```text
> Task :app:assembleDebug
> Task :app:assembleRelease
> Task :app:bundleRelease
BUILD SUCCESSFUL
```

Artefatos:

- `Agrotax.apk` (APK de debug, assinado com certificado de debug — verificado com `apksigner`)
- `Agrotax-release-unsigned.apk` (release sem assinatura)
- `Agrotax.aab` (Android App Bundle)

> Para publicar na Play Store é necessário assinar o AAB/release APK com uma keystore de produção (ação humana).

### 4.6 Build Linux

```text
electron-builder ... platform=linux arch=x64
```

- O empacotamento Linux (`linux-unpacked`) foi gerado com sucesso.
- Foi criado o pacote portátil `Agrotax-Linux-x64.tar.gz` (contém `Agrotax-Portable/` + lançador `Agrotax-Linux`).
- `.deb` e AppImage **não** puderam ser regerados neste host Windows:
  - `.deb`: o `electron-builder` precisa do `fpm`, que não existe para Windows neste ambiente.
  - AppImage: a criação de symlinks internos exige privilégio de administrador/Modo Desenvolvedor no Windows.
  - Não há WSL/Docker instalados para executar o build Linux de verdade.

---

## 5. Artefatos gerados (caminhos locais)

| Plataforma | Artefato | Tamanho aproximado |
|---|---|---|
| Windows | `app/build/windows/Agrotax.exe` | 66,7 MB |
| Windows | `app/build/windows/Agrotax-Setup.exe` | 75,8 MB |
| Android | `app/build/android/Agrotax.apk` | 6,0 MB |
| Android | `app/build/android/Agrotax-release-unsigned.apk` | 4,8 MB |
| Android | `app/build/android/Agrotax.aab` | 4,2 MB |
| Linux | `app/build/linux/Agrotax-Linux-x64.tar.gz` | 99,3 MB |
| Linux | `app/build/linux/Agrotax.deb` | 73,0 MB (build anterior, mantido) |

> O `Agrotax-Linux-x64.tar.gz` foi gerado localmente e **não é versionado** (a pasta `build/` está no `.gitignore` e o arquivo tem ~99 MB). Os `.exe` e os artefatos Android já rastreados no repositório foram atualizados.

---

## 6. Endereço central da API e situação da produção

- URL central usada pelo site e pelos aplicativos: **`https://agrotax-2-0-bts.onrender.com/`**
- Localmente a API sobe em `http://localhost:3000` e serve site + API na mesma origem.
- No Render, o correto é um **Web Service** (não Static Site) com `rootDir: API`, build `npm install` e start `npm start`; o `render.yaml` já descreve isso.

Verificação real em 03/12/2026:

```text
https://agrotax-2-0-bts.onrender.com/            -> 200 text/html (9.838 bytes)
https://agrotax-2-0-bts.onrender.com/api/saude   -> 404 text/plain
https://agrotax-2-0-bts.onrender.com/api/produtos-> 404 text/plain
https://agrotax-2-0-bts.onrender.com/produtos.html -> 404 text/plain
```

Conclusão: o serviço publicado está entregando **apenas o site estático antigo**. Enquanto o deploy não for corrigido no painel do Render, o site publicado não terá as páginas novas nem a API de produtos. A calculadora local tem contingência offline, mas a correção definitiva depende de acesso ao Render (ação humana).

---

## 7. Tutorial passo a passo

### 7.1 Rodar o projeto localmente

Pré-requisito: **Node.js 20** (o `better-sqlite3` pré-compilado deste projeto é ABI 115; Node 26 falha com `ERR_DLOPEN_FAILED`).

```bash
cd API
npm install
copy .env.example .env      # Windows (Linux/macOS: cp .env.example .env)
npm start
```

Abra `http://localhost:3000`. O próprio Express serve o site e a API.

### 7.2 Cadastrar produtos e preços reais

1. Edite `API/.env` e defina um token forte:

   ```env
   TOKEN_ADMIN=escolha-um-token-longo-e-aleatorio
   ```

2. Reinicie a API.
3. Abra `http://localhost:3000/admin-produtos.html`.
4. Informe o token e clique em entrar.
5. Preencha o produto: nome, NCM, categoria, unidade, descrição e URL de imagem (opcional).
6. Informe o **preço real confirmado**. Deixe em branco se ainda não tiver o dado — o catálogo mostrará “Não informado”. **O sistema não inventa preço.**
7. Salve. O catálogo público fica em `http://localhost:3000/produtos.html`.

Também é possível usar a API diretamente:

```bash
# criar produto
curl -X POST http://localhost:3000/api/admin/produtos \
  -H "Authorization: Bearer SEU_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"nome\":\"Soja em grão\",\"ncm\":\"1201.90.00\",\"categoria\":\"Grãos\",\"unidade\":\"kg\",\"preco\":\"123,45\"}"

# atualizar apenas o preço (gera histórico)
curl -X PATCH http://localhost:3000/api/admin/produtos/1/preco \
  -H "Authorization: Bearer SEU_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"preco_centavos\":12345,\"observacao\":\"Preço confirmado com o fornecedor\"}"

# desativar (exclusão lógica)
curl -X DELETE http://localhost:3000/api/admin/produtos/1 \
  -H "Authorization: Bearer SEU_TOKEN"
```

### 7.3 Regerar os executáveis

Sempre use o Node 20.

**Windows** (na pasta `app`):

```bash
node scripts/build-windows.js
```

Gera `app/build/windows/Agrotax.exe` e `app/build/windows/Agrotax-Setup.exe`.

**Android** (na pasta `app`, com JDK 17 e Android SDK configurados):

```bash
node scripts/build-android.js
```

Gera `app/build/android/Agrotax.apk`, `Agrotax-release-unsigned.apk` e `Agrotax.aab`.
Para assinar a release, configure uma keystore e as variáveis de assinatura no Gradle.

**Linux** (precisa de Linux/WSL/Docker ou de `fpm` + permissão de symlink):

```bash
node scripts/build-linux.js
```

No Windows sem essas ferramentas, gere o pacote portátil a partir de `linux-unpacked` (foi o que fizemos nesta entrega):

```powershell
# exemplo do empacotamento portátil já realizado
tar -czf app/build/linux/Agrotax-Linux-x64.tar.gz -C app/build/linux Agrotax-Portable Agrotax-Linux
```

### 7.4 Publicar a API no Render (necessário para a produção)

1. No painel do Render, confirme que o serviço é **Web Service** (não Static Site).
2. Root Directory: `API`.
3. Build Command: `npm install`.
4. Start Command: `npm start`.
5. Health Check Path: `/api/saude`.
6. Variáveis: `NODE_ENV=production`, `NODE_VERSION=20.18.3`, `TOKEN_ADMIN` (segredo) e `SAL_REGISTRO` (segredo).
7. Faça o deploy e valide `https://agrotax-2-0-bts.onrender.com/api/saude` retornando 200.
8. Atenção: no plano gratuito o disco é efêmero; para persistir produtos/preços use disco persistente ou PostgreSQL.

---

## 8. Pendências que dependem de ação humana

1. **Corrigir o deploy no Render** para Web Service com `rootDir: API` e redeployar. Sem isso, `/api/*` e as páginas novas continuam 404 em produção.
2. **Assinar o Android release** com keystore de produção antes de publicar na Play Store.
3. **Regerar `.deb`/AppImage** em Linux (ou instalar WSL/Docker/fpm) para ter os formatos nativos atualizados.
4. **Cadastrar os preços reais** de cada produto pela área administrativa. Não foram inventados valores.
5. **Configurar `TOKEN_ADMIN` e `SAL_REGISTRO`** como segredos no Render; nenhum segredo foi commitado.
6. **Validar as alíquotas** com um contador antes de uso real.
7. Se o push para o GitHub exigir credencial e ela não estiver disponível, o commit ficará local; o comando está indicado no fim deste relatório.

---

## 9. Arquivos criados e alterados

### Criados

- `API/banco/migracoes.js`
- `API/src/controladores/produtoControlador.js`
- `API/src/rotas/produtoRotas.js`
- `API/testes/produtos.test.js`
- `front-end/produtos.html`
- `front-end/js/produtos.js`
- `front-end/admin-produtos.html`
- `front-end/js/admin-produtos.js`
- `front-end/js/calculo-local.mjs`
- `render.yaml`
- `RELATORIO_FINAL.md` (este arquivo)
- Espelhos em `app/backup/front-end/` dos arquivos novos do site

### Alterados

- `API/banco/schema.sql`
- `API/banco/dados_iniciais.sql`
- `API/iniciarBanco.js`
- `API/src/app.js`
- `API/src/modelos/produtoModelo.js`
- `API/src/rotas/calculadoraRotas.js`
- `API/src/utilitarios/validadores.js`
- `API/.env.example`
- `README.md`
- `front-end/index.html`
- `front-end/css/estilo.css`
- `front-end/js/calculadora.js`
- `front-end/js/utilitarios.js`
- `front-end/js/i18n.js`
- `app/package.json`
- `app/windows/main.js`
- `app/scripts/build-windows.js`
- `app/scripts/make-installer.js`
- `app/tests/estrutura.test.js`
- Binários em `app/build/windows/` e `app/build/android/`
- `app/backup/front-end/` (espelho atualizado)

---

## 10. Conclusão

A base de produtos/preços está funcional e testada (40 testes de API + 16 do app), com CRUD completo, histórico de preços, catálogo público, área administrativa e contingência offline. Os builds Windows e Android foram concluídos e verificados; o Linux foi entregue como pacote portátil. O principal bloqueio restante é **operacional**: o Render está publicando apenas o site estático, então a API e as páginas novas ainda não estão no ar. Assim que o serviço for reconfigurado como Web Service (`rootDir: API`), o mesmo código já testado passa a atender o site, o Android e o desktop de forma centralizada.

### Push do commit (se ainda não estiver no GitHub)

```bash
git push origin main
```

Se o push falhar por credencial, o commit permanece local e pode ser enviado depois com o comando acima após autenticar (`gh auth login` ou token).

---

## 11. Verificação independente de 03/12/2026

Esta seção registra o que foi reexecutado a partir dos arquivos e artefatos, sem reaproveitar conclusões anteriores.

### Revalidado com sucesso

- API: `node --test` em `API/` com Node 20.18.3 — **47/47 testes**.
- Aplicativo: `node --test tests` em `app/` com Node 20.18.3 — **16/16 testes**.
- Windows portátil `Agrotax.exe` e `win-unpacked/AGROTAX.exe`: calculadora, catálogo, busca, filtro por categoria, login administrativo, cadastro, edição de preço, histórico, preload/IPC e modo offline — **18/18 verificações** em cada executável.
- Instalador `Agrotax-Setup.exe`: instalação silenciosa, execução do app instalado, persistência após reiniciar, restauração segura do token e desinstalação (arquivos, registro e atalhos removidos).
- Persistência real no SQLite: produto e preço sobrevivem ao reinício do servidor.
- Migração de bancos antigos: valores legados de `unidade` são copiados para `unidade_medida` sem sobrescrever cadastros novos a cada reinício (teste de regressão em `API/testes/migracoes.test.js`).
- Token administrativo no desktop: passou a ser gravado de forma cifrada (`safeStorage`) pelo processo principal do Electron e restaurado após fechar e reabrir o aplicativo.

### Correções aplicadas nesta verificação

- `API/banco/migracoes.js` e `API/iniciarBanco.js`: migração de unidade corrigida.
- `app/windows/preload.js` e `front-end/js/admin-produtos.js`: ponte segura de sessão para o token administrativo no desktop, mantendo `sessionStorage` no navegador.
- `app/build/windows/Agrotax.exe` e `Agrotax-Setup.exe` recompilados com as correções.
- `Agrotax-Linux-x64.tar.gz`: permissões do lançador e dos binários estavam como `0666`; foram corrigidas para `0755` sem alterar o conteúdo. O pacote continua **sem teste de execução em Linux**.

### Bloqueios externos ainda abertos

1. **Render continua publicando o site estático antigo.** Em 04/12/2026 01:35 UTC, `/` devolvia a página de 24/11 (9.838 bytes), enquanto `/api/saude`, `/api/produtos`, `/produtos.html` e `/js/produtos.js` devolviam 404. O commit `09e3262` já está no GitHub, mas não houve novo deploy.
   - No painel do Render, o serviço precisa ser **Web Service** (não Static Site), com `Root Directory = API`, `Build Command = npm install`, `Start Command = npm start` e `Health Check Path = /api/saude`.
   - Variáveis: `NODE_ENV=production`, `NODE_VERSION=20.18.3`, `ARQUIVO_BANCO=/var/data/agrotax.db`, `CORS_ORIGIN=https://agrotax-2-0-bts.onrender.com`, `TOKEN_ADMIN` e `SAL_REGISTRO` (segredos), `DIAS_RETENCAO_REGISTROS=90`.
   - Disco: montar `/var/data` com 1 GB. Depois, executar um novo deploy e validar as rotas acima.
2. **Android sem assinatura de produção.** `Agrotax.apk` está assinado com certificado **Android Debug**; `Agrotax-release-unsigned.apk` e `Agrotax.aab` não têm assinatura. É necessário fornecer um keystore de produção e configurar `signingConfigs.release` antes de publicar na Play Store.
3. **Linux sem execução real.** A estrutura do `.deb` e do `.tar.gz` foi validada (metadados, `app.asar`, URL de produção e permissões), mas não houve execução em Linux/WSL/Docker neste ambiente. Os pacotes Linux também precisam ser regerados para incorporar o `app.asar` com a correção do token.
4. **Produção é dependência do desktop e do Android.** Ambos abrem a URL `https://agrotax-2-0-bts.onrender.com/`; enquanto o Render não servir a API e as páginas novas, os aplicativos mostram apenas o site antigo (o desktop foi testado com `AGROTAX_URL=http://localhost:3000`).

### Observação ambiental do instalador Windows

O instalador NSIS usa `%TEMP%` para extrair os arquivos. Neste computador, `C:` estava com apenas ~40 MB livres e a instalação falhava; com `TEMP`/`TMP` apontando para um disco com espaço, a instalação concluiu com sucesso. Isso não é um defeito do produto, mas o usuário precisa de cerca de 255 MB livres na unidade de temporários.

### Git

- Commit das correções: `09e3262` (`Corrige migracao de unidade e token do desktop; recompila Windows`), já enviado para `origin/main`.
- Esta seção de verificação foi adicionada em um commit posterior de documentação.
