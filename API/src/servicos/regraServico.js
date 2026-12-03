const regraModelo = require('../modelos/regraModelo');
const { hoje } = require('./calculadoraServico');

// Regras vigentes para consulta na interface. Sem filtros, devolve todas as regras ativas de hoje.
function listar(filtros = {}) {
  return regraModelo.listarVigentes({ ...filtros, data: hoje() });
}

module.exports = { listar };
