// Cadastro de produtos e preços. O token fica só na aba (sessionStorage) e vai no cabeçalho Authorization.
import { API } from './utilitarios.js';

const CHAVE = 'agrotax-token-admin';
const $ = (id) => document.getElementById(id);

// No aplicativo desktop, o token é cifrado pelo processo principal do Electron
// (safeStorage). No navegador, continua no sessionStorage da aba. A ponte é
// necessária porque o preload roda isolado e não consegue alterar o storage da página.
const ponteSessao =
  typeof window !== 'undefined' && window.agrotaxDesktop && window.agrotaxDesktop.sessaoAdmin
    ? window.agrotaxDesktop.sessaoAdmin
    : null;

function lerToken() {
  if (ponteSessao) return ponteSessao.ler() || '';
  return sessionStorage.getItem(CHAVE) || '';
}

function gravarToken(valor) {
  if (ponteSessao) return ponteSessao.gravar(valor);
  sessionStorage.setItem(CHAVE, valor);
  return Promise.resolve(true);
}

function removerToken() {
  if (ponteSessao) return ponteSessao.remover();
  sessionStorage.removeItem(CHAVE);
  return Promise.resolve(true);
}

let token = lerToken();
let produtos = [];
let editandoId = null;

const dinheiro = (centavos) =>
  centavos === null || centavos === undefined
    ? 'Não informado'
    : (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function erro(msg) {
  $('erro-admin').textContent = msg || '';
}

function erroForm(msg) {
  $('erro-produto').textContent = msg || '';
}

async function pedir(caminho, { metodo = 'GET', corpo } = {}) {
  const resp = await fetch(API + caminho, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(corpo ? { 'Content-Type': 'application/json' } : {}),
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const json = await resp.json().catch(() => ({ sucesso: false, erro: 'Resposta inválida do servidor.' }));
  if (resp.status === 401) throw new Error('Token incorreto.');
  if (resp.status === 404) throw new Error('Área desativada: defina TOKEN_ADMIN no arquivo .env e reinicie o servidor.');
  if (!resp.ok || !json.sucesso) throw new Error(json.erro || 'Não foi possível concluir a operação.');
  return json.dados;
}

/* ------------------------------- Tabela ------------------------------- */

function celula(tr, texto) {
  const td = document.createElement('td');
  td.textContent = texto === null || texto === undefined ? '' : String(texto);
  tr.appendChild(td);
  return td;
}

function botaoAcao(tr, rotulo, aoClicar, classe = 'botao-pequeno botao-claro') {
  const td = document.createElement('td');
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `botao ${classe}`;
  b.textContent = rotulo;
  b.addEventListener('click', aoClicar);
  td.appendChild(b);
  tr.appendChild(td);
}

function tabelaProdutos() {
  const el = $('tabela-produtos');
  el.replaceChildren();
  const cab = el.createTHead().insertRow();
  ['Nome', 'NCM', 'Categoria', 'Unidade', 'Preço', 'Ativo', 'Ações'].forEach((titulo) => {
    const th = document.createElement('th');
    th.textContent = titulo;
    cab.appendChild(th);
  });
  const corpo = el.createTBody();
  if (!produtos.length) {
    corpo.insertRow().insertCell().colSpan = 7;
    corpo.rows[0].cells[0].textContent = 'Nenhum produto encontrado.';
    return;
  }
  produtos.forEach((p) => {
    const tr = corpo.insertRow();
    celula(tr, p.nome);
    celula(tr, p.ncm);
    celula(tr, p.categoria);
    celula(tr, p.unidade);
    celula(tr, dinheiro(p.preco_centavos));
    celula(tr, p.ativo ? 'Sim' : 'Não');
    botaoAcao(tr, 'Editar', () => preencherFormulario(p));
    botaoAcao(tr, 'Histórico', () => abrirHistorico(p));
    botaoAcao(tr, 'Excluir', () => excluir(p), 'botao-pequeno botao-perigo');
  });
}

function tabelaHistorico(linhas) {
  const el = $('tabela-historico');
  el.replaceChildren();
  const cab = el.createTHead().insertRow();
  ['Data (UTC)', 'Preço', 'Observação'].forEach((titulo) => {
    const th = document.createElement('th');
    th.textContent = titulo;
    cab.appendChild(th);
  });
  const corpo = el.createTBody();
  if (!linhas.length) {
    corpo.insertRow().insertCell().colSpan = 3;
    corpo.rows[0].cells[0].textContent = 'Nenhum preço registrado.';
    return;
  }
  linhas.forEach((l) => {
    const tr = corpo.insertRow();
    celula(tr, l.criado_em);
    celula(tr, dinheiro(l.preco_centavos));
    celula(tr, l.observacao || '');
  });
}

/* ------------------------------- Dados -------------------------------- */

async function carregar() {
  const est = await pedir('/admin/produtos/estatisticas');
  $('cartoes').replaceChildren();
  [
    ['Produtos', est.total],
    ['Ativos', est.ativos],
    ['Com preço', est.comPreco],
    ['Sem preço', est.semPreco],
  ].forEach(([rotulo, valor]) => {
    const art = document.createElement('article');
    art.className = 'cartao';
    const h = document.createElement('h3');
    h.textContent = String(valor);
    const p = document.createElement('p');
    p.textContent = rotulo;
    art.append(h, p);
    $('cartoes').appendChild(art);
  });

  const params = new URLSearchParams();
  const busca = $('busca').value.trim();
  const categoria = $('filtro-categoria').value;
  if (busca) params.set('busca', busca);
  if (categoria) params.set('categoria', categoria);
  if ($('incluir-inativos').checked) params.set('incluirInativos', '1');
  params.set('limite', '500');

  const dados = await pedir(`/admin/produtos?${params.toString()}`);
  produtos = dados.itens;
  tabelaProdutos();
  $('resumo-lista').textContent = `${dados.total} produto(s) — página ${dados.pagina} de ${dados.paginas}.`;

  // Atualiza as categorias do filtro sem perder a seleção atual.
  const atual = $('filtro-categoria').value;
  const categorias = [...new Set(dados.itens.map((p) => p.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  $('filtro-categoria').replaceChildren(new Option('Todas', ''));
  categorias.forEach((c) => $('filtro-categoria').appendChild(new Option(c, c)));
  if (categorias.includes(atual)) $('filtro-categoria').value = atual;

  $('painel-admin').hidden = false;
}

async function abrirHistorico(produto) {
  const linhas = await pedir(`/admin/produtos/${produto.id}/precos`);
  $('historico').hidden = false;
  $('historico-produto').textContent = `${produto.nome} (NCM ${produto.ncm || '—'})`;
  tabelaHistorico(linhas);
  $('historico').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ------------------------------ Formulário ---------------------------- */

function preencherFormulario(p) {
  editandoId = p.id;
  $('produto-id').value = p.id;
  $('nome').value = p.nome || '';
  $('ncm').value = p.ncm || '';
  $('categoria').value = p.categoria || '';
  $('unidade').value = p.unidade || '';
  $('preco').value = p.preco_centavos === null ? '' : (p.preco_centavos / 100).toFixed(2).replace('.', ',');
  $('imagem_url').value = p.imagem_url || '';
  $('descricao').value = p.descricao || '';
  $('ativo').checked = Boolean(p.ativo);
  $('form-titulo').textContent = `Editar: ${p.nome}`;
  $('botao-cancelar').hidden = false;
  erroForm('');
  $('form-produto').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function limparFormulario() {
  editandoId = null;
  $('form-produto').reset();
  $('produto-id').value = '';
  $('ativo').checked = true;
  $('form-titulo').textContent = 'Novo produto';
  $('botao-cancelar').hidden = true;
  erroForm('');
}

function corpoFormulario() {
  const dados = {
    nome: $('nome').value.trim(),
    ncm: $('ncm').value.trim(),
    categoria: $('categoria').value.trim(),
    unidade: $('unidade').value.trim() || 'un',
    imagem_url: $('imagem_url').value.trim(),
    descricao: $('descricao').value.trim(),
    ativo: $('ativo').checked,
  };
  const preco = $('preco').value.trim();
  if (preco !== '') dados.preco = preco;
  return dados;
}

/* -------------------------------- Ações ------------------------------- */

async function salvar(ev) {
  ev.preventDefault();
  erroForm('');
  const dados = corpoFormulario();
  try {
    if (editandoId) await pedir(`/admin/produtos/${editandoId}`, { metodo: 'PUT', corpo: dados });
    else await pedir('/admin/produtos', { metodo: 'POST', corpo: dados });
    limparFormulario();
    await carregar();
  } catch (e) {
    erroForm(e.message);
  }
}

async function excluir(p) {
  const desativar = window.confirm(
    `Excluir "${p.nome}"?\n\nOK = desativar (recomendado, preserva históricos).\nCancelar = escolher exclusão definitiva.`
  );
  try {
    if (desativar) {
      await pedir(`/admin/produtos/${p.id}`, { metodo: 'DELETE' });
    } else {
      const definitivo = window.confirm(
        `Excluir DEFINITIVAMENTE "${p.nome}"?\n\nSó é permitido se o produto não tiver simulações. Esta ação não pode ser desfeita.`
      );
      if (!definitivo) return;
      await pedir(`/admin/produtos/${p.id}?definitivo=1`, { metodo: 'DELETE' });
    }
    if (editandoId === p.id) limparFormulario();
    await carregar();
  } catch (e) {
    erro(e.message);
  }
}

/* ------------------------------- Eventos ------------------------------ */

$('form-token').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  token = $('token').value.trim();
  erro('');
  try {
    await carregar();
    await gravarToken(token);
    $('form-token').hidden = true;
  } catch (e) {
    erro(e.message);
  }
});

$('form-produto').addEventListener('submit', salvar);
$('botao-cancelar').addEventListener('click', limparFormulario);
$('botao-atualizar').addEventListener('click', () => carregar().catch(erro));
$('busca').addEventListener('input', () => carregar().catch(erro));
$('filtro-categoria').addEventListener('change', () => carregar().catch(erro));
$('incluir-inativos').addEventListener('change', () => carregar().catch(erro));

if (token) {
  carregar()
    .then(() => {
      $('form-token').hidden = true;
    })
    .catch(() => removerToken());
}
