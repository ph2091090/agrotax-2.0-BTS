// Cálculo local de contingência.
//
// O caminho normal é a API (/api/produtos, /api/calculos). Quando o site é publicado
// como Static Site (sem backend) ou o servidor está fora do ar, o navegador usa este
// catálogo e estas regras — os MESMOS dados iniciais do banco (API/banco/dados_iniciais.sql)
// — para que a calculadora continue funcionando. A interface avisa que está em modo offline.
//
// Os preços abaixo são valores de REFERÊNCIA (exemplo) para demonstração do catálogo.
// O sistema não busca cotações de mercado: confirme sempre com o fornecedor/contador
// e atualize pelo painel administrativo antes de usar em produção.

export const ORDEM_TRIBUTOS = ['ICMS', 'IPI', 'PIS', 'COFINS', 'FUNRURAL', 'SENAR'];

export const INFO_TRIBUTOS = {
  ICMS: { rotulo: 'ICMS', descricao: 'Tributo considerado pelo sistema conforme a alíquota cadastrada para o produto.' },
  IPI: { rotulo: 'IPI', descricao: 'Incluído no cálculo quando existe alíquota correspondente cadastrada.' },
  PIS: { rotulo: 'PIS', descricao: 'Contribuição calculada conforme o regime tributário informado.' },
  COFINS: { rotulo: 'COFINS', descricao: 'Contribuição calculada conforme o regime tributário informado.' },
  FUNRURAL: { rotulo: 'Funrural', descricao: 'Percentual cadastrado para a simulação de operações de venda do produtor rural.' },
  SENAR: { rotulo: 'SENAR', descricao: 'Considerado de acordo com o regime utilizado pelo sistema.' },
};

export const CATALOGO_PADRAO = {
  atualizado_em: '2026-12-03',
  produtos: [
    { id: 1, nome: 'Soja em grão', ncm: '1201.90.00', categoria: 'Grãos', descricao: 'Soja em grão para comercialização. Preço de referência (exemplo).', unidade: 'kg', preco_centavos: 230, imagem_url: '', ativo: true },
    { id: 2, nome: 'Milho em grão', ncm: '1005.90.10', categoria: 'Grãos', descricao: 'Milho em grão para comercialização. Preço de referência (exemplo).', unidade: 'kg', preco_centavos: 100, imagem_url: '', ativo: true },
    { id: 3, nome: 'Café cru em grão', ncm: '0901.11.10', categoria: 'Café', descricao: 'Café cru beneficiado ou não, em grão. Preço de referência (exemplo).', unidade: 'kg', preco_centavos: 2000, imagem_url: '', ativo: true },
    { id: 4, nome: 'Boi gordo', ncm: '0102.29.90', categoria: 'Pecuária', descricao: 'Bovino vivo destinado ao abate. Preço de referência (exemplo).', unidade: 'cabeça', preco_centavos: 320000, imagem_url: '', ativo: true },
    { id: 5, nome: 'Leite in natura', ncm: '0401.20.10', categoria: 'Lácteos', descricao: 'Leite cru refrigerado ou não, a granel. Preço de referência (exemplo).', unidade: 'litro', preco_centavos: 250, imagem_url: '', ativo: true },
  ],
  regras: [
    { tributo: 'ICMS', produto_id: 0, regime: '*', operacao: '*', aliquota: 12, vigente_desde: '2024-01-01', vigente_ate: null, observacao: 'Alíquota de referência (exemplo)' },
    { tributo: 'IPI', produto_id: 0, regime: '*', operacao: '*', aliquota: 0, vigente_desde: '2024-01-01', vigente_ate: null, observacao: 'Produto in natura costuma ser não tributado' },
    { tributo: 'PIS', produto_id: 0, regime: 'Lucro Presumido', operacao: '*', aliquota: 0.65, vigente_desde: '2024-01-01', vigente_ate: null, observacao: 'Regime cumulativo' },
    { tributo: 'COFINS', produto_id: 0, regime: 'Lucro Presumido', operacao: '*', aliquota: 3, vigente_desde: '2024-01-01', vigente_ate: null, observacao: 'Regime cumulativo' },
    { tributo: 'PIS', produto_id: 0, regime: 'Lucro Real', operacao: '*', aliquota: 1.65, vigente_desde: '2024-01-01', vigente_ate: null, observacao: 'Regime não cumulativo, sem créditos' },
    { tributo: 'COFINS', produto_id: 0, regime: 'Lucro Real', operacao: '*', aliquota: 7.6, vigente_desde: '2024-01-01', vigente_ate: null, observacao: 'Regime não cumulativo, sem créditos' },
    { tributo: 'PIS', produto_id: 0, regime: 'Simples Nacional', operacao: '*', aliquota: 0, vigente_desde: '2024-01-01', vigente_ate: null, observacao: 'Já incluído no DAS' },
    { tributo: 'COFINS', produto_id: 0, regime: 'Simples Nacional', operacao: '*', aliquota: 0, vigente_desde: '2024-01-01', vigente_ate: null, observacao: 'Já incluído no DAS' },
    { tributo: 'PIS', produto_id: 0, regime: 'Produtor Rural PF', operacao: '*', aliquota: 0, vigente_desde: '2024-01-01', vigente_ate: null, observacao: 'Não se aplica à pessoa física' },
    { tributo: 'COFINS', produto_id: 0, regime: 'Produtor Rural PF', operacao: '*', aliquota: 0, vigente_desde: '2024-01-01', vigente_ate: null, observacao: 'Não se aplica à pessoa física' },
    { tributo: 'FUNRURAL', produto_id: 0, regime: 'Produtor Rural PF', operacao: 'Venda', aliquota: 1.3, vigente_desde: '2024-01-01', vigente_ate: null, observacao: 'INSS 1,2% + RAT 0,1% sobre a receita bruta' },
    { tributo: 'SENAR', produto_id: 0, regime: 'Produtor Rural PF', operacao: 'Venda', aliquota: 0.2, vigente_desde: '2024-01-01', vigente_ate: null, observacao: 'Contribuição ao SENAR sobre a receita bruta' },
  ],
};

const vigente = (regra, data) => regra.vigente_desde <= data && (!regra.vigente_ate || data <= regra.vigente_ate);
const combina = (valorRegra, desejado) => valorRegra === '*' || valorRegra === desejado;

export function escolherRegra(regras, tributo, ctx) {
  const candidatas = regras.filter(
    (r) =>
      r.tributo === tributo &&
      vigente(r, ctx.data) &&
      (r.produto_id === 0 || r.produto_id === ctx.produtoId) &&
      combina(r.regime, ctx.regime) &&
      combina(r.operacao, ctx.operacao)
  );
  const pontos = (r) => (r.produto_id !== 0 ? 4 : 0) + (r.regime !== '*' ? 2 : 0) + (r.operacao !== '*' ? 1 : 0);
  candidatas.sort((a, b) => pontos(b) - pontos(a) || String(b.vigente_desde).localeCompare(String(a.vigente_desde)));
  return candidatas[0] || null;
}

export function calcularTributosLocal({ valorCentavos, produtoId, regime, operacao, data, regras = CATALOGO_PADRAO.regras }) {
  const ctx = { produtoId, regime, operacao, data };
  const tributos = ORDEM_TRIBUTOS.map((tributo) => {
    const regra = escolherRegra(regras, tributo, ctx);
    const aliquota = regra ? regra.aliquota : 0;
    return {
      tributo,
      aliquota,
      valorCentavos: Math.round((valorCentavos * aliquota) / 100),
      observacao: regra ? regra.observacao || null : 'Sem regra cadastrada',
    };
  });
  const totalCentavos = tributos.reduce((soma, t) => soma + t.valorCentavos, 0);
  return {
    valorCentavos,
    tributos,
    totalCentavos,
    liquidoCentavos: valorCentavos - totalCentavos,
    cargaTributaria: valorCentavos ? Math.round((totalCentavos / valorCentavos) * 10000) / 100 : 0,
  };
}

export function simularLocal({ produtoId, valor, regime, operacao, data = new Date().toISOString().slice(0, 10) }, catalogo = CATALOGO_PADRAO) {
  const produto = catalogo.produtos.find((p) => p.id === Number(produtoId));
  if (!produto) throw new Error('Produto não encontrado no catálogo local.');
  const resultado = calcularTributosLocal({
    valorCentavos: Math.round(Number(valor) * 100),
    produtoId: produto.id,
    regime,
    operacao,
    data,
    regras: catalogo.regras,
  });
  return {
    ...resultado,
    produto,
    regimeTributario: regime,
    tipoOperacao: operacao,
    offline: true,
    aviso: 'Resultado calculado localmente: o servidor do AgroTax não está disponível.',
  };
}

export function guiaLocal(regras = CATALOGO_PADRAO.regras, data = new Date().toISOString().slice(0, 10)) {
  const vigentes = regras.filter((r) => vigente(r, data));
  return ORDEM_TRIBUTOS.map((tributo) => {
    const aliquotas = vigentes.filter((r) => r.tributo === tributo).map((r) => r.aliquota);
    return {
      tributo,
      rotulo: INFO_TRIBUTOS[tributo].rotulo,
      descricao: INFO_TRIBUTOS[tributo].descricao,
      aliquotaMinima: aliquotas.length ? Math.min(...aliquotas) : null,
      aliquotaMaxima: aliquotas.length ? Math.max(...aliquotas) : null,
    };
  });
}
