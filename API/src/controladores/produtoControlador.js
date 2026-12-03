const produtoModelo = require('../modelos/produtoModelo');
const { validarProduto, validarPreco, validarFiltrosProduto } = require('../utilitarios/validadores');
const { ErroAplicacao } = require('../middlewares/erros');

const idValido = (valor) => {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 ? id : null;
};

function definirCabecalhos(res, resultado) {
  res.set('X-Total-Count', String(resultado.total));
  res.set('X-Page', String(resultado.pagina));
  res.set('X-Page-Size', String(resultado.limite));
  res.set('X-Total-Pages', String(resultado.paginas));
}

// GET /api/produtos — lista pública (compatível com o formato antigo: retorna array).
function listar(req, res) {
  const filtros = validarFiltrosProduto(req.query);
  const resultado = produtoModelo.listar(filtros);
  definirCabecalhos(res, resultado);
  res.json({ sucesso: true, dados: resultado.itens });
}

// GET /api/produtos/busca — lista paginada com metadados (pesquisa, filtros e ordenação).
function buscarPaginado(req, res) {
  const filtros = validarFiltrosProduto(req.query);
  const resultado = produtoModelo.listar(filtros);
  definirCabecalhos(res, resultado);
  res.json({ sucesso: true, dados: resultado });
}

function categorias(req, res) {
  res.json({ sucesso: true, dados: produtoModelo.categorias() });
}

function buscar(req, res) {
  const id = idValido(req.params.id);
  if (!id) throw new ErroAplicacao('Produto não encontrado.', 404);
  const produto = produtoModelo.buscarPorId(id);
  if (!produto) throw new ErroAplicacao('Produto não encontrado.', 404);
  res.json({ sucesso: true, dados: produto });
}

function historicoPrecos(req, res) {
  const id = idValido(req.params.id);
  const produto = id ? produtoModelo.buscarPorId(id, { incluirInativos: true }) : null;
  if (!produto) throw new ErroAplicacao('Produto não encontrado.', 404);
  res.json({ sucesso: true, dados: produtoModelo.listarPrecos(id) });
}

/* ------------------------------ Admin ------------------------------ */

function listarAdmin(req, res) {
  const filtros = validarFiltrosProduto(req.query);
  filtros.incluirInativos = true;
  const resultado = produtoModelo.listar(filtros);
  definirCabecalhos(res, resultado);
  res.json({ sucesso: true, dados: resultado });
}

function estatisticas(req, res) {
  res.json({ sucesso: true, dados: produtoModelo.estatisticas() });
}

function tratarNcmDuplicado(erro) {
  if (erro && String(erro.code || '').startsWith('SQLITE_CONSTRAINT')) {
    throw new ErroAplicacao('Já existe um produto cadastrado com este NCM.', 409);
  }
  throw erro;
}

function criar(req, res) {
  const { erros, dados } = validarProduto(req.body);
  if (erros.length) throw new ErroAplicacao(erros.join(' '), 400);
  if (produtoModelo.existeNcm(dados.ncm)) throw new ErroAplicacao('Já existe um produto cadastrado com este NCM.', 409);
  try {
    res.status(201).json({ sucesso: true, dados: produtoModelo.criar(dados) });
  } catch (erro) {
    tratarNcmDuplicado(erro);
  }
}

function atualizar(req, res) {
  const id = idValido(req.params.id);
  const atual = id ? produtoModelo.buscarPorId(id, { incluirInativos: true }) : null;
  if (!atual) throw new ErroAplicacao('Produto não encontrado.', 404);

  const { erros, dados } = validarProduto(req.body, { atual });
  if (erros.length) throw new ErroAplicacao(erros.join(' '), 400);
  if (produtoModelo.existeNcm(dados.ncm, id)) throw new ErroAplicacao('Já existe outro produto com este NCM.', 409);
  try {
    res.json({ sucesso: true, dados: produtoModelo.atualizar(id, dados) });
  } catch (erro) {
    tratarNcmDuplicado(erro);
  }
}

function atualizarPreco(req, res) {
  const id = idValido(req.params.id);
  const produto = id ? produtoModelo.buscarPorId(id, { incluirInativos: true }) : null;
  if (!produto) throw new ErroAplicacao('Produto não encontrado.', 404);

  const { erros, dados } = validarPreco(req.body);
  if (erros.length) throw new ErroAplicacao(erros.join(' '), 400);
  res.json({
    sucesso: true,
    dados: produtoModelo.atualizarPreco(id, dados.preco_centavos, dados.observacao),
  });
}

function remover(req, res) {
  const id = idValido(req.params.id);
  if (!id) throw new ErroAplicacao('Produto não encontrado.', 404);
  const definitivo = ['1', 'true', 'sim'].includes(String(req.query.definitivo || '').toLowerCase());
  const resultado = produtoModelo.remover(id, { definitivo });

  if (resultado.motivo === 'nao_encontrado') throw new ErroAplicacao('Produto não encontrado.', 404);
  if (resultado.motivo === 'produto_com_simulacoes') throw new ErroAplicacao(resultado.mensagem, 409);
  res.json({ sucesso: true, dados: resultado });
}

module.exports = {
  listar,
  buscarPaginado,
  categorias,
  buscar,
  historicoPrecos,
  listarAdmin,
  estatisticas,
  criar,
  atualizar,
  atualizarPreco,
  remover,
};
