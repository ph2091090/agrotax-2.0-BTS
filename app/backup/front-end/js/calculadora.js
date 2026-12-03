import { api, esc, dinheiro, porcento, aviso } from './utilitarios.js';
import { t, textoServidor, aoTraduzir } from './i18n.js';
import { baixarCsv, imprimir, copiar } from './exportar.js';
import { CATALOGO_PADRAO, simularLocal } from './calculo-local.mjs';

// Valores enviados à API são sempre em português (a API os valida assim).
const REGIMES = ['Lucro Presumido', 'Lucro Real', 'Simples Nacional', 'Produtor Rural PF'];
const ROTULOS = { ICMS: 'ICMS', IPI: 'IPI', PIS: 'PIS', COFINS: 'COFINS', FUNRURAL: 'Funrural', SENAR: 'SENAR' };

export async function iniciarCalculadora() {
  const form = document.getElementById('form-calculo');
  const botao = document.getElementById('botao-calcular');
  const caixa = document.getElementById('resultado');
  const selectProduto = document.getElementById('produto');
  const detalheProduto = document.getElementById('detalhe-produto');

  const estado = { produtos: null, erroProdutos: false, offline: false, calculando: false, resultado: null, erro: null };

  function montarRegimes() {
    const seletor = document.getElementById('regime');
    const valorAtual = seletor.value;
    seletor.innerHTML = REGIMES.map((regime) => `<option value="${esc(regime)}">${esc(textoServidor(regime))}</option>`).join('');
    if (valorAtual) seletor.value = valorAtual;
  }

  function montarDetalheProduto() {
    const produto = (estado.produtos || []).find((p) => String(p.id) === selectProduto.value);
    if (!produto) {
      detalheProduto.textContent = '';
      return;
    }
    const partes = [];
    if (produto.descricao) partes.push(textoServidor(produto.descricao));
    if (produto.categoria) partes.push(`${t('calc.categoria')}: ${textoServidor(produto.categoria)}`);
    if (produto.unidade_medida) partes.push(`${t('calc.unidade')}: ${textoServidor(produto.unidade_medida)}`);
    if (produto.ncm) partes.push(`NCM ${produto.ncm}`);
    detalheProduto.textContent = partes.join(' · ');
  }

  function montarProdutos() {
    const valorAtual = selectProduto.value;
    if (estado.erroProdutos) {
      selectProduto.innerHTML = `<option value="">${esc(t('calc.produto_erro'))}</option>`;
    } else if (!estado.produtos) {
      selectProduto.innerHTML = `<option value="">${esc(t('calc.carregando'))}</option>`;
    } else if (!estado.produtos.length) {
      selectProduto.innerHTML = `<option value="">${esc(t('calc.sem_dados'))}</option>`;
    } else {
      selectProduto.innerHTML =
        `<option value="">${esc(t('calc.produto_vazio'))}</option>` +
        estado.produtos
          .map((p) => `<option value="${p.id}">${esc(textoServidor(p.nome))} (NCM ${esc(p.ncm)})</option>`)
          .join('');
    }
    if (valorAtual) selectProduto.value = valorAtual;
    montarDetalheProduto();
  }

  function montarBotao() {
    botao.textContent = estado.calculando ? t('calc.calculando') : t('calc.botao');
  }

  function montarResultado() {
    const cabecalho = `<small>${esc(t('calc.res_small'))}</small><h3>${esc(t('calc.res_titulo'))}</h3>`;

    if (estado.erro) {
      caixa.innerHTML = `${cabecalho}<p class="erro">${esc(textoServidor(estado.erro))}</p>`;
      return;
    }
    if (!estado.resultado) {
      caixa.innerHTML = `${cabecalho}<p class="apagado">${t('calc.res_vazio')}</p>`;
      return;
    }

    const r = estado.resultado;
    const linhas = r.tributos
      .map((tributo) => {
        const observacao = tributo.observacao ? ` · ${esc(textoServidor(tributo.observacao))}` : '';
        return `<li><span>${esc(ROTULOS[tributo.tributo] || tributo.tributo)}
                <small>${porcento(tributo.aliquota)}${observacao}</small></span>
                <strong>${dinheiro(tributo.valorCentavos)}</strong></li>`;
      })
      .join('');

    const meta = t('calc.res_meta', {
      produto: esc(textoServidor(r.produto.nome)),
      regime: esc(textoServidor(r.regimeTributario)),
      operacao: esc(textoServidor(r.tipoOperacao)),
    });

    caixa.innerHTML = `${cabecalho}
      ${r.offline ? `<p class="faixa faixa-aviso">${esc(t('calc.offline'))}</p>` : ''}
      <div class="total">${dinheiro(r.totalCentavos)}</div>
      <p class="meta">${t('calc.carga', { carga: porcento(r.cargaTributaria), valor: dinheiro(r.valorCentavos) })}<br>${t('calc.liquido', { valor: dinheiro(r.liquidoCentavos) })}</p>
      <ul class="linhas">${linhas}</ul>
      <p class="meta">${meta}</p>
      <div class="exportar" role="group" aria-label="${esc(t('exp.grupo'))}">
        <button type="button" class="botao botao-pequeno botao-claro" data-exportar="csv">${esc(t('exp.csv'))}</button>
        <button type="button" class="botao botao-pequeno botao-claro" data-exportar="imprimir">${esc(t('exp.imprimir'))}</button>
        <button type="button" class="botao botao-pequeno botao-claro" data-exportar="copiar">${esc(t('exp.copiar'))}</button>
      </div>`;
  }

  function redesenhar() {
    montarRegimes();
    montarProdutos();
    montarBotao();
    montarResultado();
  }

  redesenhar();
  aoTraduzir(redesenhar);
  selectProduto.addEventListener('change', montarDetalheProduto);

  // Botões de exportar (o resultado é redesenhado a cada cálculo/idioma, por isso delegamos o clique).
  caixa.addEventListener('click', async (ev) => {
    const acao = ev.target.closest('[data-exportar]')?.dataset.exportar;
    if (!acao || !estado.resultado) return;
    if (acao === 'csv') baixarCsv(estado.resultado);
    if (acao === 'imprimir') imprimir();
    if (acao === 'copiar') {
      await copiar(estado.resultado);
      aviso(t('exp.copiado'));
    }
  });

  try {
    estado.produtos = await api('/produtos');
  } catch (e) {
    // Sem servidor: continua funcionando com o catálogo local de exemplo.
    estado.offline = true;
    estado.produtos = CATALOGO_PADRAO.produtos;
    aviso(t('calc.offline_produtos'));
  }
  montarProdutos();

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    const corpo = { produtoId: Number(f.produtoId), valor: Number(f.valor), regime: f.regime, operacao: f.operacao };

    if (!corpo.produtoId) return aviso(t('calc.erro_produto'));
    if (!(corpo.valor > 0)) return aviso(t('calc.erro_valor'));

    estado.calculando = true;
    estado.erro = null;
    botao.disabled = true;
    montarBotao();
    try {
      estado.resultado = await api('/calculos', { metodo: 'POST', corpo });
      estado.erro = null;
    } catch (e) {
      if (e.semConexao) {
        // Servidor fora do ar/404: calcula localmente com as mesmas regras de exemplo.
        try {
          estado.resultado = simularLocal(corpo);
          estado.erro = null;
          estado.offline = true;
        } catch (falhaLocal) {
          estado.resultado = null;
          estado.erro = falhaLocal.message;
        }
      } else {
        estado.resultado = null;
        estado.erro = e.message; // guardado na fonte: o redesenho traduz no idioma vigente
      }
    } finally {
      estado.calculando = false;
      botao.disabled = false;
      montarBotao();
      montarResultado();
    }
  });
}
