// Validações do servidor. O navegador também valida, mas NUNCA confiamos nele.
const { REGIMES, OPERACOES } = require('../config/constantes');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const texto = (v) => (typeof v === 'string' ? v.trim() : '');

function validarSimulacao(corpo) {
  const { produtoId, valor, regime, operacao } = corpo || {};
  const erros = [];

  if (!Number.isInteger(produtoId) || produtoId <= 0) erros.push('Selecione um produto válido.');
  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < 0.01 || valor > 1e12)
    erros.push('Informe um valor da operação entre R$ 0,01 e R$ 1 trilhão.');
  if (!REGIMES.includes(regime)) erros.push('Regime tributário inválido.');
  if (!OPERACOES.includes(operacao)) erros.push('Tipo de operação inválido.');

  return { erros, dados: { produtoId, valor, regime, operacao } };
}

function validarLead(corpo) {
  const c = corpo || {};
  const dados = { nome: texto(c.nome), email: texto(c.email).toLowerCase(), mensagem: texto(c.mensagem) };
  const erros = [];

  if (dados.nome.length < 2 || dados.nome.length > 100) erros.push('Informe seu nome (2 a 100 caracteres).');
  if (dados.email.length > 254 || !EMAIL.test(dados.email)) erros.push('Informe um e-mail válido.');
  if (dados.mensagem.length < 5 || dados.mensagem.length > 1000) erros.push('A mensagem deve ter de 5 a 1000 caracteres.');

  // Campo "site" fica escondido na tela: pessoa de verdade não preenche, robô sim (honeypot).
  const robo = texto(c.site) !== '';
  return { erros, dados, robo };
}

const URL_HTTP = /^https?:\/\/[^\s]+$/i;

function normalizarPreco(corpo) {
  if (corpo.preco_centavos === null || corpo.preco_centavos === '') return { valor: null, erro: null };
  if (corpo.preco_centavos !== undefined) {
    const n = Number(corpo.preco_centavos);
    if (!Number.isInteger(n) || n < 0 || n > 1e12) return { valor: null, erro: 'O preço em centavos deve ser um inteiro entre 0 e 1 trilhão.' };
    return { valor: n, erro: null };
  }
  if (corpo.preco === null || corpo.preco === '') return { valor: null, erro: null };
  if (corpo.preco !== undefined) {
    const limpo = typeof corpo.preco === 'string' ? corpo.preco.replace(/\s/g, '').replace(/\./g, '').replace(',', '.') : corpo.preco;
    const n = Number(limpo);
    if (!Number.isFinite(n) || n < 0 || n > 1e10) return { valor: null, erro: 'Informe um preço válido em reais.' };
    return { valor: Math.round(n * 100), erro: null };
  }
  return { valor: undefined, erro: null };
}

function validarProduto(corpo, { atual = null } = {}) {
  const c = corpo || {};
  const base = atual || {};
  const dados = {
    nome: texto(c.nome !== undefined ? c.nome : base.nome),
    ncm: texto(c.ncm !== undefined ? c.ncm : base.ncm),
    categoria: texto(c.categoria !== undefined ? c.categoria : base.categoria),
    descricao: texto(c.descricao !== undefined ? c.descricao : base.descricao),
    unidade_medida:
      texto(
        c.unidade_medida !== undefined
          ? c.unidade_medida
          : c.unidade !== undefined
            ? c.unidade
            : base.unidade_medida !== undefined
              ? base.unidade_medida
              : base.unidade
      ) || 'kg',
    imagem_url: texto(c.imagem_url !== undefined ? c.imagem_url : base.imagem_url),
    ativo: c.ativo !== undefined ? c.ativo : base.ativo !== undefined ? base.ativo : true,
  };
  const erros = [];

  if (dados.nome.length < 2 || dados.nome.length > 120) erros.push('O nome do produto deve ter de 2 a 120 caracteres.');
  if (dados.ncm.length > 20) erros.push('O NCM deve ter no máximo 20 caracteres.');
  if (dados.categoria.length > 60) erros.push('A categoria deve ter no máximo 60 caracteres.');
  if (dados.descricao.length > 2000) erros.push('A descrição deve ter no máximo 2000 caracteres.');
  if (dados.unidade_medida.length > 20) erros.push('A unidade de medida deve ter no máximo 20 caracteres.');
  if (dados.imagem_url && (dados.imagem_url.length > 500 || !URL_HTTP.test(dados.imagem_url)))
    erros.push('A imagem deve ser uma URL http(s) válida com até 500 caracteres.');

  const ativo = dados.ativo === true || dados.ativo === 1 || dados.ativo === '1' || dados.ativo === 'true';
  dados.ativo = Boolean(ativo);

  const preco = normalizarPreco(c);
  if (preco.erro) erros.push(preco.erro);
  if (preco.valor !== undefined) dados.preco_centavos = preco.valor;
  else if (atual) dados.preco_centavos = atual.preco_centavos ?? null;
  else dados.preco_centavos = null;

  return { erros, dados };
}

function validarPreco(corpo) {
  const { valor, erro } = normalizarPreco(corpo || {});
  const erros = [];
  if (erro) erros.push(erro);
  if (valor === undefined || valor === null) erros.push('Informe o novo preço do produto.');
  const observacao = texto((corpo || {}).observacao);
  if (observacao.length > 500) erros.push('A observação deve ter no máximo 500 caracteres.');
  return { erros, dados: { preco_centavos: valor, observacao: observacao || null } };
}

function validarFiltrosProduto(query = {}) {
  const inteiro = (v, padrao, min, max) => {
    const n = Number(v);
    return Number.isInteger(n) && n >= min && n <= max ? n : padrao;
  };
  return {
    busca: texto(query.busca).slice(0, 100),
    categoria: texto(query.categoria).slice(0, 60),
    unidade: texto(query.unidade || query.unidade_medida).slice(0, 20),
    comPreco: ['1', 'true', 'sim'].includes(String(query.comPreco || query.com_preco || '').toLowerCase()),
    incluirInativos: ['1', 'true', 'sim'].includes(String(query.incluirInativos || '').toLowerCase()),
    ordenar: texto(query.ordenar) || 'nome',
    direcao: texto(query.direcao).toLowerCase() === 'desc' ? 'desc' : 'asc',
    pagina: inteiro(query.pagina, 1, 1, 1e6),
    limite: inteiro(query.limite, 200, 1, 500),
  };
}

module.exports = { validarSimulacao, validarLead, validarProduto, validarPreco, validarFiltrosProduto, normalizarPreco };
