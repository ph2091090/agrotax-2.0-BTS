# AgroTax

Calculadora de **estimativa tributária para o agronegócio**: o usuário escolhe o produto, informa o valor,
o regime e o tipo de operação, e recebe ICMS, IPI, PIS, COFINS, Funrural e SENAR estimados.

> ⚠️ Os resultados são **estimativas** e as alíquotas iniciais (`API/banco/dados_iniciais.sql`) são **exemplos**.
> Não substituem a análise de um contador.

Demo: https://agrotax-2-0-bts.onrender.com/

> **Situação verificada em 03/12/2026:** a página da demo responde, mas `/api/saude` e `/api/produtos`
> retornam 404. Ou seja, o serviço publicado ainda não executa a API desta versão. Enquanto isso, use o
> **modo local** abaixo; o código local passa em todos os testes. Diagnóstico completo em
> [`documento/RELATORIO_DE_TESTES.md`](documento/RELATORIO_DE_TESTES.md).

## Para a avaliação: qualidade do software e saída de informações

Tudo o que foi pedido está reunido em **[`qualidade-e-saida-de-informacoes/`](qualidade-e-saida-de-informacoes/README.md)**,
com um mapa de onde está cada item e um [roteiro de apresentação](qualidade-e-saida-de-informacoes/ROTEIRO_DE_APRESENTACAO.md):

| Item | Resumo | Detalhes |
|---|---|---|
| UI e UX | Tema claro/escuro, responsivo, acessível, exportar/imprimir resultado | [01-ui-ux](qualidade-e-saida-de-informacoes/01-ui-ux/README.md) |
| Tradução | Português e espanhol (interface + API) | [02-traducao](qualidade-e-saida-de-informacoes/02-traducao/README.md) |
| Portabilidade | Um clique, manual ou Docker; configuração por `.env` | [03-portabilidade](qualidade-e-saida-de-informacoes/03-portabilidade/README.md) |
| Registro de acesso/dados | Registro no banco sem IP, painel `admin.html`, CSV, retenção | [04-registro-de-acesso](qualidade-e-saida-de-informacoes/04-registro-de-acesso/README.md) |

## O que o projeto tem

| Camada | O que foi feito |
|---|---|
| **Banco de dados** | SQLite com 6 tabelas (`produtos`, `produto_precos`, `regras_tributarias`, `simulacoes`, `leads`, `acessos`), migração automática não destrutiva, chaves estrangeiras, `CHECK`, índices, dados de demonstração e backup/restauração |
| **Back-end** | API REST em Express organizada em rotas → controladores → serviços → modelos, com motor de cálculo separado, regras versionadas por data e CRUD completo de produtos/preços (criação, leitura, edição, exclusão lógica/definitiva e histórico de preços) |
| **Front-end** | HTML/CSS/JS em módulos; produtos, detalhes, guia fiscal, tabela de regras e cálculo vêm do banco pela API; catálogo público com busca/filtros/ordenação (`produtos.html`), cadastro administrativo (`admin-produtos.html`) e modo offline de contingência na calculadora |
| **Segurança** | Validação no servidor, consultas parametrizadas, cabeçalhos HTTP (CSP etc.), limite de requisições, CORS restrito, token para área administrativa, escape contra XSS |
| **Testes** | Testes automatizados da API (motor, validações, CRUD de produtos/preços e integração HTTP real), testes dos aplicativos e 11 de interface real (Playwright) + 23 casos manuais em `documento/plano_de_testes.md` |
| **Documentação** | 14 documentos em `documento/` + índice; inclui escopo, requisitos, histórias, plano e relatório de testes, rastreabilidade, ADRs, API, banco, segurança, manual e configuração do banco. Para publicar: `PASSO_A_PASSO_GITHUB.md` |

## Estrutura

```
AgroTax/
├── API/
│   ├── banco/              schema.sql, dados_iniciais.sql e migracoes.js
│   ├── src/
│   │   ├── config/         ambiente.js, conexaoBanco.js, constantes.js
│   │   ├── controladores/  calculadoraControlador, produtoControlador, guiaControlador, leadControlador, regraControlador
│   │   ├── middlewares/    seguranca, limitadorRequisicoes, erros, idioma, autenticacaoAdmin
│   │   ├── registro-acesso/ modelo, middleware, controlador, rotas (registro de acesso e exportação CSV)
│   │   ├── modelos/        produtoModelo, regraModelo, simulacaoModelo, leadModelo
│   │   ├── rotas/          produtoRotas, calculadoraRotas, guiaRotas, regraRotas, leadRotas
│   │   ├── servicos/       calculadoraServico, guiaServico, regraServico
│   │   ├── utilitarios/    calculadoraTributaria (motor), validadores
│   │   ├── app.js
│   │   └── server.js
│   ├── scripts/            backupBanco.js, restaurarBanco.js
│   ├── testes/             6 arquivos, 37 subtests
│   ├── iniciarBanco.js
│   ├── .env.example
│   └── package.json
├── front-end/              index.html, produtos.html, admin-produtos.html, admin.html, css/estilo.css, js/, assets/
├── qualidade-e-saida-de-informacoes/   mapa para avaliação, roteiro e Docker (portabilidade)
├── documento/              14 documentos + README.md (índice)
├── iniciar.bat · iniciar.sh · iniciar.command
├── render.yaml             blueprint opcional do Render
├── PASSO_A_PASSO_GITHUB.md
├── CHANGELOG.md
└── README.md
```

## Como rodar

Requisito: Node.js 18 ou superior.

**Jeito mais rápido:** dê duplo clique em `iniciar.bat` (Windows) ou `iniciar.command` (macOS), ou rode `./iniciar.sh`.
Ele confere o Node, instala as dependências, cria o `.env` e abre o navegador.

**Manualmente:**

```bash
cd API
npm install
cp .env.example .env      # opcional em desenvolvimento
npm run dev               # abre http://localhost:3000 (API + site)
npm test                  # roda os testes
```

O banco é criado sozinho na primeira execução (`API/dados/agrotax.db`). Para recriar manualmente: `npm run banco`.

Também funciona abrindo `front-end/index.html` com o Live Server (porta 5500, com `CORS_ORIGIN` configurado): ele chama a API em `localhost:3000`.

## Modo online e modo local

| Modo | O que abre | Como usar |
|---|---|---|
| **Online** | Site e apps apontando para `https://agrotax-2-0-bts.onrender.com/` | Acesse a URL no navegador ou rode um app já compilado. Exige internet e a API publicada no ar. |
| **Local** | Servidor, banco e site na sua máquina | `./iniciar.sh` (Linux/macOS), `iniciar.bat` (Windows) ou `cd API && npm start`. Site em `http://localhost:3000`. |

Para testar o servidor local nos clientes desktop:

```bash
AGROTAX_URL=http://localhost:3000 npm --prefix app run linux   # ou app:windows
```

No Android, troque `app/capacitor.config.json` → `server.url` para `http://10.0.2.2:3000`
(emulador) ou para o IP da máquina na rede local, e use `cleartext: true` apenas em desenvolvimento.

### Backup do banco

```bash
cd API
npm run banco:backup
npm run banco:restaurar -- dados/backups/agrotax-AAAA-MM-DDTHH-MM-SS-000Z.db
```

O backup pode ser feito com o servidor no ar; a restauração deve ser feita com o servidor parado.
Guia completo: `documento/GUIA_CONFIGURACAO_BANCO.md`.

## Variáveis de ambiente (`API/.env`)

| Variável | Para que serve |
|---|---|
| `PORT` | Porta do servidor (padrão 3000) |
| `NODE_ENV` | `production` liga o HSTS e fecha o CORS |
| `CORS_ORIGIN` | Sites autorizados a chamar a API |
| `ARQUIVO_BANCO` | Caminho do arquivo SQLite |
| `TOKEN_ADMIN` | Senha da área administrativa: leads, acessos, cadastro de produtos/preços (`/api/admin/produtos`) e exportações CSV. Vazio = área administrativa desativada |
| `SAL_REGISTRO` | Sal do hash de IP do registro de acesso (use valor aleatório em produção) |
| `DIAS_RETENCAO_REGISTROS` | Dias de retenção dos acessos (padrão 90) |

## Como cadastrar produtos e preços

1. Defina um token forte em `API/.env`:
   ```bash
   TOKEN_ADMIN=escolha-um-token-longo-e-aleatorio
   ```
2. Reinicie a API (`npm start` ou `npm run dev`).
3. Abra `http://localhost:3000/admin-produtos.html` (ou, no site publicado, `/admin-produtos.html`).
4. Informe o token, crie o produto (nome, NCM, categoria, unidade de medida, descrição, imagem opcional) e informe o **preço real confirmado**. Os dados iniciais trazem **preços de referência (exemplo)** para o catálogo já funcionar; o sistema **não busca cotações de mercado**, então confirme e atualize os valores. Enquanto não houver preço, aparece “Não informado”.
5. O catálogo público fica em `/produtos.html`; a calculadora usa os produtos ativos.
6. Cada alteração de preço grava uma linha em `produto_precos` (histórico). A exclusão padrão é lógica (desativa); a definitiva só é permitida se o produto não tiver simulações.

Também é possível usar a API diretamente:

```bash
# criar
curl -X POST http://localhost:3000/api/admin/produtos \
  -H "Authorization: Bearer $TOKEN_ADMIN" -H "Content-Type: application/json" \
  -d '{"nome":"Soja em grão","ncm":"1201.90.00","categoria":"Grãos","unidade_medida":"kg","preco":"123,45"}'

# atualizar preço (histórico automático)
curl -X PATCH http://localhost:3000/api/admin/produtos/1/preco \
  -H "Authorization: Bearer $TOKEN_ADMIN" -H "Content-Type: application/json" \
  -d '{"preco_centavos":12345,"observacao":"Preço confirmado com o fornecedor"}'
```

### Endpoints de produtos

| Método | Rota | Acesso |
|---|---|---|
| GET | `/api/produtos` | público (array, compatível com a versão anterior) |
| GET | `/api/produtos/busca?busca=&categoria=&unidade=&ordenar=&direcao=&pagina=&limite=&comPreco=` | público (paginado) |
| GET | `/api/produtos/categorias` | público |
| GET | `/api/produtos/:id` | público |
| GET | `/api/produtos/:id/precos` | público (histórico) |
| GET | `/api/admin/produtos` | token (inclui inativos) |
| GET | `/api/admin/produtos/estatisticas` | token |
| POST | `/api/admin/produtos` | token |
| PUT | `/api/admin/produtos/:id` | token |
| PATCH | `/api/admin/produtos/:id/preco` | token |
| DELETE | `/api/admin/produtos/:id[?definitivo=1]` | token |

## Deploy no Render

- **Root Directory:** `API` · **Build:** `npm install` · **Start:** `npm start` · **Health Check:** `/api/saude`
- Variáveis: `NODE_ENV=production`, `NODE_VERSION=20.18.3`, `ARQUIVO_BANCO=/var/data/agrotax.db` e, para o painel administrativo, `TOKEN_ADMIN` com um valor longo e aleatório. Defina também `SAL_REGISTRO`.
- O `render.yaml` deste repositório descreve o serviço, o health check e o disco persistente. Ele é opcional: em um serviço já existente, copie os mesmos valores no painel.
- O Express serve `front-end/` e `/api` na mesma origem; por isso o navegador usa `/api` relativo.
- ⚠️ **Situação verificada em 03/12/2026:** `https://agrotax-2-0-bts.onrender.com/` entrega o site estático, mas `/api/saude` e `/api/produtos` respondem **404** — o serviço publicado não está rodando o Express (provavelmente é um Static Site ou o deploy da pasta `API` não foi aplicado). Enquanto isso, a calculadora usa o modo offline de contingência. Para corrigir, publique como **Web Service** com `rootDir: API` e faça um novo deploy.
- ⚠️ No plano gratuito o disco é **efêmero**: o SQLite volta ao estado inicial a cada deploy. Para guardar produtos, preços, leads e simulações de forma permanente, use um plano com disco persistente (montado em `/var/data`) ou migre para PostgreSQL.
- Se a página abrir mas `/api/saude` responder 404, o Render não está executando a API desta versão. Confira Root Directory, Start Command, branch/commit e os logs. Diagnóstico de 03/12/2026 em `documento/RELATORIO_DE_TESTES.md`.

## Testes

```bash
cd API && npm test                 # testes da API
npm --prefix app test             # testes dos aplicativos
# Interface real: veja documento/RELATORIO_DE_TESTES.md (Playwright)
```

## Como atualizar uma alíquota quando a lei mudar

Não edite o código. Insira uma regra nova em `regras_tributarias` com `vigente_desde` na nova data e preencha
`vigente_ate` da regra antiga. Detalhes em `documento/banco-de-dados.md`.

## Limitações conhecidas

- Alíquotas são exemplos; falta validar com contador (ICMS real varia por estado, NCM e operação).
- Não há contas de usuário nem login: a única área restrita é a administrativa (produtos/preços, leads e acessos), protegida pelo `TOKEN_ADMIN` (Bearer). Use HTTPS em produção.
- Preços são cadastrados manualmente pelo administrador; o sistema não busca cotações de mercado.
- A produção atual responde 404 em `/api/*`; veja a seção de deploy para corrigir (Web Service com `rootDir: API`).
- Limite de requisições em memória: vale para uma instância só.
