const API = "https://teste-de-carteira-api.onrender.com";
const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const MESES_LONGOS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const MESES_POR_PAGINA = 24;

const $ = (id) => document.getElementById(id);

let modo = "projetar";
let tipoValorizacao = "anual";
let tipoRendimento = "anual";
let frequencia = "mensal";
let baseDividendo = "atual";
let reinvestir = true;
let mesesComAporte = Array(12).fill(true);
let mesesPico = [false, false, true, false, false, true, false, false, true, false, false, true];
let visaoTabela = "anos";
let paginaMeses = 1;
let pontosDesenhados = [];
let ultimaSerie = [];
let indices = null;
let indicesFalhou = false;

const mesAnual = $("mes-anual");
for (let i = 0; i < 12; i += 1) {
  const opcao = document.createElement("option");
  opcao.value = String(i);
  opcao.textContent = MESES_LONGOS[i];
  if (i === 11) opcao.selected = true;
  mesAnual.appendChild(opcao);
}

montarMesesAporte();
montarMesesPico();
atualizarDivisao();
atualizarCampos();
simular();
carregarIndices();

$("modos").addEventListener("click", (evento) => {
  const botao = evento.target.closest("button");
  if (!botao) return;
  modo = botao.dataset.modo;
  marcarSelecionado($("modos"), botao);
  atualizarCampos();
  simular();
});

$("tipos-valorizacao").addEventListener("click", (evento) => {
  const botao = evento.target.closest("button");
  if (!botao) return;
  tipoValorizacao = botao.dataset.tipo;
  marcarSelecionado($("tipos-valorizacao"), botao);
  atualizarCampos();
  simular();
});

$("tipos-rendimento").addEventListener("click", (evento) => {
  const botao = evento.target.closest("button");
  if (!botao) return;
  tipoRendimento = botao.dataset.tipo;
  marcarSelecionado($("tipos-rendimento"), botao);
  atualizarCampos();
  simular();
});

$("freq-aporte").addEventListener("click", (evento) => {
  const botao = evento.target.closest("button");
  if (!botao) return;
  frequencia = botao.dataset.freq;
  marcarSelecionado($("freq-aporte"), botao);
  atualizarCampos();
  simular();
});

$("base-dividendo").addEventListener("click", (evento) => {
  const botao = evento.target.closest("button");
  if (!botao) return;
  baseDividendo = botao.dataset.base;
  marcarSelecionado($("base-dividendo"), botao);
  atualizarCampos();
  simular();
});

$("reinvestir").addEventListener("click", (evento) => {
  const botao = evento.target.closest("button");
  if (!botao) return;
  reinvestir = botao.dataset.reinvestir === "sim";
  marcarSelecionado($("reinvestir"), botao);
  atualizarCampos();
  simular();
});

$("visao-tabela").addEventListener("click", (evento) => {
  const botao = evento.target.closest("button");
  if (!botao) return;
  visaoTabela = botao.dataset.visao;
  marcarSelecionado($("visao-tabela"), botao);
  paginaMeses = 1;
  desenharTabela(ultimaSerie);
});

$("meses-aporte").addEventListener("click", (evento) => {
  const botao = evento.target.closest("button");
  if (!botao) return;
  const indice = Number(botao.dataset.mes);
  mesesComAporte[indice] = !mesesComAporte[indice];
  botao.setAttribute("aria-pressed", mesesComAporte[indice] ? "true" : "false");
  simular();
});

$("meses-pico").addEventListener("click", (evento) => {
  const botao = evento.target.closest("button");
  if (!botao) return;
  const indice = Number(botao.dataset.mes);
  mesesPico[indice] = !mesesPico[indice];
  botao.setAttribute("aria-pressed", mesesPico[indice] ? "true" : "false");
  simular();
});

$("parte-sem").addEventListener("input", () => {
  atualizarDivisao();
  simular();
});
$("parte-sem-meta").addEventListener("input", () => {
  atualizarDivisao();
  simular();
});

for (const id of ["inicial", "meta", "anos", "meses-extra", "taxa", "pico", "aporte", "mes-anual", "meses-divisao"]) {
  $(id).addEventListener("input", simular);
  $(id).addEventListener("change", simular);
}

for (const id of ["val-sem", "val-com"]) {
  $(id).addEventListener("input", () => {
    const campo = $(id);
    const limpo = campo.value.replace(/[^\d.,-]/g, "").replace(/(?!^)-/g, "");
    if (campo.value !== limpo) campo.value = limpo;
    simular();
  });
  $(id).addEventListener("change", simular);
}

window.addEventListener("resize", () => {
  if (ultimaSerie.length) {
    desenharGrafico(ultimaSerie);
    desenharGraficosExtras(ultimaSerie);
  }
});

$("grafico-sim").addEventListener("mousemove", mostrarDica);
$("grafico-sim").addEventListener("mouseleave", () => {
  $("dica-sim").hidden = true;
});

function marcarSelecionado(grupo, botao) {
  for (const item of grupo.querySelectorAll("button")) {
    item.setAttribute("aria-selected", item === botao ? "true" : "false");
  }
}

function montarMesesAporte() {
  montarGrade($("meses-aporte"), mesesComAporte);
}

function montarMesesPico() {
  montarGrade($("meses-pico"), mesesPico);
}

function atualizarDivisao() {
  const parteSem = lerNumero($("parte-sem").value);
  const parteMeta = lerNumero($("parte-sem-meta").value);
  if (parteSem != null && parteSem >= 0 && parteSem <= 100) {
    $("parte-com").value = formatarNumero(100 - parteSem);
    $("parte-com-ajuda").textContent = `Os outros ${formatarNumero(100 - parteSem)}% pagam dividendos ou JCP.`;
  }
  if (parteMeta != null && parteMeta >= 0 && parteMeta <= 100) {
    $("parte-meta-ajuda").textContent = `Os outros ${formatarNumero(100 - parteMeta)}% ficam na parte com proventos.`;
  }
}

function montarGrade(caixa, estados) {
  caixa.replaceChildren();
  MESES.forEach((nome, indice) => {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.dataset.mes = String(indice);
    botao.setAttribute("aria-pressed", estados[indice] ? "true" : "false");
    botao.textContent = nome;
    caixa.appendChild(botao);
  });
}

function atualizarCampos() {
  const projetar = modo === "projetar";
  const buscarAporte = modo === "aporte";
  const buscarRendimento = modo === "rendimento";
  const unidadeVal = tipoValorizacao === "mensal" ? "ao mês" : "ao ano";

  $("campo-meta").hidden = projetar;
  $("campo-aporte").hidden = buscarAporte;
  $("campo-pico").hidden = tipoRendimento !== "picos";
  $("bloco-meses-pico").hidden = tipoRendimento !== "picos";
  $("bloco-meses-aporte").hidden = frequencia !== "mensal";
  $("campo-mes-anual").hidden = frequencia !== "anual";
  $("rotulo-val-sem").textContent = `Valorização da parte sem proventos ${unidadeVal}`;
  $("rotulo-val-com").textContent = `Valorização da parte com proventos ${unidadeVal}`;

  if (tipoRendimento === "mensal") {
    $("rotulo-taxa").textContent = "Proventos ao mês";
    $("taxa-ajuda").textContent = "Essa taxa entra igual em todos os meses.";
  } else if (tipoRendimento === "anual") {
    $("rotulo-taxa").textContent = "Proventos ao ano";
    $("taxa-ajuda").textContent = "O valor anual é dividido pelos 12 meses.";
  } else {
    $("rotulo-taxa").textContent = "Proventos ao ano";
    $("taxa-ajuda").textContent = "O ano é dividido pelos meses, com pico nos meses que você marcar.";
  }

  $("base-ajuda").textContent = baseDividendo === "atual"
    ? "O percentual incide sobre o preço atual dos ativos."
    : "O percentual incide sobre o valor investido, mesmo se o preço cair. Com 100 investidos e 10%, o provento continua 10 se o ativo for a 80.";
  $("reinvestir-ajuda").textContent = reinvestir
    ? "Os proventos voltam para a parte com dividendos e passam a valorizar."
    : "Os proventos saem da carteira e ficam em caixa, sem nova valorização.";

  $("rotulo-aporte").textContent = frequencia === "mensal" ? "Valor depositado por mês" : "Valor depositado por ano";
  $("aporte-ajuda").textContent = frequencia === "mensal"
    ? "Esse valor entra no fim de cada mês marcado abaixo e segue a divisão das duas partes."
    : "Esse valor entra uma vez por ano, no mês escolhido, e segue a divisão das duas partes.";

  if (projetar) {
    $("modo-ajuda").textContent = "Informe o valor inicial, a valorização, os proventos e os aportes para ver o patrimônio ao longo dos anos.";
  } else if (buscarAporte) {
    $("modo-ajuda").textContent = "Informe a meta, a valorização, os proventos e o prazo. A simulação calcula o aporte extra necessário.";
  } else {
    $("modo-ajuda").textContent = "Informe a meta, o valor inicial, a valorização, os aportes e o prazo. A simulação calcula o percentual de dividendos e JCP necessário.";
  }

  $("taxa").disabled = buscarRendimento;
  if (buscarRendimento) $("taxa-ajuda").textContent = "O percentual de proventos vira o resultado desta conta.";
}

function simular() {
  const entrada = lerEntrada();
  if (entrada.erro) {
    mostrarAviso(entrada.erro);
    esconderResultado();
    desenharTaxas([]);
    return;
  }

  let aporte = entrada.aporte;
  let taxasDiv = taxasProventos(entrada.taxa, tipoRendimento, entrada.pico);
  let serie;

  if (modo === "aporte") {
    const encontrado = buscarAporte(entrada, taxasDiv);
    if (encontrado == null) {
      mostrarAviso("Não foi possível chegar na meta com esses dados. Aumente o prazo, a valorização, os proventos ou marque mais meses com depósito.");
      esconderResultado();
      desenharTaxas(taxasDiv);
      return;
    }
    aporte = encontrado;
    serie = projetar(entrada, taxasDiv, aporte);
  } else if (modo === "rendimento") {
    const encontrado = buscarRendimento(entrada);
    if (encontrado == null) {
      mostrarAviso("Mesmo com um percentual de proventos muito alto a meta não fecha nesse prazo. Aumente o prazo, o valor inicial, a valorização ou os aportes.");
      esconderResultado();
      desenharTaxas([]);
      return;
    }
    taxasDiv = taxasProventos(encontrado, tipoRendimento, entrada.pico);
    serie = projetar({ ...entrada, taxa: encontrado }, taxasDiv, aporte);
    entrada.taxa = encontrado;
    $("taxa").value = encontrado.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  } else {
    serie = projetar(entrada, taxasDiv, aporte);
  }

  $("aviso").hidden = true;
  const entradaProjecao = modo === "rendimento" ? { ...entrada, taxa: entrada.taxa } : entrada;
  const serieOposta = projetar(entradaProjecao, taxasDiv, aporte, !reinvestir);
  serie = serie.map((ponto, indice) => ({ ...ponto, oposto: serieOposta[indice].saldo }));
  serie = enriquecer(serie, entrada);
  ultimaSerie = serie;
  mostrarResultado(entrada, aporte, serie);
  atualizarLegendaOposto(serie);
  desenharTaxas(taxasDiv);
  desenharGrafico(serie);
  desenharGraficosExtras(serie);
  desenharTabela(serie);
}

function desenharGraficosExtras(serie) {
  const fim = serie.at(-1);
  $("graficos-extra").hidden = false;
  const aportes = Math.max(fim.aportado - serie[0].aportado, 0);
  desenharPizza($("pizza-patrimonio"), $("legenda-patrimonio"), [
    { nome: "Valor inicial", valor: serie[0].saldo, cor: "#5b6b82" },
    { nome: "Aportes", valor: aportes, cor: "#e2a03f" },
    { nome: "Valorização", valor: Math.max(fim.valorizado, 0), cor: "#2fbe78" },
    { nome: "Dividendos e JCP", valor: Math.max(fim.proventos, 0), cor: "#2f6fed" },
  ], reais);
  const comparacao = [
    { nome: "Simulação", valor: fim.saldo, cor: "#2fbe78" },
    { nome: "CDI", valor: fim.cdi, cor: "#2f6fed" },
    { nome: "Hoje", valor: fim.hoje, cor: "#7c5cbf" },
  ].filter((item) => item.valor != null);
  desenharBarras($("barras-comparacao"), {
    rotulos: comparacao.map((item) => item.nome),
    series: [{ nome: "Saldo", cor: "#2fbe78", cores: comparacao.map((item) => item.cor), valores: comparacao.map((item) => item.valor) }],
    formato: reais,
    eixo: reaisCurto,
  });
  const anos = agruparAnos(serie);
  desenharBarras($("barras-anos"), {
    rotulos: anos.map((ano) => String(ano.ano)),
    series: [
      { nome: "Aportes", cor: "#e2a03f", valores: anos.map((ano) => ano.aporte) },
      { nome: "Valorização", cor: "#2fbe78", valores: anos.map((ano) => ano.valorizacao) },
      { nome: "Dividendos e JCP", cor: "#2f6fed", valores: anos.map((ano) => ano.proventos) },
    ],
    formato: reais,
    eixo: reaisCurto,
  });
}

async function carregarIndices() {
  try {
    const resposta = await fetch(`${API}/simulacao/indices`, { signal: AbortSignal.timeout(20000) });
    if (!resposta.ok) throw new Error("índices indisponíveis");
    indices = await resposta.json();
    indicesFalhou = false;
    simular();
  } catch {
    indices = null;
    indicesFalhou = true;
    if (ultimaSerie.length) simular();
  }
}

function enriquecer(serie, entrada) {
  const taxaCdi = indices?.cdi_anual_percentual == null ? null : indices.cdi_anual_percentual / 100 / 12;
  const taxaInflacao = indices?.inflacao_media_anual_percentual == null ? null : indices.inflacao_media_anual_percentual / 100 / 12;
  let saldoCdi = entrada.inicial;
  return serie.map((ponto, indice) => {
    if (indice > 0 && taxaCdi != null) saldoCdi = saldoCdi * (1 + taxaCdi) + ponto.aporte;
    const fator = taxaInflacao == null ? null : (1 + taxaInflacao) ** ponto.mes;
    return {
      ...ponto,
      cdi: taxaCdi == null ? null : saldoCdi,
      hoje: fator == null ? null : ponto.saldo / fator,
      cdiHoje: fator == null || taxaCdi == null ? null : saldoCdi / fator,
    };
  });
}

function lerEntrada() {
  const inicial = lerNumero($("inicial").value);
  const meta = lerNumero($("meta").value);
  const anos = lerInteiro($("anos").value);
  const mesesExtra = lerInteiro($("meses-extra").value);
  const taxa = lerNumero($("taxa").value);
  const pico = lerNumero($("pico").value);
  const aporte = lerNumero($("aporte").value);
  const parteSem = lerNumero($("parte-sem").value);
  const parteSemMeta = lerNumero($("parte-sem-meta").value);
  const mesesDivisao = lerInteiro($("meses-divisao").value);
  const valSem = lerTaxa($("val-sem").value);
  const valCom = lerTaxa($("val-com").value);
  const mesDoAno = Number($("mes-anual").value);

  if (inicial == null || inicial < 0) return { erro: "Informe um valor inicial válido." };
  if (anos == null || mesesExtra == null || anos < 0 || mesesExtra < 0) return { erro: "Informe um prazo válido." };
  const meses = anos * 12 + mesesExtra;
  if (meses < 1) return { erro: "O prazo precisa ter pelo menos 1 mês." };
  if (meses > 600) return { erro: "O prazo máximo desta simulação é 50 anos." };
  if (parteSem == null || parteSem < 0 || parteSem > 100) return { erro: "A parte sem proventos de hoje precisa ficar entre 0% e 100%." };
  if (parteSemMeta == null || parteSemMeta < 0 || parteSemMeta > 100) return { erro: "A meta da parte sem proventos precisa ficar entre 0% e 100%." };
  if (mesesDivisao == null || mesesDivisao < 0) return { erro: "Informe em quantos meses a divisão deve chegar na meta." };
  if (mesesDivisao > 600) return { erro: "O prazo da divisão pode ter no máximo 600 meses." };
  if (valSem == null || valSem < -100) return { erro: "Informe a valorização da parte sem proventos. Use menos para queda, até -100%." };
  if (valCom == null || valCom < -100) return { erro: "Informe a valorização da parte com proventos. Use menos para queda, até -100%." };
  if (modo !== "rendimento" && (taxa == null || taxa < 0)) return { erro: "Informe um percentual de dividendos e JCP válido." };
  if (tipoRendimento === "picos" && (pico == null || pico < 1)) return { erro: "A força do pico precisa ser pelo menos 1." };
  if (tipoRendimento === "picos" && mesesPico.every((ativo) => !ativo)) return { erro: "Marque pelo menos um mês de pico." };
  if (modo !== "aporte" && (aporte == null || aporte < 0)) return { erro: "Informe um valor de aporte válido." };
  if (modo !== "projetar" && (meta == null || meta <= 0)) return { erro: "Informe uma meta maior que zero." };
  if (frequencia === "mensal" && mesesComAporte.every((ativo) => !ativo) && modo === "aporte") {
    return { erro: "Marque pelo menos um mês com depósito para calcular o aporte." };
  }
  if (modo === "rendimento" && parteSem >= 100 && (mesesDivisao === 0 || parteSemMeta >= 100)) {
    return { erro: "Com 100% sem proventos, não há percentual de dividendos para calcular. Reduza essa parte ou use a valorização." };
  }

  return {
    inicial,
    meta,
    meses,
    taxa: taxa ?? 0,
    pico: pico ?? 1.5,
    aporte: aporte ?? 0,
    mesDoAno,
    parteSem: parteSem / 100,
    parteCom: (100 - parteSem) / 100,
    parteSemMeta: parteSemMeta / 100,
    mesesDivisao,
    valSem,
    valCom,
  };
}

function taxasValorizacao(taxa, tipo) {
  const mensal = tipo === "mensal" ? taxa / 100 : (taxa / 100) / 12;
  return Array(12).fill(mensal);
}

function taxasProventos(taxa, tipo, pico) {
  const taxas = Array(12).fill(0);
  if (tipo === "mensal") {
    taxas.fill(taxa / 100);
    return taxas;
  }
  const anual = taxa / 100;
  if (tipo === "anual") {
    taxas.fill(anual / 12);
    return taxas;
  }
  const nPico = mesesPico.filter(Boolean).length;
  const nBase = 12 - nPico;
  const peso = nBase + nPico * pico;
  const base = peso ? anual / peso : 0;
  for (let i = 0; i < 12; i += 1) taxas[i] = mesesPico[i] ? base * pico : base;
  return taxas;
}

function parteSemNoMes(entrada, mes) {
  if (!entrada.mesesDivisao || entrada.parteSemMeta === entrada.parteSem) return entrada.parteSem;
  const passo = Math.min(mes, entrada.mesesDivisao) / entrada.mesesDivisao;
  return entrada.parteSem + (entrada.parteSemMeta - entrada.parteSem) * passo;
}

function rebalancear(mercadoSem, mercadoCom, custoCom, parteSemAlvo) {
  const total = mercadoSem + mercadoCom;
  if (total <= 0) return { mercadoSem, mercadoCom, custoCom };
  const alvoSem = total * parteSemAlvo;
  const alvoCom = total - alvoSem;
  let custo = custoCom;
  if (mercadoCom > 0 && alvoCom < mercadoCom) custo *= alvoCom / mercadoCom;
  else if (alvoCom > mercadoCom) custo += alvoCom - mercadoCom;
  return { mercadoSem: alvoSem, mercadoCom: alvoCom, custoCom: Math.max(custo, 0) };
}

function mesTemAporte(indiceMes, entrada) {
  const mes = indiceMes % 12;
  if (frequencia === "anual") return mes === entrada.mesDoAno;
  return mesesComAporte[mes];
}

function projetar(entrada, taxasDiv, aporte, reinvestirAgora = reinvestir) {
  const taxasSem = taxasValorizacao(entrada.valSem, tipoValorizacao);
  const taxasCom = taxasValorizacao(entrada.valCom, tipoValorizacao);
  let mercadoSem = entrada.inicial * entrada.parteSem;
  let mercadoCom = entrada.inicial * entrada.parteCom;
  let custoCom = mercadoCom;
  let caixa = 0;
  let aportado = entrada.inicial;
  let valorizado = 0;
  let proventos = 0;

  const serie = [{
    mes: 0,
    ano: 0,
    nome: "Início",
    taxa: 0,
    taxaVal: 0,
    valorizacao: 0,
    provento: 0,
    rendimento: 0,
    aporte: 0,
    aportado,
    saldoSem: mercadoSem,
    saldoCom: mercadoCom,
    caixa,
    saldo: mercadoSem + mercadoCom + caixa,
    valorizado,
    proventos,
    parteSem: entrada.parteSem,
    pico: false,
  }];

  for (let i = 0; i < entrada.meses; i += 1) {
    const mes = i % 12;
    const parteSemMes = parteSemNoMes(entrada, i + 1);
    const taxaSem = taxasSem[mes];
    const taxaCom = taxasCom[mes];
    const taxaDiv = taxasDiv[mes];
    const ganhoSem = mercadoSem * taxaSem;
    const ganhoCom = mercadoCom * taxaCom;
    mercadoSem = Math.max(mercadoSem + ganhoSem, 0);
    mercadoCom = Math.max(mercadoCom + ganhoCom, 0);
    const base = baseDividendo === "investido" ? custoCom : mercadoCom;
    const provento = Math.max(base, 0) * taxaDiv;
    if (reinvestirAgora) {
      mercadoCom += provento;
      custoCom += provento;
    } else {
      caixa += provento;
    }
    const deposito = mesTemAporte(i, entrada) ? aporte : 0;
    mercadoSem += deposito * parteSemMes;
    mercadoCom += deposito * (1 - parteSemMes);
    custoCom += deposito * (1 - parteSemMes);
    if (entrada.mesesDivisao && entrada.parteSemMeta !== entrada.parteSem) {
      const ajustado = rebalancear(mercadoSem, mercadoCom, custoCom, parteSemMes);
      mercadoSem = ajustado.mercadoSem;
      mercadoCom = ajustado.mercadoCom;
      custoCom = ajustado.custoCom;
    }
    aportado += deposito;
    valorizado += ganhoSem + ganhoCom;
    proventos += provento;
    serie.push({
      mes: i + 1,
      ano: Math.floor(i / 12) + 1,
      nome: `${MESES[mes]} · ano ${Math.floor(i / 12) + 1}`,
      taxa: taxaDiv,
      taxaVal: taxaSem * parteSemMes + taxaCom * (1 - parteSemMes),
      valorizacao: ganhoSem + ganhoCom,
      provento,
      rendimento: ganhoSem + ganhoCom + provento,
      aporte: deposito,
      aportado,
      saldoSem: mercadoSem,
      saldoCom: mercadoCom,
      caixa,
      saldo: mercadoSem + mercadoCom + caixa,
      valorizado,
      proventos,
      parteSem: parteSemMes,
      pico: tipoRendimento === "picos" && mesesPico[mes],
    });
  }
  return serie;
}

function buscarAporte(entrada, taxasDiv) {
  const semAporte = projetar(entrada, taxasDiv, 0).at(-1).saldo;
  if (semAporte >= entrada.meta) return 0;

  let baixo = 0;
  let alto = Math.max(entrada.meta, 1);
  let chegou = projetar(entrada, taxasDiv, alto).at(-1).saldo;
  let tentativas = 0;
  while (chegou < entrada.meta && tentativas < 40) {
    alto *= 2;
    chegou = projetar(entrada, taxasDiv, alto).at(-1).saldo;
    tentativas += 1;
  }
  if (chegou < entrada.meta) return null;

  for (let i = 0; i < 50; i += 1) {
    const meio = (baixo + alto) / 2;
    const saldo = projetar(entrada, taxasDiv, meio).at(-1).saldo;
    if (saldo >= entrada.meta) alto = meio;
    else baixo = meio;
  }
  return alto;
}

function buscarRendimento(entrada) {
  const semProvento = projetar({ ...entrada, taxa: 0 }, taxasProventos(0, tipoRendimento, entrada.pico), entrada.aporte).at(-1).saldo;
  if (semProvento >= entrada.meta) return 0;

  let baixo = 0;
  let alto = tipoRendimento === "mensal" ? 1 : 12;
  let chegou = projetar({ ...entrada, taxa: alto }, taxasProventos(alto, tipoRendimento, entrada.pico), entrada.aporte).at(-1).saldo;
  let tentativas = 0;
  while (chegou < entrada.meta && tentativas < 40) {
    alto *= 2;
    chegou = projetar({ ...entrada, taxa: alto }, taxasProventos(alto, tipoRendimento, entrada.pico), entrada.aporte).at(-1).saldo;
    tentativas += 1;
  }
  if (chegou < entrada.meta) return null;

  for (let i = 0; i < 50; i += 1) {
    const meio = (baixo + alto) / 2;
    const saldo = projetar({ ...entrada, taxa: meio }, taxasProventos(meio, tipoRendimento, entrada.pico), entrada.aporte).at(-1).saldo;
    if (saldo >= entrada.meta) alto = meio;
    else baixo = meio;
  }
  return alto;
}

function mostrarResultado(entrada, aporte, serie) {
  const fim = serie.at(-1);
  $("resultado").hidden = false;
  $("grafico-bloco").hidden = false;
  $("tabela-bloco").hidden = false;
  $("total-aportado").textContent = reais(fim.aportado);
  $("total-valorizacao").textContent = reais(fim.valorizado);
  $("total-valorizacao").classList.toggle("alta", fim.valorizado > 0);
  $("total-valorizacao").classList.toggle("baixa", fim.valorizado < 0);
  $("total-proventos").textContent = reais(fim.proventos);
  $("resumo-inicial").textContent = reais(entrada.inicial);
  $("resumo-prazo").textContent = textoPrazo(entrada.meses);
  const ativos = fim.saldoSem + fim.saldoCom;
  const parteSemFim = ativos > 0 ? fim.saldoSem / ativos : (fim.parteSem || 0);
  $("saldo-sem").textContent = `${reais(fim.saldoSem)} · ${percentual(parteSemFim * 100)}`;
  $("saldo-com").textContent = `${reais(fim.saldoCom)} · ${percentual((1 - parteSemFim) * 100)}`;
  $("rotulo-caixa").textContent = reinvestir ? "Proventos reinvestidos" : "Proventos em caixa";
  $("saldo-caixa").textContent = reais(reinvestir ? fim.proventos : fim.caixa);

  if (modo === "projetar") {
    $("destaque-rotulo").textContent = "Patrimônio final";
    $("destaque-valor").textContent = reais(fim.saldo);
    $("destaque-texto").textContent = `Em ${textoPrazo(entrada.meses)}, o saldo chega a ${reais(fim.saldo)}. A valorização foi ${reais(fim.valorizado)} e os dividendos e JCP somaram ${reais(fim.proventos)}.`;
  } else if (modo === "aporte") {
    $("destaque-rotulo").textContent = frequencia === "mensal" ? "Aporte necessário por mês" : "Aporte necessário por ano";
    $("destaque-valor").textContent = reais(aporte);
    $("destaque-texto").textContent = aporte === 0
      ? `O valor inicial, a valorização e os proventos já alcançam a meta de ${reais(entrada.meta)} sem depósito extra.`
      : `Para chegar a ${reais(entrada.meta)} em ${textoPrazo(entrada.meses)}, deposite ${reais(aporte)} ${frequencia === "mensal" ? "em cada mês marcado" : "uma vez por ano"}. O saldo projetado fica em ${reais(fim.saldo)}.`;
  } else {
    const unidade = tipoRendimento === "mensal" ? "ao mês" : "ao ano";
    $("destaque-rotulo").textContent = `Proventos necessários ${unidade}`;
    $("destaque-valor").textContent = percentual(entrada.taxa);
    $("destaque-texto").textContent = entrada.taxa === 0
      ? `A valorização e os aportes já alcançam a meta de ${reais(entrada.meta)} mesmo sem dividendos.`
      : `Para chegar a ${reais(entrada.meta)} em ${textoPrazo(entrada.meses)}, a parte com proventos precisa pagar ${percentual(entrada.taxa)} ${unidade} em dividendos ou JCP. O saldo projetado fica em ${reais(fim.saldo)}.`;
  }
  mostrarComparacao(fim);
}

function mostrarComparacao(fim) {
  const cdi = indices?.cdi_anual_percentual;
  const inflacao = indices?.inflacao_media_anual_percentual;
  $("rotulo-cdi").textContent = cdi == null ? "Mesmo aporte no CDI" : `Mesmo aporte no CDI de ${percentual(cdi)}`;
  $("saldo-cdi").textContent = reais(fim.cdi);
  if (fim.cdi == null) $("diferenca-cdi").textContent = "—";
  else {
    const diferenca = fim.saldo - fim.cdi;
    $("diferenca-cdi").textContent = `${diferenca > 0 ? "+" : ""}${reais(diferenca)}`;
    $("diferenca-cdi").classList.toggle("alta", diferenca > 0);
    $("diferenca-cdi").classList.toggle("baixa", diferenca < 0);
  }
  $("inflacao-media").textContent = percentual(inflacao);
  $("valor-hoje").textContent = reais(fim.hoje);

  const partes = [];
  if (cdi != null) {
    partes.push(`O CDI usado é o de ${indices.cdi_data || "agora"}, ${percentual(cdi)} ao ano, mantido até o fim do prazo.`);
  }
  if (inflacao != null && fim.hoje != null) {
    const anos = (indices.inflacao_anos || []).map((item) => item.ano);
    const faixa = anos.length ? ` de ${anos[0]} a ${anos[anos.length - 1]}` : "";
    partes.push(`A inflação média${faixa} foi ${percentual(inflacao)} ao ano. Com essa média, ${reais(fim.saldo)} no fim do prazo equivalem a ${reais(fim.hoje)} de hoje.`);
    if (fim.cdiHoje != null) partes.push(`No CDI, o saldo de ${reais(fim.cdi)} equivaleria a ${reais(fim.cdiHoje)} de hoje.`);
  }
  if (!partes.length) {
    partes.push(indicesFalhou
      ? "O CDI e a inflação não carregaram agora. A simulação continua sem essa comparação."
      : "Carregando o CDI e a inflação média dos últimos anos.");
  }
  $("comparacao-nota").textContent = partes.join(" ");
}

function desenharTaxas(taxas) {
  const caixa = $("taxas-meses");
  caixa.replaceChildren();
  if (!taxas.length) return;
  taxas.forEach((taxa, indice) => {
    const item = document.createElement("span");
    item.className = mesesPico[indice] && tipoRendimento === "picos" ? "taxa-mes pico" : "taxa-mes";
    const nome = document.createElement("small");
    nome.textContent = MESES[indice];
    const valor = document.createElement("strong");
    valor.textContent = percentual(taxa * 100);
    item.append(nome, valor);
    caixa.appendChild(item);
  });
}

function desenharGrafico(serie) {
  const svg = $("grafico-sim");
  const largura = Math.max(svg.clientWidth || svg.parentElement.clientWidth || 640, 320);
  const altura = svg.clientHeight || 340;
  const margem = { esquerda: 72, direita: 18, topo: 18, base: 32 };
  const ns = "http://www.w3.org/2000/svg";
  pontosDesenhados = [];
  svg.setAttribute("viewBox", `0 0 ${largura} ${altura}`);
  svg.replaceChildren();

  if (serie.length < 2) return;

  const valores = serie.flatMap((ponto) => [ponto.saldo, ponto.aportado, ponto.cdi, ponto.hoje, ponto.oposto].filter((valor) => valor != null));
  let minimo = Math.min(...valores, 0);
  let maximo = Math.max(...valores);
  const folga = (maximo - minimo) * 0.12 || Math.max(maximo * 0.04, 1);
  maximo += folga;
  const internoLargura = largura - margem.esquerda - margem.direita;
  const internoAltura = altura - margem.topo - margem.base;
  const xDe = (indice) => margem.esquerda + (indice / (serie.length - 1)) * internoLargura;
  const yDe = (valor) => margem.topo + (1 - (valor - minimo) / (maximo - minimo)) * internoAltura;

  const defs = document.createElementNS(ns, "defs");
  const gradiente = document.createElementNS(ns, "linearGradient");
  gradiente.id = "area-sim";
  gradiente.setAttribute("x1", "0");
  gradiente.setAttribute("y1", "0");
  gradiente.setAttribute("x2", "0");
  gradiente.setAttribute("y2", "1");
  for (const [offset, opacity] of [["0%", "0.35"], ["100%", "0.02"]]) {
    const stop = document.createElementNS(ns, "stop");
    stop.setAttribute("offset", offset);
    stop.setAttribute("stop-color", "#2fbe78");
    stop.setAttribute("stop-opacity", opacity);
    gradiente.appendChild(stop);
  }
  defs.appendChild(gradiente);
  svg.appendChild(defs);

  for (let i = 0; i <= 4; i += 1) {
    const valor = minimo + ((maximo - minimo) * i) / 4;
    const y = yDe(valor);
    const linha = document.createElementNS(ns, "line");
    linha.setAttribute("x1", margem.esquerda);
    linha.setAttribute("x2", largura - margem.direita);
    linha.setAttribute("y1", y);
    linha.setAttribute("y2", y);
    linha.setAttribute("stroke", "#e6ebf1");
    svg.appendChild(linha);
    const rotulo = document.createElementNS(ns, "text");
    rotulo.setAttribute("x", 4);
    rotulo.setAttribute("y", y + 4);
    rotulo.setAttribute("fill", "#8b93a1");
    rotulo.setAttribute("font-size", "11");
    rotulo.textContent = reaisCurto(valor);
    svg.appendChild(rotulo);
  }

  const caminho = (chave) => serie
    .map((ponto, indice) => (ponto[chave] == null ? null : `${indice === 0 ? "M" : "L"}${xDe(indice).toFixed(1)} ${yDe(ponto[chave]).toFixed(1)}`))
    .filter(Boolean)
    .join(" ");
  const areaPath = `${caminho("saldo")} L${xDe(serie.length - 1).toFixed(1)} ${altura - margem.base} L${xDe(0).toFixed(1)} ${altura - margem.base} Z`;
  const area = document.createElementNS(ns, "path");
  area.setAttribute("d", areaPath);
  area.setAttribute("fill", "url(#area-sim)");
  svg.appendChild(area);

  const aportes = document.createElementNS(ns, "path");
  aportes.setAttribute("d", caminho("aportado"));
  aportes.setAttribute("fill", "none");
  aportes.setAttribute("stroke", "#8b93a1");
  aportes.setAttribute("stroke-width", "2");
  aportes.setAttribute("stroke-dasharray", "5 5");
  svg.appendChild(aportes);

  if (serie.some((ponto) => ponto.cdi != null)) {
    const cdi = document.createElementNS(ns, "path");
    cdi.setAttribute("d", caminho("cdi"));
    cdi.setAttribute("fill", "none");
    cdi.setAttribute("stroke", "#2f6fed");
    cdi.setAttribute("stroke-width", "2.2");
    cdi.setAttribute("stroke-linejoin", "round");
    svg.appendChild(cdi);
  }

  if (serie.some((ponto) => ponto.hoje != null)) {
    const hoje = document.createElementNS(ns, "path");
    hoje.setAttribute("d", caminho("hoje"));
    hoje.setAttribute("fill", "none");
    hoje.setAttribute("stroke", "#7c5cbf");
    hoje.setAttribute("stroke-width", "2");
    hoje.setAttribute("stroke-dasharray", "2 4");
    svg.appendChild(hoje);
  }

  if (serie.some((ponto) => ponto.oposto != null)) {
    const oposto = document.createElementNS(ns, "path");
    oposto.setAttribute("d", caminho("oposto"));
    oposto.setAttribute("fill", "none");
    oposto.setAttribute("stroke", "#c45c26");
    oposto.setAttribute("stroke-width", "2.2");
    oposto.setAttribute("stroke-linejoin", "round");
    svg.appendChild(oposto);
  }

  const traco = document.createElementNS(ns, "path");
  traco.setAttribute("d", caminho("saldo"));
  traco.setAttribute("fill", "none");
  traco.setAttribute("stroke", "#2fbe78");
  traco.setAttribute("stroke-width", "2.4");
  traco.setAttribute("stroke-linejoin", "round");
  traco.setAttribute("stroke-linecap", "round");
  svg.appendChild(traco);

  serie.forEach((ponto, indice) => {
    pontosDesenhados.push({ x: xDe(indice), y: yDe(ponto.saldo), ponto });
    if (ponto.pico) {
      const marca = document.createElementNS(ns, "circle");
      marca.setAttribute("cx", xDe(indice));
      marca.setAttribute("cy", yDe(ponto.saldo));
      marca.setAttribute("r", "3.2");
      marca.setAttribute("fill", "#14915a");
      svg.appendChild(marca);
    }
  });

  const marcas = [0, 0.5, 1].map((parte) => Math.round(parte * (serie.length - 1)));
  marcas.forEach((indice, ordem) => {
    const rotulo = document.createElementNS(ns, "text");
    rotulo.setAttribute("x", xDe(indice));
    rotulo.setAttribute("y", altura - 8);
    rotulo.setAttribute("fill", "#8b93a1");
    rotulo.setAttribute("font-size", "11");
    rotulo.setAttribute("text-anchor", ordem === 0 ? "start" : ordem === marcas.length - 1 ? "end" : "middle");
    rotulo.textContent = serie[indice].mes === 0 ? "Início" : serie[indice].nome;
    svg.appendChild(rotulo);
  });
}

function mostrarDica(evento) {
  if (!pontosDesenhados.length) return;
  const svg = $("grafico-sim");
  const dica = $("dica-sim");
  const retangulo = svg.getBoundingClientRect();
  const escala = (svg.viewBox.baseVal.width || retangulo.width) / retangulo.width;
  const x = (evento.clientX - retangulo.left) * escala;
  let perto = pontosDesenhados[0];
  for (const ponto of pontosDesenhados) {
    if (Math.abs(ponto.x - x) < Math.abs(perto.x - x)) perto = ponto;
  }
  const caixa = svg.parentElement.getBoundingClientRect();
  dica.hidden = false;
  dica.style.left = `${(perto.x / (svg.viewBox.baseVal.width || 1)) * caixa.width}px`;
  dica.style.top = `${(perto.y / (svg.viewBox.baseVal.height || 1)) * caixa.height}px`;
  dica.replaceChildren();
  const titulo = document.createElement("strong");
  titulo.textContent = perto.ponto.nome;
  dica.append(
    titulo,
    document.createElement("br"),
    `Saldo ${reais(perto.ponto.saldo)}`,
    document.createElement("br"),
    `Valorização ${reais(perto.ponto.valorizacao)}`,
    document.createElement("br"),
    `Dividendos e JCP ${reais(perto.ponto.provento)}`,
    document.createElement("br"),
    `Aportado ${reais(perto.ponto.aportado)}`,
  );
  if (perto.ponto.cdi != null) {
    dica.append(document.createElement("br"), `No CDI ${reais(perto.ponto.cdi)}`);
  }
  if (perto.ponto.hoje != null) {
    dica.append(document.createElement("br"), `Hoje ${reais(perto.ponto.hoje)}`);
  }
  if (perto.ponto.oposto != null) {
    dica.append(document.createElement("br"), `${reinvestir ? "Sem reinvestir" : "Se reinvestisse"} ${reais(perto.ponto.oposto)}`);
  }
}

function atualizarLegendaOposto(serie) {
  const fim = serie.at(-1);
  const rotulo = reinvestir ? "Sem reinvestir" : "Se reinvestisse";
  $("legenda-oposto").textContent = rotulo;
  if (fim?.oposto == null) return;
  const diferenca = fim.oposto - fim.saldo;
  const sentido = diferenca >= 0 ? "a mais" : "a menos";
  $("grafico-ajuda").textContent = reinvestir
    ? `A linha verde é o saldo com proventos reinvestidos. A laranja mostra o mesmo caminho sem reinvestir: ${reais(fim.oposto)}, ${reais(Math.abs(diferenca))} ${sentido}. A azul é o CDI, a cinza é o que você colocou e a roxa é o dinheiro de hoje.`
    : `A linha verde é o saldo sem reinvestir os proventos. A laranja mostra quanto teria rendido se reinvestisse: ${reais(fim.oposto)}, ${reais(Math.abs(diferenca))} ${sentido}. A azul é o CDI, a cinza é o que você colocou e a roxa é o dinheiro de hoje.`;
}

function desenharTabela(serie) {
  if (!serie.length) return;
  const tabela = $("tabela-sim");
  const thead = tabela.querySelector("thead");
  const tbody = tabela.querySelector("tbody");
  thead.replaceChildren();
  tbody.replaceChildren();

  if (visaoTabela === "anos") {
    $("paginas-sim").hidden = true;
    montarCabeca(thead, ["Ano", "Aportes", "Valorização", "Dividendos e JCP", "Patrimônio"]);
    const anos = agruparAnos(serie);
    for (const ano of anos) {
      const linha = document.createElement("tr");
      const titulo = document.createElement("th");
      titulo.textContent = `Ano ${ano.ano}`;
      linha.appendChild(titulo);
      for (const valor of [ano.aporte, ano.valorizacao, ano.proventos, ano.saldo]) {
        const celula = document.createElement("td");
        celula.textContent = reais(valor);
        linha.appendChild(celula);
      }
      tbody.appendChild(linha);
    }
    return;
  }

  const meses = serie.slice(1);
  const totalPaginas = Math.max(1, Math.ceil(meses.length / MESES_POR_PAGINA));
  paginaMeses = Math.min(paginaMeses, totalPaginas);
  const inicio = (paginaMeses - 1) * MESES_POR_PAGINA;
  const fatia = meses.slice(inicio, inicio + MESES_POR_PAGINA);
  montarCabeca(thead, ["Mês", "Sem proventos", "Provento", "Aporte", "Valorização", "Dividendos e JCP", "Patrimônio"]);
  for (const ponto of fatia) {
    const linha = document.createElement("tr");
    if (ponto.pico) linha.classList.add("linha-pico");
    const titulo = document.createElement("th");
    titulo.textContent = ponto.nome;
    if (ponto.pico) {
      const nota = document.createElement("small");
      nota.textContent = "Mês de pico";
      titulo.appendChild(nota);
    }
    linha.appendChild(titulo);
    const ativosMes = ponto.saldoSem + ponto.saldoCom;
    const parteSemMes = ativosMes > 0 ? ponto.saldoSem / ativosMes : (ponto.parteSem || 0);
    for (const valor of [percentual(parteSemMes * 100), percentual(ponto.taxa * 100), reais(ponto.aporte), reais(ponto.valorizacao), reais(ponto.provento), reais(ponto.saldo)]) {
      const celula = document.createElement("td");
      celula.textContent = valor;
      linha.appendChild(celula);
    }
    tbody.appendChild(linha);
  }
  montarPaginas(totalPaginas);
}

function montarCabeca(thead, colunas) {
  const linha = document.createElement("tr");
  for (const coluna of colunas) {
    const celula = document.createElement("th");
    celula.textContent = coluna;
    linha.appendChild(celula);
  }
  thead.appendChild(linha);
}

function agruparAnos(serie) {
  const anos = [];
  for (const ponto of serie.slice(1)) {
    let atual = anos[ponto.ano - 1];
    if (!atual) {
      atual = { ano: ponto.ano, aporte: 0, valorizacao: 0, proventos: 0, rendimento: 0, saldo: 0 };
      anos.push(atual);
    }
    atual.aporte += ponto.aporte;
    atual.valorizacao += ponto.valorizacao;
    atual.proventos += ponto.provento;
    atual.rendimento += ponto.rendimento;
    atual.saldo = ponto.saldo;
  }
  return anos;
}

function montarPaginas(total) {
  const nav = $("paginas-sim");
  nav.replaceChildren();
  nav.hidden = total <= 1;
  if (total <= 1) return;
  for (let i = 1; i <= total; i += 1) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.textContent = String(i);
    if (i === paginaMeses) botao.setAttribute("aria-current", "page");
    botao.addEventListener("click", () => {
      paginaMeses = i;
      desenharTabela(ultimaSerie);
    });
    nav.appendChild(botao);
  }
}

function mostrarAviso(texto) {
  $("aviso").hidden = false;
  $("aviso").textContent = texto;
}

function esconderResultado() {
  $("resultado").hidden = true;
  $("grafico-bloco").hidden = true;
  $("graficos-extra").hidden = true;
  $("tabela-bloco").hidden = true;
  ultimaSerie = [];
}

function lerTaxa(texto) {
  const bruto = String(texto ?? "").trim().replace(/\s/g, "");
  if (!bruto) return null;
  const negativo = bruto.startsWith("-");
  const corpo = negativo ? bruto.slice(1) : bruto;
  if (!corpo) return null;
  const valor = lerNumero(corpo);
  if (valor == null) return null;
  return negativo ? -valor : valor;
}

function formatarNumero(valor) {
  return Number(valor).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

function reais(valor) {
  if (valor == null || Number.isNaN(Number(valor))) return "—";
  return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function reaisCurto(valor) {
  const absoluto = Math.abs(valor);
  if (absoluto >= 1e6) return `R$ ${(valor / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (absoluto >= 1e3) return `R$ ${(valor / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} mil`;
  return reais(valor);
}

function percentual(valor) {
  if (valor == null || Number.isNaN(Number(valor))) return "—";
  return `${Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}

function textoPrazo(meses) {
  const anos = Math.floor(meses / 12);
  const resto = meses % 12;
  const partes = [];
  if (anos) partes.push(anos === 1 ? "1 ano" : `${anos} anos`);
  if (resto) partes.push(resto === 1 ? "1 mês" : `${resto} meses`);
  return partes.join(" e ") || "0 meses";
}
