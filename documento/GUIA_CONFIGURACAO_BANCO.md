# Guia de configuração do banco de dados

O AgroTax usa **SQLite** (arquivo único) tanto no computador do usuário quanto no servidor.
Não é necessário instalar MySQL/PostgreSQL. O banco é criado e migrado automaticamente por
`API/iniciarBanco.js` quando o servidor inicia.

## 1. Onde o banco fica

| Ambiente | `ARQUIVO_BANCO` | Resultado |
|---|---|---|
| Desenvolvimento/local (padrão) | `dados/agrotax.db` | `API/dados/agrotax.db` |
| Testes automatizados | `:memory:` | Banco temporário em memória |
| Render com disco persistente | `/var/data/agrotax.db` | Fora do diretório efêmero do deploy |
| Docker | `/dados/agrotax.db` | Volume `agrotax_dados` |

O caminho relativo é resolvido a partir da pasta `API`. O arquivo e seus auxiliares
(`agrotax.db-wal`, `agrotax.db-shm`) não vão para o Git (veja `.gitignore`).

## 2. Variáveis de ambiente

Copie `API/.env.example` para `API/.env` (o `.env` nunca deve ser publicado):

```dotenv
PORT=3000
NODE_ENV=development
CORS_ORIGIN=http://127.0.0.1:5500,http://localhost:5500
ARQUIVO_BANCO=dados/agrotax.db
TOKEN_ADMIN=
SAL_REGISTRO=
DIAS_RETENCAO_REGISTROS=90
```

| Variável | Obrigatória? | Observação |
|---|---|---|
| `ARQUIVO_BANCO` | não | Padrão `dados/agrotax.db`. Use caminho absoluto em produção. |
| `TOKEN_ADMIN` | produção (se quiser painel) | Sem ele, rotas de leads/admin respondem 404. |
| `SAL_REGISTRO` | produção (recomendado) | Sal do hash de IP; use valor longo e aleatório. |
| `DIAS_RETENCAO_REGISTROS` | não | Padrão 90 dias; registros antigos são apagados ao iniciar. |
| `CORS_ORIGIN` | não | Sites adicionais autorizados; a própria origem do Render não precisa. |

## 3. Primeira execução local

```bash
cd API
npm install
cp .env.example .env
npm run banco
npm start
```

O comando `npm run banco` é idempotente: pode ser executado várias vezes. Ele:

1. cria as tabelas que faltam (`schema.sql`);
2. adiciona colunas novas em bancos antigos (migração automática);
3. insere os produtos e as regras de demonstração que ainda não existem (`dados_iniciais.sql`);
4. mostra a contagem final, por exemplo `Banco pronto. Produtos cadastrados: 5. Regras tributárias: 12.`.

Para apagar tudo e começar de novo (apenas em desenvolvimento):

```bash
cd API
rm -f dados/agrotax.db dados/agrotax.db-wal dados/agrotax.db-shm
npm run banco
```

## 4. Demonstração x dados reais

As alíquotas e os produtos iniciais são **exemplos de demonstração** e aparecem identificados como
“Demonstração AgroTax — validar com contador”. Antes de usar com um cliente:

1. peça a um contador para revisar as regras;
2. encerre a vigência das regras antigas com `vigente_ate`;
3. insira as regras corretas com `vigente_desde`, `fonte` e `status = 'ativa'`.

Enquanto o banco estiver vazio de produtos, o site mostra uma mensagem de configuração em vez de
inventar dados. Não edite o JavaScript para “colocar” alíquotas: atualize o banco.

## 5. Atualizar alíquotas sem alterar o código

```sql
UPDATE regras_tributarias
   SET vigente_ate = '2026-12-31', status = 'inativa'
 WHERE tributo = 'ICMS' AND produto_id = 0 AND regime = '*'
   AND operacao = '*' AND vigente_ate IS NULL;

INSERT INTO regras_tributarias
  (tributo, produto_id, regime, operacao, estado_origem, estado_destino,
   aliquota, vigente_desde, observacao, fonte, status)
VALUES
  ('ICMS', 0, '*', '*', '*', '*',
   18, '2027-01-01', 'Nova alíquota de referência', 'Exemplo — validar com contador', 'ativa');
```

A simulação antiga continua guardada com o resultado da época. A partir de 01/01/2027, o cálculo e o
Guia Fiscal passam a usar a nova regra.

## 6. Backup e restauração

Enquanto o servidor estiver rodando (o backup é consistente):

```bash
cd API
npm run banco:backup
# Backup criado: .../API/dados/backups/agrotax-2026-12-03T14-46-20-083Z.db
```

Para restaurar, **pare o servidor** antes:

```bash
cd API
npm run banco:restaurar -- dados/backups/agrotax-2026-12-03T14-46-20-083Z.db
npm start
```

O script valida se o arquivo é um banco do AgroTax, guarda o banco atual como
`agrotax.db.antes-de-restaurar-<timestamp>` e remove os arquivos `-wal`/`-shm` antigos.

Em produção no Render, baixe o backup pelo shell/disco ou use a mesma rotina dentro de um job.
O arquivo SQLite pode ser copiado com segurança enquanto o servidor está no ar por meio de
`npm run banco:backup`.

## 7. Deploy no Render

Configuração mínima:

| Item | Valor |
|---|---|
| Root Directory | `API` |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Health Check Path | `/api/saude` |
| `NODE_ENV` | `production` |
| `ARQUIVO_BANCO` | `/var/data/agrotax.db` |
| Disco persistente | montar em `/var/data`, 1 GB |

O `render.yaml` do repositório já descreve essa configuração. **Atenção:** o plano gratuito do Render
não oferece disco persistente e apaga o SQLite a cada deploy/reinício. Use um plano com disco para
persistir simulações e leads, ou migre para PostgreSQL.

Se a demo abrir o site mas `/api/saude` responder 404, o serviço publicado não está executando esta
API. Confira Root Directory, Start Command, branch/commit e os logs do Render.

## 8. Problemas comuns

| Sintoma | Causa provável | Solução |
|---|---|---|
| `SQLITE_CANTOPEN` | Pasta do arquivo não existe ou sem permissão | Crie a pasta e ajuste o dono; use caminho absoluto |
| `Banco pronto. Produtos cadastrados: 0` | `dados_iniciais.sql` não rodou ou foi alterado | Execute `npm run banco` e confira os logs |
| Site mostra “configure o banco” | Banco vazio | Rode `npm run banco` ou cadastre produtos |
| Dados voltam ao estado inicial no Render | Disco efêmero | Configure disco persistente e `ARQUIVO_BANCO=/var/data/agrotax.db` |
| Duas instâncias na mesma porta | Outro servidor já está no ar | Use `GET /api/saude` ou mate o processo antigo |
| `database is locked` | Muitas escritas simultâneas no mesmo arquivo | Uma instância só; para escala, migre para PostgreSQL |

## 9. Estrutura resumida

- `produtos` — NCM, descrição, categoria, unidade e status.
- `regras_tributarias` — tributo, produto, regime, operação, origem/destino, alíquota, vigência,
  observação, fonte e status.
- `simulacoes` — entrada e resultado completo em JSON, valores em centavos.
- `leads` — contatos do formulário.
- `acessos` — registro de acesso sem IP (hash com sal), usado pelo painel admin e retenção.

Detalhes de colunas: `documento/banco-de-dados.md`.
