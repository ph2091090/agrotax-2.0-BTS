const banco = require('../config/conexaoBanco');

const CAMPOS = `id, nome, ncm, categoria, descricao, unidade_medida, preco_centavos, imagem_url,
                ativo, criado_em, atualizado_em`;

const ORDENACOES = {
  nome: 'nome COLLATE NOCASE',
  ncm: 'ncm',
  categoria: 'categoria COLLATE NOCASE',
  preco: 'preco_centavos IS NULL, preco_centavos',
  criado: 'criado_em',
  atualizado: 'atualizado_em',
};

function formatar(linha) {
  if (!linha) return null;
  const temPreco = linha.preco_centavos !== null && linha.preco_centavos !== undefined;
  return {
    ...linha,
    // A coluna canônica é "unidade_medida"; mantemos "unidade" como apelido para
    // não quebrar a API antiga nem os clientes já publicados.
    unidade: linha.unidade_medida,
    ativo: Boolean(linha.ativo),
    status: linha.ativo ? 'ativo' : 'inativo',
    preco_centavos: temPreco ? Number(linha.preco_centavos) : null,
    tem_preco: temPreco,
  };
}

function unidadeDe(dados) {
  return dados.unidade_medida !== undefined ? dados.unidade_medida : dados.unidade;
}

// Monta WHERE com apenas cláusulas conhecidas (nunca interpola valores do usuário).
function montarFiltro({ busca, categoria, unidade, comPreco, incluirInativos }) {
  const condicoes = [];
  const params = [];
  if (!incluirInativos) condicoes.push('ativo = 1');
  if (busca) {
    condicoes.push('(nome LIKE ? OR ncm LIKE ? OR categoria LIKE ? OR descricao LIKE ?)');
    const termo = `%${busca}%`;
    params.push(termo, termo, termo, termo);
  }
  if (categoria) {
    condicoes.push('categoria = ? COLLATE NOCASE');
    params.push(categoria);
  }
  if (unidade) {
    condicoes.push('unidade_medida = ? COLLATE NOCASE');
    params.push(unidade);
  }
  if (comPreco) condicoes.push('preco_centavos IS NOT NULL');
  return { where: condicoes.length ? `WHERE ${condicoes.join(' AND ')}` : '', params };
}

function listar(filtros = {}) {
  const { where, params } = montarFiltro(filtros);
  const ordenar = ORDENACOES[filtros.ordenar] || ORDENACOES.nome;
  const direcao = String(filtros.direcao).toLowerCase() === 'desc' ? 'DESC' : 'ASC';
  const limite = Math.min(Math.max(Number(filtros.limite) || 200, 1), 500);
  const pagina = Math.max(Number(filtros.pagina) || 1, 1);
  const offset = (pagina - 1) * limite;

  const total = banco.prepare(`SELECT COUNT(*) AS n FROM produtos ${where}`).get(...params).n;
  const itens = banco
    .prepare(`SELECT ${CAMPOS} FROM produtos ${where} ORDER BY ${ordenar} ${direcao} LIMIT ? OFFSET ?`)
    .all(...params, limite, offset)
    .map(formatar);

  return { itens, total, pagina, limite, paginas: Math.max(Math.ceil(total / limite), 1) };
}

function listarAtivos() {
  return listar({ limite: 500 }).itens;
}

function listarTodos() {
  return banco.prepare(`SELECT ${CAMPOS} FROM produtos ORDER BY nome`).all().map(formatar);
}

function buscarPorId(id, { incluirInativos = false } = {}) {
  const condicao = incluirInativos ? 'id = ?' : 'id = ? AND ativo = 1';
  return formatar(banco.prepare(`SELECT ${CAMPOS} FROM produtos WHERE ${condicao}`).get(id));
}

function existeNcm(ncm, ignorarId = 0) {
  return Boolean(banco.prepare('SELECT 1 FROM produtos WHERE ncm = ? COLLATE NOCASE AND id <> ?').get(ncm, ignorarId));
}

function criar(dados) {
  const info = banco
    .prepare(
      `INSERT INTO produtos (nome, ncm, categoria, descricao, unidade_medida, preco_centavos, imagem_url, ativo)
       VALUES (@nome, @ncm, @categoria, @descricao, @unidade_medida, @preco_centavos, @imagem_url, @ativo)`
    )
    .run({
      nome: dados.nome,
      ncm: dados.ncm,
      categoria: dados.categoria,
      descricao: dados.descricao,
      unidade_medida: unidadeDe(dados),
      preco_centavos: dados.preco_centavos,
      imagem_url: dados.imagem_url,
      ativo: dados.ativo ? 1 : 0,
    });

  const id = Number(info.lastInsertRowid);
  if (dados.preco_centavos !== null && dados.preco_centavos !== undefined) {
    registrarPreco(id, dados.preco_centavos, 'Preço inicial');
  }
  return buscarPorId(id, { incluirInativos: true });
}

function atualizar(id, dados) {
  const atual = banco.prepare('SELECT preco_centavos FROM produtos WHERE id = ?').get(id);
  if (!atual) return null;
  const resultado = banco
    .prepare(
      `UPDATE produtos
          SET nome = @nome,
              ncm = @ncm,
              categoria = @categoria,
              descricao = @descricao,
              unidade_medida = @unidade_medida,
              preco_centavos = @preco_centavos,
              imagem_url = @imagem_url,
              ativo = @ativo,
              atualizado_em = datetime('now')
        WHERE id = @id`
    )
    .run({
      id,
      nome: dados.nome,
      ncm: dados.ncm,
      categoria: dados.categoria,
      descricao: dados.descricao,
      unidade_medida: unidadeDe(dados),
      preco_centavos: dados.preco_centavos,
      imagem_url: dados.imagem_url,
      ativo: dados.ativo ? 1 : 0,
    });
  if (!resultado.changes) return null;

  if (dados.preco_centavos !== null && dados.preco_centavos !== atual.preco_centavos) {
    registrarPreco(id, dados.preco_centavos, 'Atualização do cadastro');
  }
  return buscarPorId(id, { incluirInativos: true });
}

function registrarPreco(produtoId, precoCentavos, observacao = null) {
  const info = banco
    .prepare('INSERT INTO produto_precos (produto_id, preco_centavos, observacao) VALUES (?, ?, ?)')
    .run(produtoId, precoCentavos, observacao);
  return banco.prepare('SELECT * FROM produto_precos WHERE id = ?').get(Number(info.lastInsertRowid));
}

function atualizarPreco(id, precoCentavos, observacao = null) {
  const resultado = banco
    .prepare("UPDATE produtos SET preco_centavos = ?, atualizado_em = datetime('now') WHERE id = ?")
    .run(precoCentavos, id);
  if (!resultado.changes) return null;
  registrarPreco(id, precoCentavos, observacao);
  return buscarPorId(id, { incluirInativos: true });
}

function precoEstaGravado(produtoId, precoCentavos) {
  const ultimo = banco
    .prepare('SELECT preco_centavos FROM produto_precos WHERE produto_id = ? ORDER BY id DESC LIMIT 1')
    .get(produtoId);
  return Boolean(ultimo && ultimo.preco_centavos === precoCentavos);
}

function remover(id, { definitivo = false } = {}) {
  const produto = buscarPorId(id, { incluirInativos: true });
  if (!produto) return { removido: false, motivo: 'nao_encontrado' };

  if (!definitivo) {
    banco.prepare("UPDATE produtos SET ativo = 0, atualizado_em = datetime('now') WHERE id = ?").run(id);
    return { removido: true, definitivo: false, produto: buscarPorId(id, { incluirInativos: true }) };
  }

  const simulacoes = banco.prepare('SELECT COUNT(*) AS n FROM simulacoes WHERE produto_id = ?').get(id).n;
  if (simulacoes > 0) {
    return {
      removido: false,
      motivo: 'produto_com_simulacoes',
      simulacoes,
      mensagem:
        'Este produto possui simulações no histórico. Desative-o (exclusão lógica) para preservar os registros.',
    };
  }
  banco.prepare('DELETE FROM produtos WHERE id = ?').run(id);
  return { removido: true, definitivo: true };
}

function listarPrecos(produtoId) {
  return banco
    .prepare('SELECT id, produto_id, preco_centavos, vigente_desde, observacao, criado_em FROM produto_precos WHERE produto_id = ? ORDER BY id DESC')
    .all(produtoId);
}

function categorias() {
  return banco
    .prepare("SELECT categoria, COUNT(*) AS total FROM produtos WHERE ativo = 1 AND categoria <> '' GROUP BY categoria ORDER BY categoria COLLATE NOCASE")
    .all();
}

function estatisticas() {
  const base = banco
    .prepare(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN ativo = 1 THEN 1 ELSE 0 END) AS ativos,
              SUM(CASE WHEN ativo = 0 THEN 1 ELSE 0 END) AS inativos,
              SUM(CASE WHEN preco_centavos IS NOT NULL THEN 1 ELSE 0 END) AS com_preco,
              SUM(CASE WHEN preco_centavos IS NULL THEN 1 ELSE 0 END) AS sem_preco
         FROM produtos`
    )
    .get();
  return {
    total: base.total || 0,
    ativos: base.ativos || 0,
    inativos: base.inativos || 0,
    comPreco: base.com_preco || 0,
    semPreco: base.sem_preco || 0,
    categorias: categorias(),
  };
}

module.exports = {
  listar,
  listarAtivos,
  listarTodos,
  buscarPorId,
  existeNcm,
  criar,
  atualizar,
  atualizarPreco,
  precoEstaGravado,
  remover,
  listarPrecos,
  categorias,
  estatisticas,
};
