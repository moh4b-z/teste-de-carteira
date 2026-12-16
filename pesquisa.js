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

const ESCALAS = {
  acao: {
    dy: { min: 0, max: 30, casas: 2 },
    pl: { min: 0, max: 100, casas: 2 },
    pvp: { min: 0, max: 20, casas: 2 },
    liquidez: { min: 0, max: 5e9, log: true },
    mercado: { min: 0, max: 1e12, log: true },
  },
  fii: {
    dy: { min: 0, max: 30, casas: 2 },
    pvp: { min: 0, max: 5, casas: 2 },
    liquidez: { min: 0, max: 2e8, log: true },
    mercado: { min: 0, max: 2e10, log: true },
  },
};

const PASSOS = 1000;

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
    const escala = ESCALAS[classe][id];
    const campo = document.createElement("fieldset");
    campo.className = "filtro";
    const titulo = document.createElement("legend");
    titulo.textContent = rotulo;
    const minimo = entrada(`${id}_min`, "Mínimo");
    const maximo = entrada(`${id}_max`, "Máximo");
    const linha = document.createElement("div");
    linha.className = "filtro-campos";
    linha.append(minimo, separador(), maximo);
    const ajuda = document.createElement("small");
    ajuda.textContent = unidade === "R$"
      ? "Arraste a linha ou digite. Vazio não limita. Valores em reais."
      : "Arraste a linha ou digite. Vazio não limita.";
    campo.append(titulo, regua(id, escala, minimo, maximo), linha, ajuda);
    caixa.appendChild(campo);
  }
}

function regua(id, escala, minimo, maximo) {
  const caixa = document.createElement("div");
  caixa.className = "regua";
  const trilho = document.createElement("div");
  trilho.className = "regua-trilho";
  const faixa = document.createElement("div");
  faixa.className = "regua-faixa";
  const controleMin = controleRegua(`${id}-regua-min`, "Mínimo", 0);
  const controleMax = controleRegua(`${id}-regua-max`, "Máximo", PASSOS);
  caixa.append(trilho, faixa, controleMin, controleMax);

  const pintar = () => {
    const inicio = Number(controleMin.value) / PASSOS;
    const fim = Number(controleMax.value) / PASSOS;
    faixa.style.left = `calc(9px + (100% - 18px) * ${inicio})`;
    faixa.style.width = `calc((100% - 18px) * ${Math.max(0, fim - inicio)})`;
    controleMin.style.zIndex = Number(controleMin.value) > PASSOS - 30 ? "5" : "3";
    controleMax.style.zIndex = "4";
  };

  const escrever = (controle, campo, noInicio) => {
    const posicao = Number(controle.value);
    campo.value = posicao === (noInicio ? 0 : PASSOS) ? "" : formatarEscala(valorDaPosicao(posicao, escala), escala);
  };

  const mover = (alterado) => {
    if (Number(controleMin.value) > Number(controleMax.value)) {
      if (alterado === controleMin) controleMin.value = controleMax.value;
      else controleMax.value = controleMin.value;
    }
    escrever(controleMin, minimo, true);
    escrever(controleMax, maximo, false);
    pintar();
  };

  const acompanhar = () => {
    controleMin.value = String(posicaoDoValor(lerNumero(minimo.value), escala, true));
    controleMax.value = String(posicaoDoValor(lerNumero(maximo.value), escala, false));
    if (Number(controleMin.value) > Number(controleMax.value)) {
      const troca = controleMin.value;
      controleMin.value = controleMax.value;
      controleMax.value = troca;
    }
    pintar();
  };

  controleMin.addEventListener("input", () => mover(controleMin));
  controleMax.addEventListener("input", () => mover(controleMax));
  minimo.addEventListener("input", acompanhar);
  maximo.addEventListener("input", acompanhar);
  pintar();
  return caixa;
}

function controleRegua(id, rotulo, valor) {
  const campo = document.createElement("input");
  campo.type = "range";
  campo.id = id;
  campo.min = "0";
  campo.max = String(PASSOS);
  campo.step = "1";
  campo.value = String(valor);
  campo.setAttribute("aria-label", rotulo);
  return campo;
}

function valorDaPosicao(posicao, escala) {
  const t = posicao / PASSOS;
  if (escala.log) return arredondarDinheiro(Math.exp(Math.log(1000) + t * (Math.log(escala.max) - Math.log(1000))));
  const casas = escala.casas ?? 2;
  const fator = 10 ** casas;
  return Math.round((escala.min + t * (escala.max - escala.min)) * fator) / fator;
}

function posicaoDoValor(valor, escala, inicio) {
  if (valor == null) return inicio ? 0 : PASSOS;
  if (escala.log) {
    const limitado = Math.min(escala.max, Math.max(1000, valor));
    const t = (Math.log(limitado) - Math.log(1000)) / (Math.log(escala.max) - Math.log(1000));
    return Math.round(Math.min(1, Math.max(0, t)) * PASSOS);
  }
  const t = (valor - escala.min) / (escala.max - escala.min);
  return Math.round(Math.min(1, Math.max(0, t)) * PASSOS);
}

function formatarEscala(valor, escala) {
  if (escala.log) return valor.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
  return valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function arredondarDinheiro(valor) {
  const passos = [1e3, 5e3, 1e4, 5e4, 1e5, 5e5, 1e6, 5e6, 1e7, 5e7, 1e8, 5e8, 1e9, 5e9, 1e10, 5e10, 1e11];
  let passo = passos[0];
  for (const item of passos) if (item <= valor / 25) passo = item;
  return Math.max(passo, Math.round(valor / passo) * passo);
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
  let normalizado = limpo;
  if (limpo.includes(",")) normalizado = limpo.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) normalizado = limpo.replace(/\./g, "");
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
    const salvar = document.createElement("button");
    salvar.type = "button";
    salvar.className = "salvar-linha";
    const marcar = () => {
      const salvo = carteira.tem(item.ticker);
      salvar.textContent = salvo ? "Favorito" : "Favoritar";
      salvar.setAttribute("aria-pressed", salvo ? "true" : "false");
    };
    marcar();
    salvar.addEventListener("click", (evento) => {
      evento.preventDefault();
      if (carteira.tem(item.ticker)) carteira.remover(item.ticker);
      else {
        carteira.salvar({
          ticker: item.ticker,
          nome: item.nome || "",
          classe: classe === "fii" ? "fii" : carteira.classeDe(item.nome, ""),
        });
      }
      marcar();
    });
    td.append(link, salvar);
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
