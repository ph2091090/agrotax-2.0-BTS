# Banco de dados (SQLite)

Arquivos: `API/banco/schema.sql` (estrutura) e `API/banco/dados_iniciais.sql` (exemplos).
Executados por `iniciarBanco.js`; podem rodar várias vezes sem duplicar dados (`IF NOT EXISTS`, `INSERT OR IGNORE`).

```
produtos 1 ───< simulacoes
regras_tributarias   (produto_id = 0 significa "todos os produtos")
leads                (formulário de contato)
```

## `produtos`
| Coluna | Tipo | Observação |
|---|---|---|
| id | INTEGER PK | autoincremento |
| nome | TEXT | obrigatório |
| ncm | TEXT | obrigatório e único |
| descricao | TEXT | texto explicativo mostrado na interface |
| categoria | TEXT | agrupamento (Grãos, Cafeicultura, Pecuária etc.) |
| unidade_medida | TEXT | padrão `kg` |
| ativo | INTEGER | 0 ou 1 (`CHECK`) |
| criado_em | TEXT | data/hora de criação |

## `regras_tributarias`
| Coluna | Tipo | Observação |
|---|---|---|
| tributo | TEXT | `ICMS`, `IPI`, `PIS`, `COFINS`, `FUNRURAL` ou `SENAR` (`CHECK`) |
| produto_id | INTEGER | 0 = vale para todos |
| regime | TEXT | `*` = todos |
| operacao | TEXT | `*` = todas (`Compra`/`Venda`) |
| estado_origem / estado_destino | TEXT | UF ou `*` = qualquer |
| aliquota | REAL | de 0 a 100 (`CHECK`) |
| vigente_desde / vigente_ate | TEXT | datas `AAAA-MM-DD`; `vigente_ate` nulo = em vigor |
| observacao | TEXT | texto mostrado ao usuário |
| fonte | TEXT | origem do valor (as regras iniciais são demonstração) |
| status | TEXT | `ativa` ou `inativa` (`CHECK`) |
| criado_em | TEXT | data/hora de criação |

Única por `(tributo, produto_id, regime, operacao, estado_origem, estado_destino, vigente_desde)`.
Apenas regras com `status = 'ativa'` e vigência válida são usadas no cálculo e em `GET /api/regras`.

## `simulacoes`
Guarda cada cálculo (valores em **centavos**) e o resultado completo em `resultado_json`.
`produto_id` tem chave estrangeira para `produtos` (as chaves estrangeiras são ativadas com `PRAGMA foreign_keys = ON`).
Índice em `criado_em`.

## `leads`
`nome`, `email`, `mensagem`, `criado_em`. Só é lida pela rota protegida `GET /api/leads`.

## Exemplo: o ICMS mudou em 2027

```sql
UPDATE regras_tributarias SET vigente_ate = '2026-12-31'
 WHERE tributo = 'ICMS' AND produto_id = 0 AND regime = '*' AND operacao = '*' AND vigente_ate IS NULL;

INSERT INTO regras_tributarias (tributo, regime, operacao, aliquota, vigente_desde, observacao)
VALUES ('ICMS', '*', '*', 18, '2027-01-01', 'Nova alíquota de referência');
```

O sistema passa a usar 18% a partir de 2027 e continua sabendo que antes era 12%. Em produção, preencha
também `fonte` e `status = 'ativa'` e valide o valor com um contador.

## Migração, demonstração e backup

- `API/iniciarBanco.js` executa `schema.sql`, aplica migrações de colunas em bancos antigos e roda
  `dados_iniciais.sql`. É seguro executar várias vezes.
- As 12 regras e os 5 produtos iniciais são **demonstração** (`fonte` identificada); o site mostra o aviso
  “Demonstração AgroTax — validar com contador”.
- `npm run banco:backup` cria uma cópia consistente em `API/dados/backups/`.
- `npm run banco:restaurar -- <arquivo>` restaura com o servidor parado e preserva o banco anterior.
- Guia completo: `documento/GUIA_CONFIGURACAO_BANCO.md`.

## Tabela `acessos` (registro de acesso)

Uma linha por acesso ao site/API: `criado_em`, `id_requisicao`, `metodo`, `rota` (números viram `:id`), `status`, `duracao_ms`,
`ip_hash` (hash do IP com sal; o IP não é guardado), `idioma` e `navegador` (até 120 caracteres). Índice em `criado_em`.
Registros com mais de `DIAS_RETENCAO_REGISTROS` dias (padrão 90) são apagados ao iniciar o servidor.
