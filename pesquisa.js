const API = "https://teste-de-carteira-api.onrender.com";

const FILTROS = {
  acao: [
    ["dy", "Dividend yield", "%"],
    ["pl", "P/L", "vezes"],
    ["pvp", "P/VP", "vezes"],
    ["liquidez", "Liquidez média diária", "R$"],
    ["mercado", "Valor de mercado", "R$"],
  ],
  fii: [
    ["dy", "Dividend yield", "%"],
    ["pvp", "P/VP", "vezes"],
    ["liquidez", "Liquidez média diária", "R$"],
    ["mercado", "Valor de mercado", "R$"],
  ],
};

const COLUNAS = [
  ["ticker", "Ativo", ""],
  ["preco", "Preço", ""],
  ["variacao_percentual", "Dia", "variacao"],
  ["dy_percentual", "DY", "dy"],
  ["pl", "P/L", "pl"],
  ["pvp", "P/VP", "pvp"],
  ["liquidez_reais", "Liquidez", "liquidez"],
  ["valor_mercado", "Valor de mercado", "mercado"],
];

const $ = (id) => document.getElementById(id);

let classe = "acao";
let ordem = "liquidez";
let pagina = 1;
let setores = [];
let buscando = false;

$("classes").addEventListener("click", (evento) => {
  const botao = evento.target.closest("button");
  if (!botao) return;
  classe = botao.dataset.classe;
  for (const item of $("classes").querySelectorAll("button")) {
    item.setAttribute("aria-selected", item === botao ? "true" : "false");
  }
  $("filtros-classificacao").hidden = classe === "fii";
  montarFiltros();
  pagina = 1;
  buscar();
});

$("setor").addEventListener("change", () => {
  preencherIndustrias();
});

$("limpar").addEventListener("click", () => {
  $("setor").value = "";
  $("texto").value = "";
  preencherIndustrias();
  montarFiltros();
  ordem = "liquidez";
  pagina = 1;
  buscar();
});

$("buscar-triagem").addEventListener("click", () => {
  pagina = 1;
  buscar();
});

$("texto").addEventListener("keydown", (evento) => {
  if (evento.key === "Enter") {
    evento.preventDefault();
    pagina = 1;
    buscar();
  }
});

async function carregarOpcoes() {
  try {
    const resposta = await fetch(`${API}/triagem/opcoes`);
    if (!resposta.ok) throw new Error("opções indisponíveis");
    const corpo = await resposta.json();
    setores = corpo.setores || [];
    $("pesquisa-nota").textContent = corpo.observacao || "";
    const select = $("setor");
    for (const setor of setores) {
      const opcao = document.createElement("option");
      opcao.value = setor.id;
      opcao.textContent = setor.nome;
      select.appendChild(opcao);
    }
  } catch {
    $("pesquisa-nota").textContent = "Os setores não carregaram. A busca por DY, P/L, P/VP e liquidez continua disponível.";
  }
}

function preencherIndustrias() {
  const select = $("industria");
  const setor = setores.find((item) => item.id === $("setor").value);
  select.replaceChildren();
  const todas = document.createElement("option");
  todas.value = "";
  todas.textContent = "Todos os subsetores";
  select.appendChild(todas);
  select.disabled = !setor;
  for (const industria of setor?.industrias || []) {
    const opcao = document.createElement("option");
    opcao.value = industria.id;
    opcao.textContent = industria.nome;
    select.appendChild(opcao);
  }
}

function montarFiltros() {
  const caixa = $("filtros");
  caixa.replaceChildren();
  for (const [id, rotulo, unidade] of FILTROS[classe]) {
    const campo = document.createElement("fieldset");
    campo.className = "filtro";
    const titulo = document.createElement("legend");
    titulo.textContent = rotulo;
    const linha = document.createElement("div");
    linha.className = "filtro-campos";
    linha.append(entrada(`${id}_min`, "Mínimo"), separador(), entrada(`${id}_max`, "Máximo"));
    const ajuda = document.createElement("small");
    ajuda.textContent = unidade === "R$" ? "Em reais. Vazio significa sem limite." : "Vazio significa sem limite.";
    campo.append(titulo, linha, ajuda);
    caixa.appendChild(campo);
  }
}

function entrada(id, placeholder) {
  const campo = document.createElement("input");
  campo.id = id;
  campo.inputMode = "decimal";
  campo.autocomplete = "off";
  campo.placeholder = placeholder;
  return campo;
}

function separador() {
  const span = document.createElement("span");
  span.textContent = "–";
  return span;
}

function lerNumero(texto) {
  const limpo = String(texto ?? "").trim().replace(/\s/g, "");
  if (!limpo) return null;
  const normalizado = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  const valor = Number(normalizado);
  return Number.isFinite(valor) ? valor : null;
}

function parametros() {
  const busca = new URLSearchParams({ classe, ordem, pagina: String(pagina) });
  const texto = $("texto").value.trim();
  if (texto) busca.set("q", texto);
  if (classe === "acao") {
    if ($("setor").value) busca.set("setor", $("setor").value);
    if ($("industria").value) busca.set("industria", $("industria").value);
  }
  for (const [id] of FILTROS[classe]) {
    const minimo = lerNumero($(id + "_min").value);
    const maximo = lerNumero($(id + "_max").value);
    if (minimo != null) busca.set(`${id}_min`, String(minimo));
    if (maximo != null) busca.set(`${id}_max`, String(maximo));
  }
  return busca;
}

async function buscar() {
  if (buscando) return;
  buscando = true;
  $("buscar-triagem").disabled = true;
  $("buscar-triagem").textContent = "Buscando…";
  $("aviso").hidden = true;
  try {
    const resposta = await fetch(`${API}/triagem?${parametros()}`);
    const corpo = await resposta.json();
    if (!resposta.ok) throw new Error(corpo.detail || "A pesquisa não respondeu.");
    desenhar(corpo);
  } catch (erro) {
    $("aviso").hidden = false;
    $("aviso").textContent = erro.message || "A pesquisa não respondeu.";
  } finally {
    buscando = false;
    $("buscar-triagem").disabled = false;
    $("buscar-triagem").textContent = "Buscar";
  }
}

function desenhar(corpo) {
  $("resultado").hidden = false;
  const linhas = corpo.resultados || [];
  $("resultado-titulo").textContent = classe === "fii" ? "FIIs encontrados" : "Ações encontradas";
  $("resultado-status").textContent = linhas.length
    ? `${linhas.length} nesta página. Clique num código para abrir a cotação.`
    : "Nenhum ativo ficou dentro desses filtros.";
  const cabeca = $("tabela-triagem").querySelector("thead");
  const tabela = $("tabela-triagem").querySelector("tbody");
  cabeca.replaceChildren();
  tabela.replaceChildren();
  const tr = document.createElement("tr");
  for (const [campo, rotulo, ordemColuna] of colunasVisiveis()) {
    const th = document.createElement("th");
    th.textContent = rotulo;
    if (ordemColuna) {
      th.dataset.ordem = ordemColuna;
      if (ordemColuna === ordem) th.classList.add("ordenada");
    }
    tr.appendChild(th);
  }
  cabeca.appendChild(tr);
  for (const item of linhas) {
    const linha = document.createElement("tr");
    for (const [campo] of colunasVisiveis()) linha.appendChild(celula(item, campo));
    tabela.appendChild(linha);
  }
  const nav = $("paginas-triagem");
  nav.replaceChildren();
  if (pagina > 1) nav.appendChild(botaoPagina("Anterior", pagina - 1));
  if (linhas.length >= 40 || corpo.total_fonte > pagina * 150) nav.appendChild(botaoPagina("Próxima", pagina + 1));
}

function colunasVisiveis() {
  return COLUNAS.filter(([campo]) => classe === "acao" || campo !== "pl");
}

function celula(item, campo) {
  const td = document.createElement("td");
  if (campo === "ticker") {
    const link = document.createElement("a");
    link.href = `index.html#${item.ticker}`;
    link.textContent = item.ticker;
    link.title = item.nome || item.ticker;
    td.appendChild(link);
    return td;
  }
  if (campo === "preco") td.textContent = reais(item.preco);
  else if (campo === "variacao_percentual") {
    td.textContent = percentual(item[campo], true);
    if (item[campo] > 0) td.classList.add("alta");
    else if (item[campo] < 0) td.classList.add("baixa");
  } else if (campo === "dy_percentual") td.textContent = percentual(item[campo], false);
  else if (campo === "pl" || campo === "pvp") td.textContent = numero(item[campo]);
  else td.textContent = compacto(item[campo]);
  return td;
}

function botaoPagina(rotulo, destino) {
  const botao = document.createElement("button");
  botao.type = "button";
  botao.textContent = rotulo;
  botao.addEventListener("click", () => {
    pagina = destino;
    buscar();
    $("resultado").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  return botao;
}

$("tabela-triagem").querySelector("thead").addEventListener("click", (evento) => {
  const th = evento.target.closest("th");
  if (!th?.dataset.ordem) return;
  ordem = th.dataset.ordem;
  pagina = 1;
  buscar();
});

function reais(valor) {
  if (valor == null) return "—";
  return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function numero(valor) {
  if (valor == null) return "—";
  return Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function percentual(valor, comSinal) {
  if (valor == null) return "—";
  const texto = Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (comSinal && valor > 0) return `+${texto}%`;
  return `${texto}%`;
}

function compacto(valor) {
  if (valor == null) return "—";
  const absoluto = Math.abs(valor);
  const formato = (divisor, sufixo) => `${(valor / divisor).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ${sufixo}`;
  if (absoluto >= 1e12) return formato(1e12, "tri");
  if (absoluto >= 1e9) return formato(1e9, "bi");
  if (absoluto >= 1e6) return formato(1e6, "mi");
  return Number(valor).toLocaleString("pt-BR", { maximumFractionDigits: 0 });
}

montarFiltros();
carregarOpcoes().finally(buscar);
