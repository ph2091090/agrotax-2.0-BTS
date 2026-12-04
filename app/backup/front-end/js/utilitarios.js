import { idiomaAtual, locale, t } from './i18n.js';

// Em desenvolvimento com Live Server (porta 5500) a API roda em outra porta.
// Em produção o backend e o site ficam na mesma origem. Se o backend estiver em
// outro endereço, defina a URL na chave "agrotax-api-url" do localStorage,
// no parâmetro ?api=https://... ou em window.AGROTAX_API_URL.
function apiConfigurada() {
  try {
    const parametro = new URLSearchParams(location.search).get('api');
    if (parametro) return parametro;
    const salva = localStorage.getItem('agrotax-api-url');
    if (salva) return salva;
  } catch (e) {
    /* localStorage bloqueado: segue o padrão */
  }
  return (typeof window !== 'undefined' && window.AGROTAX_API_URL) || '';
}

function normalizarApi(valor) {
  const base = String(valor || '').trim().replace(/\/+$/, '');
  if (!base) return '';
  return /\/api$/i.test(base) ? base : `${base}/api`;
}

const apiExterna = normalizarApi(apiConfigurada());
export const API = apiExterna || (location.port === '5500' ? 'http://localhost:3000/api' : '/api');

export async function api(caminho, { metodo = 'GET', corpo, tempoLimiteMs = 15000 } = {}) {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), tempoLimiteMs);
  let resp;
  try {
    resp = await fetch(API + caminho, {
      method: metodo,
      body: corpo ? JSON.stringify(corpo) : undefined,
      signal: controle.signal,
      headers: {
        'Content-Type': 'application/json',
        // A API traduz as mensagens que ela própria gera.
        'Accept-Language': idiomaAtual() === 'es' ? 'es' : 'pt-BR',
      },
    });
  } catch (erro) {
    const falha = new Error(
      erro && erro.name === 'AbortError'
        ? t('util.tempo_esgotado')
        : t('util.sem_conexao')
    );
    falha.semConexao = true;
    throw falha;
  } finally {
    clearTimeout(timer);
  }
  let json;
  try {
    json = await resp.json();
  } catch {
    json = null;
  }
  if (!json || typeof json !== 'object') {
    const falha = new Error(t('util.resposta_invalida'));
    falha.status = resp.status;
    falha.semConexao = true;
    falha.respostaInvalida = true;
    throw falha;
  }
  if (!json.sucesso) {
    const falha = new Error(json.erro || t('util.erro_inesperado'));
    falha.status = resp.status;
    falha.semConexao = resp.status === 404 || resp.status >= 500;
    throw falha;
  }
  return json.dados;
}

// Escapa texto antes de colocar no HTML (protege contra XSS).
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Números seguem o idioma escolhido; a moeda continua sendo o real (R$).
export const dinheiro = (centavos) =>
  (Number(centavos) / 100).toLocaleString(locale(), { style: 'currency', currency: 'BRL' });
export const porcento = (n) => `${Number(n).toLocaleString(locale(), { maximumFractionDigits: 2 })}%`;

let temporizador;
export function aviso(mensagem) {
  const el = document.getElementById('aviso-toast');
  el.textContent = mensagem;
  el.classList.add('mostrar');
  clearTimeout(temporizador);
  temporizador = setTimeout(() => el.classList.remove('mostrar'), 4000);
}
