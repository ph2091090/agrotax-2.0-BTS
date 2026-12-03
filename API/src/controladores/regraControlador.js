const { listar } = require('../servicos/regraServico');

function listarRegras(req, res) {
  const q = req.query || {};
  const produtoId = Number.parseInt(q.produtoId, 10);
  const filtros = {
    produtoId: Number.isInteger(produtoId) && produtoId > 0 ? produtoId : undefined,
    regime: typeof q.regime === 'string' && q.regime.trim() ? q.regime.trim() : undefined,
    operacao: typeof q.operacao === 'string' && q.operacao.trim() ? q.operacao.trim() : undefined,
    origem: typeof q.origem === 'string' && q.origem.trim() ? q.origem.trim() : undefined,
    destino: typeof q.destino === 'string' && q.destino.trim() ? q.destino.trim() : undefined,
  };
  res.json({ sucesso: true, dados: listar(filtros) });
}

module.exports = { listarRegras };
