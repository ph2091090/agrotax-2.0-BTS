const banco = require('../config/conexaoBanco');

const COLUNAS = 'id, nome, ncm, descricao, categoria, unidade_medida, ativo, criado_em';

function formatar(linha) {
  if (!linha) return null;
  return { ...linha, status: linha.ativo ? 'ativo' : 'inativo' };
}

module.exports = {
  listarAtivos() {
    return banco
      .prepare(`SELECT ${COLUNAS} FROM produtos WHERE ativo = 1 ORDER BY nome`)
      .all()
      .map(formatar);
  },
  listarTodos() {
    return banco.prepare(`SELECT ${COLUNAS} FROM produtos ORDER BY nome`).all().map(formatar);
  },
  buscarPorId(id) {
    return formatar(
      banco.prepare(`SELECT ${COLUNAS} FROM produtos WHERE id = ? AND ativo = 1`).get(id)
    );
  },
};
