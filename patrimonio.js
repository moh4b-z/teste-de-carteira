const CHAVE_GASTOS = "gastos";
const CHAVE = "patrimonio";
const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const MESES_LONGOS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

const $ = (id) => document.getElementById(id);

let frequencia = "mensal";
let mesesComAporte = Array(12).fill(true);
let preferencias = carregarPreferencias();
let posicoes = [];

const mesAnual = $("mes-anual");
MESES_LONGOS.forEach((nome, indice) => {
  const opcao = document.createElement("option");
  opcao.value = String(indice);
  opcao.textContent = nome;
  if (indice === 11) opcao.selected = true;
  mesAnual.appendChild(opcao);
});
if (preferencias.mesAnual != null) mesAnual.value = String(preferencias.mesAnual);
if (preferencias.anos) $("anos").value = String(preferencias.anos);
if (preferencias.mesesExtra != null) $("meses-extra").value = String(preferencias.mesesExtra);
if (preferencias.aporte != null) $("aporte").value = numeroCampo(preferencias.aporte);
frequencia = preferencias.frequencia || "mensal";
mesesComAporte = preferencias.mesesComAporte?.length === 12 ? preferencias.mesesComAporte : mesesComAporte;

montarMeses();
atualizarCampos();
recarregar();

$("freq-aporte").addEventListener("click", (evento) => {
  const botao = evento.target.closest("button");
  if (!botao) return;
  frequencia = botao.dataset.freq;
  marcarSelecionado($("freq-aporte"), botao);
  atualizarCampos();
  simular();
});

$("meses-aporte").addEventListener("click", (evento) => {
  const botao = evento.target.closest("button");
  if (!botao) return;
  const indice = Number(botao.dataset.mes);
  mesesComAporte[indice] = !mesesComAporte[indice];
  botao.setAttribute("aria-pressed", mesesComAporte[indice] ? "true" : "false");
  simular();
});

for (const id of ["inicial", "anos", "meses-extra", "aporte", "mes-anual"]) {
  $(id).addEventListener("input", simular);
  $(id).addEventListener("change", simular);
}

window.addEventListener("storage", (evento) => {
  if (evento.key === CHAVE_GASTOS) recarregar();
});
window.addEventListener("resize", () => {
  desenharComposicao();
  if (!$("grafico-bloco").hidden) simular();
});

function recarregar() {
  posicoes = montarPosicoes(lerLancamentos());
  if (preferencias.inicial == null) $("inicial").value = numeroCampo(valorDaCarteira());
  else if (!$("inicial").value) $("inicial").value = numeroCampo(preferencias.inicial);
  desenharAtivos();
  desenharComposicao();
  simular();
}

function lerLancamentos() {
  try {
    const bruto = JSON.parse(localStorage.getItem(CHAVE_GASTOS) || "null");
    return Array.isArray(bruto?.carteira?.lancamentos) ? bruto.carteira.lancamentos : [];
  } catch {
    return [];
  }
}

function montarPosicoes(lancamentos) {
  const mapa = new Map();
  const ordenados = [...lancamentos].sort((a, b) => String(a.data || "").localeCompare(String(b.data || "")));
  for (const item of ordenados) {
    const ativo = String(item.ativo || "").trim();
    if (!ativo) continue;
    if (!mapa.has(ativo)) mapa.set(ativo, { ativo, classe: item.classe || "", quantidade: 0, investido: 0, preco: null });
    const posicao = mapa.get(ativo);
    const quantidade = Number(item.quantidade);
    const total = Number(item.total) || 0;
    const preco = Number(item.preco);
    if (Number.isFinite(preco) && preco > 0) posicao.preco = preco;
    if (ehVenda(item.ordem)) {
      posicao.quantidade -= Number.isFinite(quantidade) ? quantidade : 0;
      posicao.investido = Math.max(0, posicao.investido - total);
    } else {
      posicao.quantidade += Number.isFinite(quantidade) ? quantidade : 0;
      posicao.investido += total;
    }
    if (posicao.quantidade < 0) posicao.quantidade = 0;
  }
  return [...mapa.values()].map((posicao) => ({
    ...posicao,
    valor: posicao.quantidade > 0 && posicao.preco ? posicao.quantidade * posicao.preco : posicao.investido,
  })).filter((posicao) => posicao.quantidade > 0 || posicao.investido > 0);
}

function valorDaCarteira() {
  return posicoes.reduce((soma, item) => soma + item.valor, 0);
}

function desenharAtivos() {
  const aviso = $("aviso-ativos");
  const corpo = $("tabela-ativos").querySelector("tbody");
  const cabeca = $("tabela-ativos").querySelector("thead");
  cabeca.replaceChildren();
  corpo.replaceChildren();
  if (!posicoes.length) {
    aviso.textContent = "Nenhum ativo encontrado. Traga os lançamentos na área de Gastos para simular a carteira.";
    $("soma-percentual").textContent = "";
    return;
  }
  aviso.textContent = `${posicoes.length} ativos lidos dos lançamentos. O valor atual usa a quantidade que restou e o último preço informado.`;
  const linha = document.createElement("tr");
  for (const titulo of ["Ativo", "Valor atual", "% na carteira", "Rentabilidade ao ano"]) {
    const celula = document.createElement("th");
    celula.textContent = titulo;
    linha.appendChild(celula);
  }
  cabeca.appendChild(linha);
  const pesos = percentuaisIniciais();
  for (const posicao of posicoes) {
    const salvo = preferencias.ativos?.[posicao.ativo] || {};
    const tr = document.createElement("tr");
    const nome = document.createElement("th");
    nome.textContent = posicao.ativo;
    if (posicao.classe) {
      const nota = document.createElement("small");
      nota.textContent = posicao.classe;
      nome.appendChild(nota);
    }
    const valor = document.createElement("td");
    valor.textContent = reais(posicao.valor);
    const percentual = document.createElement("td");
    const campoPct = document.createElement("input");
    campoPct.inputMode = "decimal";
    campoPct.autocomplete = "off";
    campoPct.dataset.ativo = posicao.ativo;
    campoPct.dataset.campo = "percentual";
    campoPct.value = salvo.percentual == null ? numeroCampo(pesos.get(posicao.ativo) || 0) : numeroCampo(salvo.percentual);
    campoPct.addEventListener("input", simular);
    percentual.appendChild(campoPct);
    const rentabilidade = document.createElement("td");
    const campoTaxa = document.createElement("input");
    campoTaxa.inputMode = "decimal";
    campoTaxa.autocomplete = "off";
    campoTaxa.dataset.ativo = posicao.ativo;
    campoTaxa.dataset.campo = "rentabilidade";
    campoTaxa.placeholder = "0,00";
    campoTaxa.value = salvo.rentabilidade == null ? "" : numeroCampo(salvo.rentabilidade);
    campoTaxa.addEventListener("input", simular);
    rentabilidade.appendChild(campoTaxa);
    tr.append(nome, valor, percentual, rentabilidade);
    corpo.appendChild(tr);
  }
}

function percentuaisIniciais() {
  const total = valorDaCarteira();
  const pesos = new Map();
  if (total <= 0) {
    const parte = posicoes.length ? 100 / posicoes.length : 0;
    for (const item of posicoes) pesos.set(item.ativo, parte);
    return pesos;
  }
  let usado = 0;
  posicoes.forEach((item, indice) => {
    const valor = indice === posicoes.length - 1
      ? Math.max(0, 100 - usado)
      : Math.round((item.valor / total) * 10000) / 100;
    usado += valor;
    pesos.set(item.ativo, valor);
  });
  return pesos;
}

function simular() {
  const entrada = lerEntrada();
  if (entrada.erro) {
    $("aviso").hidden = false;
    $("aviso").textContent = entrada.erro;
    $("resultado").hidden = true;
    $("grafico-bloco").hidden = true;
    $("soma-percentual").textContent = entrada.soma == null ? "" : `Soma das fatias: ${percentual(entrada.soma)}.`;
    desenharComposicao();
    return;
  }
  $("aviso").hidden = true;
  $("soma-percentual").textContent = Math.abs(entrada.soma - 100) < 0.05
    ? `Soma das fatias: ${percentual(entrada.soma)}.`
    : `Soma das fatias: ${percentual(entrada.soma)}. A média usa essas fatias em proporção, como se fechassem 100%.`;
  const serie = projetar(entrada);
  mostrar(entrada, serie);
  desenharGrafico(serie);
  desenharBarrasAnos(serie);
  desenharComposicao();
  salvarPreferencias(entrada);
}

function desenharComposicao() {
  const temAtivos = posicoes.length > 0;
  $("graficos-carteira").hidden = !temAtivos;
  $("grafico-rentabilidade").hidden = !temAtivos;
  if (!temAtivos) return;
  const fatias = [];
  const taxas = [];
  for (const campo of document.querySelectorAll("[data-campo='percentual']")) {
    const fatia = lerNumero(campo.value);
    if (fatia > 0) fatias.push({ nome: campo.dataset.ativo, valor: fatia });
    const taxaCampo = document.querySelector(`[data-campo='rentabilidade'][data-ativo="${css(campo.dataset.ativo)}"]`);
    const taxa = lerNumero(taxaCampo?.value);
    if (taxa > 0) taxas.push({ nome: campo.dataset.ativo, valor: taxa });
  }
  desenharPizza($("pizza-fatias"), $("legenda-fatias"), fatias, percentual);
  desenharPizza($("pizza-atual"), $("legenda-atual"), posicoes.map((item) => ({ nome: item.ativo, valor: item.valor })), reais);
  const caixa = $("barras-rentabilidade").parentElement;
  caixa.style.height = `${Math.max(220, taxas.length * 28 + 24)}px`;
  desenharBarrasHorizontais($("barras-rentabilidade"), taxas, percentual);
}

function desenharBarrasAnos(serie) {
  const anos = [];
  for (const ponto of serie.slice(1)) {
    if (ponto.mes % 12 === 0 || ponto.mes === serie.at(-1).mes) {
      anos.push({
        nome: ponto.mes % 12 === 0 ? String(ponto.mes / 12) : `${Math.floor(ponto.mes / 12)}a ${ponto.mes % 12}m`,
        saldo: ponto.saldo,
        aportado: ponto.aportado,
      });
    }
  }
  desenharBarras($("barras-anos-pat"), {
    rotulos: anos.map((ano) => ano.nome),
    series: [
      { nome: "Valor colocado", cor: "#8b93a1", valores: anos.map((ano) => ano.aportado) },
      { nome: "Patrimônio", cor: "#2fbe78", valores: anos.map((ano) => ano.saldo) },
    ],
    formato: reais,
    eixo: reaisCurto,
  });
}

function reaisCurto(valor) {
  const absoluto = Math.abs(valor);
  if (absoluto >= 1e6) return `R$ ${(valor / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (absoluto >= 1e3) return `R$ ${(valor / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return `R$ ${Math.round(valor).toLocaleString("pt-BR")}`;
}

function lerEntrada() {
  if (!posicoes.length) return { erro: "A simulação espera os ativos da área de Gastos." };
  const inicial = lerNumero($("inicial").value);
  const anos = lerInteiro($("anos").value);
  const mesesExtra = lerInteiro($("meses-extra").value);
  const aporte = lerNumero($("aporte").value);
  if (inicial == null || inicial < 0) return { erro: "Informe um valor inicial válido." };
  if (anos == null || mesesExtra == null || anos < 0 || mesesExtra < 0) return { erro: "Informe um prazo válido." };
  const meses = anos * 12 + mesesExtra;
  if (meses < 1 || meses > 600) return { erro: "O prazo precisa ter de 1 mês a 50 anos." };
  if (aporte == null || aporte < 0) return { erro: "Informe um valor de aporte válido." };
  if (frequencia === "mensal" && mesesComAporte.every((ativo) => !ativo)) return { erro: "Marque pelo menos um mês com depósito." };

  const ativos = [];
  let soma = 0;
  for (const campo of document.querySelectorAll("[data-campo='percentual']")) {
    const ativo = campo.dataset.ativo;
    const taxaCampo = document.querySelector(`[data-campo='rentabilidade'][data-ativo="${css(ativo)}"]`);
    const fatia = lerNumero(campo.value);
    const taxa = lerNumero(taxaCampo?.value);
    if (fatia == null || fatia < 0) return { erro: `Informe a fatia de ${ativo}.`, soma };
    soma += fatia;
    if (fatia > 0 && (taxa == null || taxa < 0)) return { erro: `Informe a rentabilidade prevista de ${ativo}.`, soma };
    if (fatia > 0) ativos.push({ ativo, fatia, taxa: taxa || 0 });
  }
  if (soma <= 0) return { erro: "A soma das fatias precisa ser maior que zero.", soma };
  const media = ativos.reduce((total, item) => total + item.taxa * (item.fatia / soma), 0);
  return {
    inicial,
    meses,
    aporte,
    mesDoAno: Number($("mes-anual").value),
    soma,
    media,
    ativos,
  };
}

function projetar(entrada) {
  const taxa = entrada.media / 100 / 12;
  const serie = [{ mes: 0, nome: "Início", saldo: entrada.inicial, aportado: entrada.inicial }];
  let saldo = entrada.inicial;
  let aportado = entrada.inicial;
  for (let i = 0; i < entrada.meses; i += 1) {
    const rendimento = saldo * taxa;
    saldo += rendimento;
    const deposito = mesTemAporte(i, entrada) ? entrada.aporte : 0;
    saldo += deposito;
    aportado += deposito;
    serie.push({
      mes: i + 1,
      nome: `${MESES[i % 12]} · ano ${Math.floor(i / 12) + 1}`,
      saldo,
      aportado,
    });
  }
  return serie;
}

function mesTemAporte(indice, entrada) {
  if (frequencia === "anual") return indice % 12 === entrada.mesDoAno;
  return mesesComAporte[indice % 12];
}

function mostrar(entrada, serie) {
  const fim = serie.at(-1);
  const rendeu = fim.saldo - fim.aportado;
  $("resultado").hidden = false;
  $("grafico-bloco").hidden = false;
  $("destaque-valor").textContent = reais(fim.saldo);
  $("destaque-texto").textContent = `Em ${textoPrazo(entrada.meses)}, com a rentabilidade média de ${percentual(entrada.media)} ao ano, o saldo chega a ${reais(fim.saldo)}.`;
  $("media-rentabilidade").textContent = percentual(entrada.media);
  $("total-aportado").textContent = reais(fim.aportado);
  $("total-rendeu").textContent = reais(rendeu);
  $("resumo-prazo").textContent = textoPrazo(entrada.meses);
  $("ajuda-inicial").textContent = `A carteira lida hoje vale ${reais(valorDaCarteira())}.`;
}

function desenharGrafico(serie) {
  const svg = $("grafico-pat");
  const largura = Math.max(svg.clientWidth || 640, 320);
  const altura = svg.clientHeight || 340;
  const margem = { esquerda: 72, direita: 18, topo: 18, base: 32 };
  const ns = "http://www.w3.org/2000/svg";
  svg.setAttribute("viewBox", `0 0 ${largura} ${altura}`);
  svg.replaceChildren();
  const valores = serie.flatMap((ponto) => [ponto.saldo, ponto.aportado]);
  const maximo = Math.max(...valores) * 1.08 || 1;
  const xDe = (indice) => margem.esquerda + (indice / (serie.length - 1)) * (largura - margem.esquerda - margem.direita);
  const yDe = (valor) => margem.topo + (1 - valor / maximo) * (altura - margem.topo - margem.base);
  const caminho = (chave) => serie.map((ponto, indice) => `${indice ? "L" : "M"}${xDe(indice).toFixed(1)} ${yDe(ponto[chave]).toFixed(1)}`).join(" ");
  const area = document.createElementNS(ns, "path");
  area.setAttribute("d", `${caminho("saldo")} L${xDe(serie.length - 1).toFixed(1)} ${altura - margem.base} L${xDe(0).toFixed(1)} ${altura - margem.base} Z`);
  area.setAttribute("fill", "rgba(47,190,120,0.18)");
  const aportes = document.createElementNS(ns, "path");
  aportes.setAttribute("d", caminho("aportado"));
  aportes.setAttribute("fill", "none");
  aportes.setAttribute("stroke", "#8b93a1");
  aportes.setAttribute("stroke-width", "2");
  aportes.setAttribute("stroke-dasharray", "5 5");
  const saldo = document.createElementNS(ns, "path");
  saldo.setAttribute("d", caminho("saldo"));
  saldo.setAttribute("fill", "none");
  saldo.setAttribute("stroke", "#2fbe78");
  saldo.setAttribute("stroke-width", "2.4");
  svg.append(area, aportes, saldo);
}

function salvarPreferencias(entrada) {
  const ativos = {};
  for (const campo of document.querySelectorAll("[data-campo='percentual']")) {
    const taxa = document.querySelector(`[data-campo='rentabilidade'][data-ativo="${css(campo.dataset.ativo)}"]`);
    ativos[campo.dataset.ativo] = {
      percentual: lerNumero(campo.value),
      rentabilidade: lerNumero(taxa?.value),
    };
  }
  preferencias = {
    anos: lerInteiro($("anos").value),
    mesesExtra: lerInteiro($("meses-extra").value),
    aporte: lerNumero($("aporte").value),
    inicial: lerNumero($("inicial").value),
    frequencia,
    mesAnual: Number($("mes-anual").value),
    mesesComAporte,
    ativos,
  };
  localStorage.setItem(CHAVE, JSON.stringify(preferencias));
}

function carregarPreferencias() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) || "{}") || {};
  } catch {
    return {};
  }
}

function montarMeses() {
  const caixa = $("meses-aporte");
  caixa.replaceChildren();
  MESES.forEach((nome, indice) => {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.dataset.mes = String(indice);
    botao.setAttribute("aria-pressed", mesesComAporte[indice] ? "true" : "false");
    botao.textContent = nome;
    caixa.appendChild(botao);
  });
  marcarSelecionado($("freq-aporte"), $("freq-aporte").querySelector(`[data-freq="${frequencia}"]`));
}

function atualizarCampos() {
  const anual = frequencia === "anual";
  $("bloco-meses-aporte").hidden = anual;
  $("campo-mes-anual").hidden = !anual;
  $("rotulo-aporte").textContent = anual ? "Valor depositado por ano" : "Valor depositado por mês";
}

function marcarSelecionado(grupo, botao) {
  for (const item of grupo.querySelectorAll("button")) item.setAttribute("aria-selected", item === botao ? "true" : "false");
}

function ehVenda(ordem) {
  const texto = String(ordem || "").toLowerCase();
  return texto.includes("venda") || texto.includes("resgate");
}

function css(texto) {
  return String(texto).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function numeroCampo(valor) {
  if (valor == null || Number.isNaN(Number(valor))) return "";
  return Number(valor).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

function reais(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function percentual(valor) {
  return `${Number(valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}

function textoPrazo(meses) {
  const anos = Math.floor(meses / 12);
  const resto = meses % 12;
  const partes = [];
  if (anos) partes.push(anos === 1 ? "1 ano" : `${anos} anos`);
  if (resto) partes.push(resto === 1 ? "1 mês" : `${resto} meses`);
  return partes.join(" e ") || "0 meses";
}
