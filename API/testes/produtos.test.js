// Integração HTTP real: sobe o Express em uma porta efêmera e usa fetch.
process.env.ARQUIVO_BANCO = ':memory:';
process.env.TOKEN_ADMIN = 'token-de-teste-produtos';
process.env.NODE_ENV = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');
const { iniciarBanco } = require('../iniciarBanco');
iniciarBanco();

const app = require('../src/app');
const TOKEN = process.env.TOKEN_ADMIN;
const auth = { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' };

let servidor;
let base;

test.before(async () => {
  await new Promise((resolve) => {
    servidor = app.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${servidor.address().port}`;
});

test.after(async () => {
  await new Promise((resolve) => servidor.close(resolve));
});

const pedir = async (caminho, opcoes = {}) => {
  const resposta = await fetch(base + caminho, opcoes);
  const corpo = await resposta.json().catch(() => null);
  return { status: resposta.status, corpo, headers: resposta.headers };
};

test('GET /api/saude responde 200', async () => {
  const r = await pedir('/api/saude');
  assert.equal(r.status, 200);
  assert.equal(r.corpo.dados.status, 'ok');
});

test('catálogo público lista os produtos de exemplo com preços de referência', async () => {
  const r = await pedir('/api/produtos');
  assert.equal(r.status, 200);
  assert.ok(Array.isArray(r.corpo.dados));
  assert.equal(r.corpo.dados.length, 5);
  assert.equal(r.headers.get('x-total-count'), '5');
  for (const produto of r.corpo.dados) {
    assert.equal(typeof produto.preco_centavos, 'number');
    assert.ok(produto.preco_centavos > 0);
    assert.equal(produto.tem_preco, true);
    assert.ok(produto.nome);
    assert.ok(produto.ncm);
  }
});

test('filtro comPreco retorna os produtos que já têm preço', async () => {
  const r = await pedir('/api/produtos/busca?comPreco=1');
  assert.equal(r.status, 200);
  assert.equal(r.corpo.dados.total, 5);
  assert.ok(r.corpo.dados.itens.every((p) => p.tem_preco && p.preco_centavos > 0));
});

test('pesquisa, filtro por categoria e paginação funcionam', async () => {
  const busca = await pedir('/api/produtos?busca=soja');
  assert.equal(busca.status, 200);
  assert.equal(busca.corpo.dados.length, 1);
  assert.equal(busca.corpo.dados[0].nome, 'Soja em grão');

  const categoria = await pedir('/api/produtos?categoria=Grãos');
  assert.equal(categoria.corpo.dados.length, 2);
  assert.ok(categoria.corpo.dados.every((p) => p.categoria === 'Grãos'));

  const cafe = await pedir('/api/produtos?categoria=Café');
  assert.equal(cafe.corpo.dados.length, 1);
  assert.equal(cafe.corpo.dados[0].nome, 'Café cru em grão');

  const pagina = await pedir('/api/produtos/busca?pagina=2&limite=2&ordenar=nome&direcao=asc');
  assert.equal(pagina.status, 200);
  assert.equal(pagina.corpo.dados.itens.length, 2);
  assert.equal(pagina.corpo.dados.total, 5);
  assert.equal(pagina.corpo.dados.paginas, 3);
});

test('rotas administrativas exigem token válido', async () => {
  assert.equal((await pedir('/api/admin/produtos')).status, 401);
  const errado = await pedir('/api/admin/produtos', { headers: { Authorization: 'Bearer errado' } });
  assert.equal(errado.status, 401);
  const ok = await pedir('/api/admin/produtos', { headers: auth });
  assert.equal(ok.status, 200);
  assert.equal(ok.corpo.dados.total, 5);
});

test('validação rejeita produto inválido e NCM duplicado', async () => {
  const invalido = await pedir('/api/admin/produtos', {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({ nome: 'X', ncm: '', preco_centavos: -1, imagem_url: 'javascript:alert(1)' }),
  });
  assert.equal(invalido.status, 400);
  assert.match(invalido.corpo.erro, /nome/i);

  const duplicado = await pedir('/api/admin/produtos', {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({ nome: 'Outra soja', ncm: '1201.90.00' }),
  });
  assert.equal(duplicado.status, 409);
});

test('CRUD completo: cria, lê, atualiza preço, histórico e exclui', async () => {
  const criado = await pedir('/api/admin/produtos', {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({
      nome: 'Produto de teste automatizado',
      ncm: '9999.99.99',
      categoria: 'Testes',
      descricao: 'Criado pelo teste de integração e removido no final.',
      unidade: 'kg',
      preco: '12,34',
      imagem_url: '',
      ativo: true,
    }),
  });
  assert.equal(criado.status, 201);
  const id = criado.corpo.dados.id;
  assert.equal(criado.corpo.dados.preco_centavos, 1234);
  assert.equal(criado.corpo.dados.tem_preco, true);

  const lido = await pedir(`/api/produtos/${id}`);
  assert.equal(lido.status, 200);
  assert.equal(lido.corpo.dados.nome, 'Produto de teste automatizado');

  const novoPreco = await pedir(`/api/admin/produtos/${id}/preco`, {
    method: 'PATCH',
    headers: auth,
    body: JSON.stringify({ preco_centavos: 1599, observacao: 'Preço do teste' }),
  });
  assert.equal(novoPreco.status, 200);
  assert.equal(novoPreco.corpo.dados.preco_centavos, 1599);

  const historico = await pedir(`/api/produtos/${id}/precos`);
  assert.equal(historico.status, 200);
  assert.equal(historico.corpo.dados.length, 2);
  assert.equal(historico.corpo.dados[0].preco_centavos, 1599);

  const atualizado = await pedir(`/api/admin/produtos/${id}`, {
    method: 'PUT',
    headers: auth,
    body: JSON.stringify({ nome: 'Produto de teste (editado)', categoria: 'Testes', ativo: true }),
  });
  assert.equal(atualizado.status, 200);
  assert.equal(atualizado.corpo.dados.nome, 'Produto de teste (editado)');
  assert.equal(atualizado.corpo.dados.preco_centavos, 1599); // preserva o preço

  const estatisticas = await pedir('/api/admin/produtos/estatisticas', { headers: auth });
  assert.equal(estatisticas.status, 200);
  assert.equal(estatisticas.corpo.dados.total, 6);
  assert.equal(estatisticas.corpo.dados.comPreco, 6);

  const removido = await pedir(`/api/admin/produtos/${id}?definitivo=1`, { method: 'DELETE', headers: auth });
  assert.equal(removido.status, 200);
  assert.equal(removido.corpo.dados.removido, true);
  assert.equal((await pedir(`/api/produtos/${id}`)).status, 404);
  assert.equal((await pedir(`/api/admin/produtos/${id}?definitivo=1`, { method: 'DELETE', headers: auth })).status, 404);
});

test('exclusão lógica desativa sem apagar e preserva histórico', async () => {
  const criado = await pedir('/api/admin/produtos', {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({ nome: 'Produto desativado', ncm: '8888.88.88', ativo: true }),
  });
  const id = criado.corpo.dados.id;

  const removido = await pedir(`/api/admin/produtos/${id}`, { method: 'DELETE', headers: auth });
  assert.equal(removido.status, 200);
  assert.equal(removido.corpo.dados.definitivo, false);
  assert.equal((await pedir(`/api/produtos/${id}`)).status, 404);

  const admin = await pedir('/api/admin/produtos?incluirInativos=1', { headers: auth });
  assert.ok(admin.corpo.dados.itens.some((p) => p.id === id && p.ativo === false));
});

test('produto com simulação não pode ser apagado definitivamente', async () => {
  const simulacao = await pedir('/api/calculos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ produtoId: 1, valor: 1000, regime: 'Lucro Real', operacao: 'Venda' }),
  });
  assert.equal(simulacao.status, 201);

  const tentativa = await pedir('/api/admin/produtos/1?definitivo=1', { method: 'DELETE', headers: auth });
  assert.equal(tentativa.status, 409);
  assert.match(tentativa.corpo.erro, /simula/i);
});

test('preço inválido é rejeitado', async () => {
  const r = await pedir('/api/admin/produtos/1/preco', {
    method: 'PATCH',
    headers: auth,
    body: JSON.stringify({ preco: 'abc' }),
  });
  assert.equal(r.status, 400);
});
