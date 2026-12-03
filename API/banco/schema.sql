-- AgroTax: estrutura do banco (SQLite). Pode rodar várias vezes sem apagar dados.
-- Campos adicionados após a versão 2.0 são criados também por migração automática
-- em API/iniciarBanco.js, para não perder bancos já existentes.

CREATE TABLE IF NOT EXISTS produtos (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  nome             TEXT NOT NULL,
  ncm              TEXT NOT NULL UNIQUE,
  descricao        TEXT NOT NULL DEFAULT '',
  categoria        TEXT NOT NULL DEFAULT '',
  unidade_medida   TEXT NOT NULL DEFAULT 'kg',
  preco_centavos   INTEGER CHECK (preco_centavos IS NULL OR preco_centavos >= 0),
  imagem_url       TEXT NOT NULL DEFAULT '',
  ativo            INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  criado_em        TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_produtos_ativo ON produtos (ativo);
CREATE INDEX IF NOT EXISTS idx_produtos_categoria ON produtos (categoria);

-- Histórico de preços informados pelo administrador. O preço vigente também fica
-- em produtos.preco_centavos para consulta rápida; esta tabela guarda o histórico.
CREATE TABLE IF NOT EXISTS produto_precos (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  produto_id     INTEGER NOT NULL REFERENCES produtos(id) ON DELETE CASCADE,
  preco_centavos INTEGER NOT NULL CHECK (preco_centavos >= 0),
  vigente_desde  TEXT NOT NULL DEFAULT (datetime('now')),
  observacao     TEXT,
  criado_em      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_produto_precos_produto ON produto_precos (produto_id, criado_em);

-- Alíquotas versionadas por data. Se a lei mudar, INSIRA uma regra nova (não edite a antiga).
-- produto_id = 0  -> vale para qualquer produto.   regime/operacao = '*' -> vale para todos.
-- estado_origem/estado_destino = '*' -> vale para qualquer UF.
CREATE TABLE IF NOT EXISTS regras_tributarias (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  tributo        TEXT NOT NULL CHECK (tributo IN ('ICMS','IPI','PIS','COFINS','FUNRURAL','SENAR')),
  produto_id     INTEGER NOT NULL DEFAULT 0,
  regime         TEXT NOT NULL DEFAULT '*',
  operacao       TEXT NOT NULL DEFAULT '*',
  estado_origem  TEXT NOT NULL DEFAULT '*',
  estado_destino TEXT NOT NULL DEFAULT '*',
  aliquota       REAL NOT NULL CHECK (aliquota >= 0 AND aliquota <= 100),
  vigente_desde  TEXT NOT NULL,
  vigente_ate    TEXT,
  fonte          TEXT,
  status         TEXT NOT NULL DEFAULT 'ativa' CHECK (status IN ('ativa', 'inativa')),
  observacao     TEXT,
  criado_em      TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (tributo, produto_id, regime, operacao, estado_origem, estado_destino, vigente_desde)
);

CREATE TABLE IF NOT EXISTS simulacoes (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  produto_id       INTEGER NOT NULL REFERENCES produtos(id),
  valor_centavos   INTEGER NOT NULL CHECK (valor_centavos > 0),
  regime           TEXT NOT NULL,
  operacao         TEXT NOT NULL,
  total_centavos   INTEGER NOT NULL,
  resultado_json   TEXT NOT NULL,
  criado_em        TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_simulacoes_criado_em ON simulacoes (criado_em);

CREATE TABLE IF NOT EXISTS leads (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  nome       TEXT NOT NULL,
  email      TEXT NOT NULL,
  mensagem   TEXT NOT NULL,
  criado_em  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Registro de acesso (1 linha por requisição ao site/API). Não guarda IP nem corpo da requisição:
-- só o hash do IP (para contar visitantes únicos sem identificar ninguém). Ver qualidade-e-saida-de-informacoes/04-registro-de-acesso.
CREATE TABLE IF NOT EXISTS acessos (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  criado_em      TEXT NOT NULL DEFAULT (datetime('now')),
  id_requisicao  TEXT NOT NULL,
  metodo         TEXT NOT NULL,
  rota           TEXT NOT NULL,
  status         INTEGER NOT NULL,
  duracao_ms     INTEGER NOT NULL,
  ip_hash        TEXT NOT NULL,
  idioma         TEXT NOT NULL DEFAULT 'pt',
  navegador      TEXT
);
CREATE INDEX IF NOT EXISTS idx_acessos_criado_em ON acessos (criado_em);
