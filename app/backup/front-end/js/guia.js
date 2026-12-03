import { api, esc, porcento } from './utilitarios.js';
import { t, textoServidor, aoTraduzir } from './i18n.js';

export async function iniciarGuia() {
  const caixa = document.getElementById('guia-tributos');
  const caixaRegras = document.getElementById('guia-regras');
  const estado = { tributos: null, regras: null, erro: false, erroRegras: false };

  function valorOuTodos(valor) {
    return valor === '*' ? t('guia.todos') : textoServidor(valor);
  }

  function montarTributos() {
    if (estado.erro) {
      caixa.innerHTML = `<p class="apagado">${esc(t('guia.erro'))}</p>`;
      return;
    }
    if (!estado.tributos) {
      caixa.innerHTML = `<p class="apagado">${esc(t('guia.carregando'))}</p>`;
      return;
    }
    if (!estado.tributos.length) {
      caixa.innerHTML = `<p class="apagado">${esc(t('guia.sem_dados'))}</p>`;
      return;
    }

    caixa.innerHTML = estado.tributos
      .map((tributo) => {
        const faixa =
          tributo.aliquotaMinima === null
            ? ''
            : tributo.aliquotaMinima === tributo.aliquotaMaxima
              ? porcento(tributo.aliquotaMinima)
              : `${porcento(tributo.aliquotaMinima)} a ${porcento(tributo.aliquotaMaxima)}`;
        return `<article class="cartao"><h3>${esc(textoServidor(tributo.rotulo))}</h3><p>${esc(textoServidor(tributo.descricao))}</p>
                ${faixa ? `<span class="faixa">${esc(t('guia.faixa', { faixa }))}</span>` : ''}</article>`;
      })
      .join('');
  }

  function montarRegras() {
    if (estado.erroRegras) {
      caixaRegras.innerHTML = `<p class="apagado">${esc(t('guia.regras_erro'))}</p>`;
      return;
    }
    if (!estado.regras) {
      caixaRegras.innerHTML = `<p class="apagado">${esc(t('guia.regras_carregando'))}</p>`;
      return;
    }
    if (!estado.regras.length) {
      caixaRegras.innerHTML = `<p class="apagado">${esc(t('calc.sem_dados'))}</p>`;
      return;
    }

    const linhas = estado.regras
      .map((r) => {
        const produto = r.produtoId === 0 ? t('guia.todos') : textoServidor(r.produtoNome || '');
        const uf = `${valorOuTodos(r.estadoOrigem)} → ${valorOuTodos(r.estadoDestino)}`;
        const vigencia = r.vigenteAte ? `${r.vigenteDesde} a ${r.vigenteAte}` : `${r.vigenteDesde} (${t('guia.em_vigor')})`;
        return `<tr>
          <td>${esc(textoServidor(r.tributo))}</td>
          <td>${esc(produto)}</td>
          <td>${esc(valorOuTodos(r.regime))}</td>
          <td>${esc(valorOuTodos(r.operacao))}</td>
          <td>${esc(uf)}</td>
          <td>${esc(porcento(r.aliquota))}</td>
          <td>${esc(vigencia)}</td>
          <td>${esc(textoServidor(r.fonte || ''))}</td>
        </tr>`;
      })
      .join('');

    caixaRegras.innerHTML = `<table class="tabela">
      <thead><tr>
        <th>${esc(t('guia.col_tributo'))}</th>
        <th>${esc(t('guia.col_produto'))}</th>
        <th>${esc(t('guia.col_regime'))}</th>
        <th>${esc(t('guia.col_operacao'))}</th>
        <th>${esc(t('guia.col_uf'))}</th>
        <th>${esc(t('guia.col_aliquota'))}</th>
        <th>${esc(t('guia.col_vigencia'))}</th>
        <th>${esc(t('guia.col_fonte'))}</th>
      </tr></thead>
      <tbody>${linhas}</tbody>
    </table>`;
  }

  function montar() {
    montarTributos();
    montarRegras();
  }

  montar();
  aoTraduzir(montar);

  try {
    estado.tributos = await api('/tributos');
  } catch {
    estado.erro = true;
  }
  try {
    estado.regras = await api('/regras');
  } catch {
    estado.erroRegras = true;
  }
  montar();
}
