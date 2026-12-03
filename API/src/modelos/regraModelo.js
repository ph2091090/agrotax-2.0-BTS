const banco = require('../config/conexaoBanco');

function formatarPublica(linha) {
  return {
    id: linha.id,
    tributo: linha.tributo,
    produtoId: linha.produto_id,
    produtoNome: linha.produto_nome || null,
    regime: linha.regime,
    operacao: linha.operacao,
    estadoOrigem: linha.estado_origem,
    estadoDestino: linha.estado_destino,
    aliquota: linha.aliquota,
    vigenteDesde: linha.vigente_desde,
    vigenteAte: linha.vigente_ate,
    fonte: linha.fonte,
    status: linha.status,
    observacao: linha.observacao,
  };
}

const SELECT_PUBLICO = `
  SELECT r.id, r.tributo, r.produto_id,
         CASE WHEN r.produto_id = 0 THEN NULL ELSE p.nome END AS produto_nome,
         r.regime, r.operacao, r.estado_origem, r.estado_destino, r.aliquota,
         r.vigente_desde, r.vigente_ate, r.fonte, r.status, r.observacao
    FROM regras_tributarias r
    LEFT JOIN produtos p ON p.id = r.produto_id`;

module.exports = {
  todas() {
    return banco.prepare('SELECT * FROM regras_tributarias').all();
  },

  // Regras que o motor de cálculo pode usar em uma data (status ativo e dentro da vigência).
  vigentes(data) {
    return banco
      .prepare(
        `SELECT * FROM regras_tributarias
          WHERE status = 'ativa' AND vigente_desde <= ? AND (vigente_ate IS NULL OR vigente_ate >= ?)`
      )
      .all(data, data);
  },

  // Lista para consulta pública/interface, opcionalmente filtrada.
  listarVigentes({ data, produtoId, regime, operacao, origem, destino } = {}) {
    const condicoes = ["r.status = 'ativa'", 'r.vigente_desde <= ?', '(r.vigente_ate IS NULL OR r.vigente_ate >= ?)'];
    const parametros = [data, data];

    if (Number.isInteger(produtoId) && produtoId > 0) {
      condicoes.push('(r.produto_id = 0 OR r.produto_id = ?)');
      parametros.push(produtoId);
    }
    if (regime) {
      condicoes.push("(r.regime = '*' OR r.regime = ?)");
      parametros.push(regime);
    }
    if (operacao) {
      condicoes.push("(r.operacao = '*' OR r.operacao = ?)");
      parametros.push(operacao);
    }
    if (origem) {
      condicoes.push("(r.estado_origem = '*' OR r.estado_origem = ?)");
      parametros.push(String(origem).toUpperCase());
    }
    if (destino) {
      condicoes.push("(r.estado_destino = '*' OR r.estado_destino = ?)");
      parametros.push(String(destino).toUpperCase());
    }

    return banco
      .prepare(`${SELECT_PUBLICO} WHERE ${condicoes.join(' AND ')} ORDER BY r.tributo, r.produto_id, r.regime, r.operacao`)
      .all(...parametros)
      .map(formatarPublica);
  },
};
