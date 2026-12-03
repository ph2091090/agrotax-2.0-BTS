// Teste de integração real: Express + SQLite em memória, via HTTP local (sem mocks de controlador).
process.env.ARQUIVO_BANCO = ':memory:';
process.env.TOKEN_ADMIN = 'token-http-de-teste';
process.env.SAL_REGISTRO = 'sal-http-de-teste';

const test = require('node:test');
const assert = require('node:assert');
const { iniciarBanco } = require('../iniciarBanco');
iniciarBanco();

const app = require('../src/app');
let servidor;
let base;

test.before(async () => {
  servidor = app.listen(0);
  await new Promise((resolve) => servidor.once('listening', resolve));
  base = `http://127.0.0.1:${servidor.address().port}`;
});

test.after(async () => {
  await new Promise((resolve) => servidor.close(resolve));
});

test('GET /api/saude responde ok com cabeçalhos de segurança', async () => {
  const r = await fetch(`${base}/api/saude`);
  assert.strictEqual(r.status, 200);
  assert.strictEqual((await r.json()).dados.status, 'ok');
  assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
  assert.strictEqual(r.headers.get('x-content-type-options'), 'nosniff');
});

test('GET /api/produtos entrega os campos cadastrados no banco', async () => {
  const r = await fetch(`${base}/api/produtos`);
  const corpo = await r.json();
  assert.strictEqual(r.status, 200);
  assert.strictEqual(corpo.dados.length, 5);
  const soja = corpo.dados.find((p) => p.nome === 'Soja em grão');
  assert.strictEqual(soja.ncm, '1201.90.00');
  assert.strictEqual(soja.categoria, 'Grãos');
  assert.strictEqual(soja.unidade_medida, 'kg');
  assert.strictEqual(soja.status, 'ativo');
  assert.ok(soja.criado_em);
});

test('GET /api/regras entrega regras vigentes com fonte e UF', async () => {
  const r = await fetch(`${base}/api/regras`);
  const corpo = await r.json();
  assert.strictEqual(r.status, 200);
  assert.ok(corpo.dados.length >= 12);
  const icms = corpo.dados.find((x) => x.tributo === 'ICMS');
  assert.strictEqual(icms.aliquota, 12);
  assert.strictEqual(icms.estadoOrigem, '*');
  assert.strictEqual(icms.estadoDestino, '*');
  assert.match(icms.fonte, /Demonstração/);
  assert.strictEqual(icms.status, 'ativa');
});

test('POST /api/calculos calcula com regras do banco e GET /api/calculos/:id recupera', async () => {
  const criar = await fetch(`${base}/api/calculos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ produtoId: 1, valor: 100000, regime: 'Produtor Rural PF', operacao: 'Venda' }),
  });
  const criado = await criar.json();
  assert.strictEqual(criar.status, 201);
  assert.strictEqual(criado.dados.totalCentavos, 1350000);

  const busca = await fetch(`${base}/api/calculos/${criado.dados.id}`);
  const salvo = await busca.json();
  assert.strictEqual(busca.status, 200);
  assert.strictEqual(salvo.dados.total_centavos, 1350000);
  assert.strictEqual(salvo.dados.regime, 'Produtor Rural PF');
});

test('POST /api/leads valida e persiste; GET exige token', async () => {
  const envio = await fetch(`${base}/api/leads`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome: 'Teste HTTP', email: 'teste@exemplo.com', mensagem: 'Mensagem de teste.' }),
  });
  assert.strictEqual(envio.status, 201);

  const semToken = await fetch(`${base}/api/leads`);
  assert.strictEqual(semToken.status, 401);

  const comToken = await fetch(`${base}/api/leads`, { headers: { Authorization: 'Bearer token-http-de-teste' } });
  const lista = await comToken.json();
  assert.strictEqual(comToken.status, 200);
  assert.ok(lista.dados.some((l) => l.email === 'teste@exemplo.com'));
});

test('sem produtos/regras a API responde lista vazia (a interface mostra a mensagem de configuração)', async () => {
  const banco = require('../src/config/conexaoBanco');
  banco.exec('DELETE FROM simulacoes; DELETE FROM regras_tributarias; DELETE FROM produtos;');
  const produtos = await (await fetch(`${base}/api/produtos`)).json();
  const regras = await (await fetch(`${base}/api/regras`)).json();
  assert.deepStrictEqual(produtos.dados, []);
  assert.deepStrictEqual(regras.dados, []);
});
