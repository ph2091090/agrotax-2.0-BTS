-- ATENÇÃO: produtos e alíquotas abaixo são EXEMPLOS para demonstração.
-- Confirme os valores com um contador antes de usar de verdade.
-- A coluna "fonte" identifica a origem do dado; as regras iniciais NÃO são legislação vigente.
-- Os PREÇOS abaixo são valores de REFERÊNCIA (exemplo) para o catálogo funcionar na
-- demonstração. O sistema não busca cotações de mercado: cadastre/atualize os valores
-- reais em /admin-produtos.html (ou POST/PATCH /api/admin/produtos) depois de confirmar
-- com o fornecedor. Confirme também o NCM com um contador.

INSERT OR IGNORE INTO produtos (nome, ncm, descricao, categoria, unidade_medida, preco_centavos) VALUES
  ('Soja em grão',     '1201.90.00', 'Grão de soja para comercialização.',              'Grãos',        'kg',     230),
  ('Milho em grão',    '1005.90.10', 'Milho em grão para comercialização.',             'Grãos',        'kg',     100),
  ('Café cru em grão', '0901.11.10', 'Café cru beneficiado ou não, em grão.',           'Café',         'kg',     2000),
  ('Boi gordo',        '0102.29.90', 'Bovino vivo destinado ao abate.',                  'Pecuária',     'cabeça', 320000),
  ('Leite in natura',  '0401.20.10', 'Leite cru refrigerado ou não, a granel.',         'Lácteos',      'litro',  250);

-- Bancos criados antes desta versão têm os produtos, mas sem preço. Preenche o valor de
-- referência apenas quando ainda não há preço cadastrado (não sobrescreve valores reais).
UPDATE produtos SET preco_centavos = 230    WHERE nome = 'Soja em grão'     AND preco_centavos IS NULL;
UPDATE produtos SET preco_centavos = 100    WHERE nome = 'Milho em grão'    AND preco_centavos IS NULL;
UPDATE produtos SET preco_centavos = 2000   WHERE nome = 'Café cru em grão' AND preco_centavos IS NULL;
UPDATE produtos SET preco_centavos = 320000 WHERE nome = 'Boi gordo'        AND preco_centavos IS NULL;
UPDATE produtos SET preco_centavos = 250    WHERE nome = 'Leite in natura'  AND preco_centavos IS NULL;

-- Bancos criados antes da versão 2.1 já têm os produtos, mas sem os novos campos.
UPDATE produtos SET
  descricao = COALESCE(descricao, 'Grão de soja para comercialização.'),
  categoria = COALESCE(categoria, 'Grãos'),
  unidade_medida = COALESCE(unidade_medida, 'kg')
WHERE nome = 'Soja em grão';

UPDATE produtos SET
  descricao = COALESCE(descricao, 'Milho em grão para comercialização.'),
  categoria = COALESCE(categoria, 'Grãos'),
  unidade_medida = COALESCE(unidade_medida, 'kg')
WHERE nome = 'Milho em grão';

UPDATE produtos SET
  descricao = COALESCE(descricao, 'Café cru beneficiado ou não, em grão.'),
  categoria = COALESCE(categoria, 'Café'),
  unidade_medida = COALESCE(unidade_medida, 'kg')
WHERE nome = 'Café cru em grão';

UPDATE produtos SET
  descricao = COALESCE(descricao, 'Bovino vivo destinado ao abate.'),
  categoria = COALESCE(categoria, 'Pecuária'),
  unidade_medida = COALESCE(unidade_medida, 'cabeça')
WHERE nome = 'Boi gordo';

UPDATE produtos SET
  descricao = COALESCE(descricao, 'Leite cru refrigerado ou não, a granel.'),
  categoria = COALESCE(categoria, 'Lácteos'),
  unidade_medida = COALESCE(unidade_medida, 'litro')
WHERE nome = 'Leite in natura';

INSERT OR IGNORE INTO regras_tributarias
  (tributo, produto_id, regime, operacao, estado_origem, estado_destino, aliquota,
   vigente_desde, fonte, status, observacao) VALUES
  ('ICMS',     0, '*',                 '*',     '*', '*', 12,   '2024-01-01', 'Demonstração AgroTax — validar com contador', 'ativa', 'Alíquota de referência (exemplo)'),
  ('IPI',      0, '*',                 '*',     '*', '*',  0,   '2024-01-01', 'Demonstração AgroTax — validar com contador', 'ativa', 'Produto in natura costuma ser não tributado'),
  ('PIS',      0, 'Lucro Presumido',   '*',     '*', '*',  0.65,'2024-01-01', 'Demonstração AgroTax — validar com contador', 'ativa', 'Regime cumulativo'),
  ('COFINS',   0, 'Lucro Presumido',   '*',     '*', '*',  3,   '2024-01-01', 'Demonstração AgroTax — validar com contador', 'ativa', 'Regime cumulativo'),
  ('PIS',      0, 'Lucro Real',        '*',     '*', '*',  1.65,'2024-01-01', 'Demonstração AgroTax — validar com contador', 'ativa', 'Regime não cumulativo, sem créditos'),
  ('COFINS',   0, 'Lucro Real',        '*',     '*', '*',  7.6, '2024-01-01', 'Demonstração AgroTax — validar com contador', 'ativa', 'Regime não cumulativo, sem créditos'),
  ('PIS',      0, 'Simples Nacional',  '*',     '*', '*',  0,   '2024-01-01', 'Demonstração AgroTax — validar com contador', 'ativa', 'Já incluído no DAS'),
  ('COFINS',   0, 'Simples Nacional',  '*',     '*', '*',  0,   '2024-01-01', 'Demonstração AgroTax — validar com contador', 'ativa', 'Já incluído no DAS'),
  ('PIS',      0, 'Produtor Rural PF', '*',     '*', '*',  0,   '2024-01-01', 'Demonstração AgroTax — validar com contador', 'ativa', 'Não se aplica à pessoa física'),
  ('COFINS',   0, 'Produtor Rural PF', '*',     '*', '*',  0,   '2024-01-01', 'Demonstração AgroTax — validar com contador', 'ativa', 'Não se aplica à pessoa física'),
  ('FUNRURAL', 0, 'Produtor Rural PF', 'Venda', '*', '*',  1.3, '2024-01-01', 'Demonstração AgroTax — validar com contador', 'ativa', 'INSS 1,2% + RAT 0,1% sobre a receita bruta'),
  ('SENAR',    0, 'Produtor Rural PF', 'Venda', '*', '*',  0.2, '2024-01-01', 'Demonstração AgroTax — validar com contador', 'ativa', 'Contribuição ao SENAR sobre a receita bruta');

-- Completa a origem dos dados em bancos antigos (sem sobrescrever uma fonte já informada).
UPDATE regras_tributarias
   SET fonte = 'Demonstração AgroTax — validar com contador'
 WHERE fonte IS NULL OR TRIM(fonte) = '';

UPDATE regras_tributarias
   SET estado_origem = COALESCE(estado_origem, '*'),
       estado_destino = COALESCE(estado_destino, '*'),
       status = COALESCE(status, 'ativa');
