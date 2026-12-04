// Catálogo público. Consome a API central (/api/produtos/busca).
// Se o servidor estiver indisponível, avisa e mostra o catálogo local de exemplo
// (com preços de referência).
import { api, esc, dinheiro, aviso } from './utilitarios.js';
import { iniciarTema } from './tema.js';
import { CATALOGO_PADRAO } from './calculo-local.mjs';

const $ = (id) => document.getElementById(id);

const estado = { carregando: true, erro: false, offline: false, itens: [], total: 0 };

function cartao(p) {
  const temPreco = p.preco_centavos !== null && p.preco_centavos !== undefined;
  const preco = temPreco ? dinheiro(p.preco_centavos) : 'Não informado';
  const unidade = p.unidade ? ` / ${p.unidade}` : '';
  const imagem = p.imagem_url
    ? `<img class="produto-imagem" src="${esc(p.imagem_url)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
    : '';
  return `<article class="cartao produto-cartao">
    ${imagem}
    <h3>${esc(p.nome)}</h3>
    <p class="produto-meta">${esc(p.categoria || 'Sem categoria')}${p.ncm ? ` · NCM ${esc(p.ncm)}` : ''}</p>
    ${p.descricao ? `<p>${esc(p.descricao)}</p>` : ''}
    <p class="produto-preco"><strong>${esc(preco)}</strong>${esc(unidade)}</p>
    ${temPreco ? '' : '<small class="apagado">Preço ainda não cadastrado pelo administrador.</small>'}
  </article>`;
}

function montar() {
  const lista = $('lista-produtos');
  if (estado.carregando) {
    lista.innerHTML = '<p class="apagado">Carregando produtos…</p>';
    $('resumo').textContent = '';
    return;
  }
  if (estado.erro) {
    lista.innerHTML = '<p class="apagado">Não foi possível carregar os produtos agora.</p>';
    $('resumo').textContent = '';
    return;
  }
  if (!estado.itens.length) {
    lista.innerHTML = '<p class="apagado">Nenhum produto encontrado com esses filtros.</p>';
    $('resumo').textContent = '';
    return;
  }
  lista.innerHTML = estado.itens.map(cartao).join('');
  $('resumo').textContent = `${estado.total} produto(s) encontrado(s).`;
}

function consulta() {
  const params = new URLSearchParams();
  const busca = $('busca').value.trim();
  if (busca) params.set('busca', busca);
  if ($('categoria').value) params.set('categoria', $('categoria').value);
  params.set('ordenar', $('ordenar').value);
  params.set('direcao', $('direcao').value);
  if ($('com-preco').checked) params.set('comPreco', '1');
  params.set('limite', '500');
  return `/produtos/busca?${params.toString()}`;
}

async function carregar() {
  estado.carregando = true;
  estado.erro = false;
  montar();
  try {
    const dados = await api(consulta());
    estado.itens = dados.itens;
    estado.total = dados.total;
    estado.offline = false;
    if (!dados.categorias) await carregarCategorias();
  } catch (e) {
    estado.offline = true;
    estado.erro = false;
    estado.itens = filtrarLocal(CATALOGO_PADRAO.produtos);
    estado.total = estado.itens.length;
    aviso('Servidor indisponível: usando o catálogo local com preços de referência (exemplo).');
  } finally {
    estado.carregando = false;
    montar();
  }
}

function filtrarLocal(produtos) {
  const busca = $('busca').value.trim().toLowerCase();
  const categoria = $('categoria').value;
  let itens = produtos.filter((p) => p.ativo !== false);
  if (busca) {
    itens = itens.filter((p) =>
      [p.nome, p.ncm, p.categoria, p.descricao].some((v) => String(v || '').toLowerCase().includes(busca))
    );
  }
  if (categoria) itens = itens.filter((p) => p.categoria === categoria);
  if ($('com-preco').checked) itens = itens.filter((p) => p.preco_centavos !== null && p.preco_centavos !== undefined);
  const ordenar = $('ordenar').value;
  const sinal = $('direcao').value === 'desc' ? -1 : 1;
  itens.sort((a, b) => {
    if (ordenar === 'preco') {
      const pa = a.preco_centavos === null ? Infinity : a.preco_centavos;
      const pb = b.preco_centavos === null ? Infinity : b.preco_centavos;
      return (pa - pb) * sinal;
    }
    if (ordenar === 'categoria') return String(a.categoria || '').localeCompare(String(b.categoria || ''), 'pt-BR') * sinal;
    return String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR') * sinal;
  });
  return itens;
}

async function carregarCategorias() {
  try {
    const categorias = await api('/produtos/categorias');
    popularCategorias(categorias.map((c) => c.categoria));
  } catch {
    popularCategorias([...new Set(CATALOGO_PADRAO.produtos.map((p) => p.categoria))]);
  }
}

function popularCategorias(categorias) {
  const select = $('categoria');
  const atual = select.value;
  select.replaceChildren(new Option('Todas', ''));
  categorias.filter(Boolean).forEach((c) => select.appendChild(new Option(c, c)));
  if ([...select.options].some((o) => o.value === atual)) select.value = atual;
}

let temporizador;
function agendar() {
  clearTimeout(temporizador);
  temporizador = setTimeout(() => carregar(), 250);
}

iniciarTema();
$('ano').textContent = new Date().getFullYear();
$('busca').addEventListener('input', agendar);
$('categoria').addEventListener('change', carregar);
$('ordenar').addEventListener('change', carregar);
$('direcao').addEventListener('change', carregar);
$('com-preco').addEventListener('change', carregar);

carregar();
