# Relatório de testes — AgroTax 2.2.0

**Data da execução:** 03/12/2026  
**Ambiente:** Ubuntu 24.04.4 LTS, Linux x86_64, Node.js v18.19.1, npm 9.2.0, git 2.43.0  
**Código testado:** árvore local do repositório, após as alterações desta versão.

> Resultados são de execuções reais nesta máquina. Testes de Windows/macOS e do serviço online estão
> identificados separadamente como **não executados** ou **reprovados**, sem substituição por suposições.

## Resumo

| Área | Comando | Resultado |
|---|---|---|
| API, motor, validações, banco e HTTP | `cd API && npm test` | **37/37 aprovados** |
| Aplicativos Electron/Capacitor (estrutura e empacotamento) | `npm --prefix app test` | **15/15 aprovados** |
| Interface real (Chromium/Playwright) | `cd /tmp/agrotax-pw && npx playwright test` | **11/11 aprovados** |
| Inicialização em pasta limpa | `./iniciar.sh` | **Aprovado** (banco criado, site e API no ar) |
| Persistência após reinício | parar e iniciar o servidor | **Aprovado** (simulação e lead mantidos) |
| Migração de banco antigo | abrir banco criado com o schema anterior | **Aprovado** (dados preservados, colunas novas preenchidas) |
| Backup e restauração do SQLite | `npm run banco:backup` / `banco:restaurar` | **Aprovado** |
| Site oficial no Render | `GET https://agrotax-2-0-bts.onrender.com/` e `/api/saude` | **Reprovado em 03/12/2026**: HTML 200, API 404 |

## 1. Testes automatizados da API

```bash
cd API
npm test
```

Saída final:

```text
1..37
# tests 37
# pass 37
# fail 0
# duration_ms 363.477483
```

Arquivos executados:

- `API/testes/calculadoraTributaria.test.js` — motor de cálculo em centavos, tributos e arredondamento.
- `API/testes/validadores.test.js` — validação de entrada.
- `API/testes/controladores.test.js` — produtos, guia fiscal, cálculo, leads e erros.
- `API/testes/i18n.test.js` — respostas em português e espanhol.
- `API/testes/registroAcesso.test.js` — registro de acesso, hash sem IP, CSV e retenção.
- `API/testes/integracaoHttp.test.js` — **novo**: aplicação Express real, rotas e persistência com banco SQLite em memória.

## 2. Testes dos aplicativos (Android, Windows, Linux)

```bash
npm --prefix app test
```

Saída final:

```text
1..15
# tests 15
# pass 15
# fail 0
```

Cobrem a estrutura dos clientes, sincronização do site, permissões, configuração da URL oficial, ícones,
scripts de build e ausência de segredos embutidos. **Não** foi gerado nem executado um instalador Windows
nesta máquina Linux; o teste valida os scripts e os artefatos esperados, não o `.exe` em si.

## 3. Testes de interface com navegador real

Projeto separado em `/tmp/agrotax-pw`, usando `@playwright/test@1.44.1` e Chromium 1117 contra
`http://localhost:3101` (servidor iniciado por `iniciar.sh` a partir de uma cópia limpa do projeto):

```bash
cd /tmp/agrotax-pw
npx playwright test
```

```text
Running 11 tests using 1 worker

  ✓ TESTE 1 — abertura sem erros de JavaScript
  ✓ TESTE 2 — navegação por menus e links internos
  ✓ TESTE 3 — produtos carregados pela API
  ✓ TESTE 4 — seleção de produto e detalhes do banco
  ✓ TESTES 5-7 — valor, regime, operação e cálculo com resultado
  ✓ TESTE 8 — guia fiscal e regras tributárias vindas do banco
  ✓ TESTE 9 — contato valida e processa envio
  ✓ TESTE 10 — responsividade em celular e desktop
  ✓ tema claro/escuro e idioma PT/ES
  ✓ TESTE 11 — API responde nos endpoints principais
  ✓ TESTE 12 — cálculo é persistido e consultado pela API

  11 passed (10.9s)
```

Também foi conferido no navegador que a seção **Guia fiscal** mostra os tributos e a tabela de regras
vinda de `GET /api/regras`, e que a seleção de produto exibe NCM, categoria, unidade e descrição do banco.

## 4. Inicialização em ambiente limpo

Procedimento: copiar o projeto para `/tmp/agrotax-clean` **sem** `.git`, `node_modules`, `.env` ou banco;
executar `AGROTAX_NO_BROWSER=1 PORT=3101 ./iniciar.sh`.

| Verificação | Resultado |
|---|---|
| Instalação de dependências | OK |
| Criação automática do `.env` | OK |
| Criação e carga do banco | `Banco pronto. Produtos cadastrados: 5. Regras tributárias: 12.` |
| `GET /api/saude` | `200 {"sucesso":true,...}` |
| `GET /api/produtos` | 5 produtos |
| `GET /api/regras` | 12 regras |
| `POST /api/calculos` (R$ 100.000) | total 1.350.000 centavos (13,5%) |
| Página, CSS e módulos JS | 200 |
| Segunda instância na mesma porta | Detectada e recusada, sem derrubar a primeira |

## 5. Persistência, migração, backup e restauração

- **Reinício:** servidor parado e iniciado de novo; `GET /api/calculos/1` continuou devolvendo a simulação
  persistida (total 13,5%) e o lead permaneceu no banco.
- **Migração:** banco criado com o schema antigo foi aberto pelo `iniciarBanco.js`; produto, simulação,
  colunas novas e as 12 regras foram preservados/preenchidos.
- **Backup:** `npm run banco:backup` gerou um arquivo consistente de ~56 KB com o servidor em execução.
- **Restauração:** `npm run banco:restaurar -- dados/backups/<arquivo>.db` preservou o banco atual em
  `.antes-de-restaurar-<timestamp>`, restaurou o backup e o servidor reiniciado leu a simulação normalmente.

## 6. Site oficial no Render (limitação atual)

Em 03/12/2026:

| Requisição | Resultado |
|---|---|
| `GET https://agrotax-2-0-bts.onrender.com/` | 200 (HTML carrega) |
| `GET https://agrotax-2-0-bts.onrender.com/api/saude` | 404 |
| `GET https://agrotax-2-0-bts.onrender.com/api/produtos` | 404 |

Conclusão: o serviço publicado não está executando a API desta versão. O código local passa em todos os
testes; para corrigir a demo é necessário publicar o commit e conferir no Render se o serviço está com
**Root Directory `API`**, **Start Command `npm start`**, **Health Check `/api/saude`** e a versão mais
recente do repositório. O blueprint em `render.yaml` documenta essa configuração. **Não** foi possível
alterar o painel do Render a partir deste ambiente.

## 7. O que não foi testado

- Instaladores `.exe`, `.deb` e AppImage em seus sistemas operacionais de destino (apenas os testes de estrutura).
- Docker: o Docker não está instalado neste ambiente; o `Dockerfile` e o `docker-compose.yml` não foram executados.
- Painel administrativo com `TOKEN_ADMIN` real em produção.
- Serviço online após o redeploy desta versão.
