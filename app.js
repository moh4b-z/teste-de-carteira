const API = "https://teste-de-carteira-api.onrender.com";
const EXEMPLOS = [6, 8, 10, 12];
const PERIODOS = [
  ["1d", "1D"],
  ["7d", "7D"],
  ["30d", "30D"],
  ["6m", "6M"],
  ["ytd", "YTD"],
  ["1a", "1A"],
  ["5a", "5A"],
  ["10a", "10A"],
];

const $ = (id) => document.getElementById(id);

let dados = null;
let periodoAtivo = "1a";
let dividendoDoAtivo = null;
let pontosDesenhados = [];
let metricaProventos = "dy";
let janelaProventos = "10a";
let paginaProventos = 1;
let barrasDesenhadas = [];

const POPULARES = [
  ["ITSA4", "Itaúsa"],
  ["ITUB4", "Itaú Unibanco"],
  ["PETR4", "Petrobras"],
  ["PETR3", "Petrobras ON"],
  ["VALE3", "Vale"],
  ["BBAS3", "Banco do Brasil"],
  ["BBDC4", "Bradesco"],
  ["WEGE3", "WEG"],
  ["ABEV3", "Ambev"],
  ["B3SA3", "B3"],
  ["TAEE11", "Taesa"],
  ["PRIO3", "PRIO"],
];

const busca = $("busca");
const campoTicker = $("ticker");
const botaoBusca = $("buscar");
const listaSugestoes = $("sugestoes");
let sugestoesAtuais = [];
let sugestaoAtiva = -1;
let buscaSequencia = 0;
let buscaTimer = 0;

busca.addEventListener("submit", (evento) => {
  evento.preventDefault();
  const texto = campoTicker.value.trim();
  const pareceCodigo = /^[A-Za-z0-9]{1,12}(\.[A-Za-z]{1,4})?$/.test(texto);
  const ticker = !pareceCodigo && sugestoesAtuais.length ? sugestoesAtuais[0].ticker : texto;
  fecharSugestoes();
  pesquisar(ticker);
});

campoTicker.addEventListener("input", () => {
  window.clearTimeout(buscaTimer);
  const texto = campoTicker.value;
  mostrarSugestoes(locais(texto));
  if (texto.trim().length < 2) return;
  buscaTimer = window.setTimeout(() => consultarSugestoes(texto), 250);
});

campoTicker.addEventListener("focus", () => {
  if (sugestoesAtuais.length) abrirSugestoes();
  else mostrarSugestoes(locais(campoTicker.value));
});

campoTicker.addEventListener("blur", () => {
  window.setTimeout(fecharSugestoes, 120);
});

campoTicker.addEventListener("keydown", (evento) => {
  if (listaSugestoes.hidden) return;
  if (evento.key === "ArrowDown") {
    evento.preventDefault();
    moverSugestao(1);
  } else if (evento.key === "ArrowUp") {
    evento.preventDefault();
    moverSugestao(-1);
  } else if (evento.key === "Escape") {
    fecharSugestoes();
  } else if (evento.key === "Enter" && sugestoesAtuais.length) {
    evento.preventDefault();
    const item = sugestoesAtuais[sugestaoAtiva >= 0 ? sugestaoAtiva : 0];
    escolherSugestao(item.ticker);
  }
});

listaSugestoes.addEventListener("pointerdown", (evento) => evento.preventDefault());
listaSugestoes.addEventListener("click", (evento) => {
  const botao = evento.target.closest("button");
  if (!botao) return;
  escolherSugestao(botao.dataset.ticker);
});

$("periodos").addEventListener("click", (evento) => {
  const botao = evento.target.closest("button");
  if (!botao || !dados) return;
  periodoAtivo = botao.dataset.periodo;
  desenharPeriodo();
});

$("dividendo").addEventListener("input", atualizarTeto);
$("yield").addEventListener("input", atualizarTeto);
$("exemplos").addEventListener("click", (evento) => {
  const botao = evento.target.closest("button");
  if (!botao) return;
  $("yield").value = botao.dataset.yield.replace(".", ",");
  atualizarTeto();
});

$("grafico").addEventListener("pointermove", mostrarDica);
$("grafico").addEventListener("pointerleave", () => $("dica").hidden = true);
$("metricas-proventos").addEventListener("click", (evento) => {
  const botao = evento.target.closest("button");
  if (!botao || !dados) return;
  metricaProventos = botao.dataset.metrica;
  desenharProventos();
});
$("janelas-proventos").addEventListener("click", (evento) => {
  const botao = evento.target.closest("button");
  if (!botao || !dados) return;
  janelaProventos = botao.dataset.janela;
  desenharProventos();
});
$("paginas-proventos").addEventListener("click", (evento) => {
  const botao = evento.target.closest("button");
  if (!botao || botao.disabled || !dados) return;
  paginaProventos = Number(botao.dataset.pagina);
  preencherTabelaProventos();
});
$("grafico-proventos").addEventListener("pointermove", mostrarDicaProventos);
$("grafico-proventos").addEventListener("pointerleave", () => $("dica-proventos").hidden = true);

function locais(texto) {
  const consulta = texto.trim().toLocaleLowerCase("pt-BR");
  const base = POPULARES.map(([ticker, nome]) => ({ ticker, nome, tipo: "Ação" }));
  if (!consulta) return base.slice(0, 6);
  return base.filter((item) =>
    item.ticker.toLocaleLowerCase("pt-BR").includes(consulta)
    || item.nome.toLocaleLowerCase("pt-BR").includes(consulta)
  ).slice(0, 8);
}

function mostrarSugestoes(itens) {
  sugestoesAtuais = itens;
  sugestaoAtiva = -1;
  listaSugestoes.replaceChildren();
  if (!itens.length) {
    const vazio = document.createElement("li");
    vazio.className = "vazio-sugestao";
    vazio.textContent = "Nenhum ativo encontrado.";
    listaSugestoes.appendChild(vazio);
    abrirSugestoes();
    return;
  }
  itens.forEach((item, indice) => {
    const li = document.createElement("li");
    const botao = document.createElement("button");
    botao.type = "button";
    botao.dataset.ticker = item.ticker;
    botao.setAttribute("role", "option");
    botao.id = `sugestao-${indice}`;
    const codigo = document.createElement("strong");
    codigo.textContent = item.ticker;
    const nome = document.createElement("span");
    nome.textContent = item.nome;
    const tipo = document.createElement("small");
    tipo.textContent = item.tipo || "Ação";
    botao.append(codigo, nome, tipo);
    li.appendChild(botao);
    listaSugestoes.appendChild(li);
  });
  abrirSugestoes();
}

function abrirSugestoes() {
  listaSugestoes.hidden = false;
  campoTicker.setAttribute("aria-expanded", "true");
}

function fecharSugestoes() {
  listaSugestoes.hidden = true;
  campoTicker.setAttribute("aria-expanded", "false");
  campoTicker.removeAttribute("aria-activedescendant");
  sugestaoAtiva = -1;
}

function moverSugestao(passo) {
  if (!sugestoesAtuais.length) return;
  sugestaoAtiva = (sugestaoAtiva + passo + sugestoesAtuais.length) % sugestoesAtuais.length;
  for (const botao of listaSugestoes.querySelectorAll("button")) botao.classList.remove("ativa");
  const botao = listaSugestoes.querySelectorAll("button")[sugestaoAtiva];
  botao.classList.add("ativa");
  campoTicker.setAttribute("aria-activedescendant", botao.id);
  botao.scrollIntoView({ block: "nearest" });
}

function escolherSugestao(ticker) {
  campoTicker.value = ticker;
  fecharSugestoes();
  pesquisar(ticker);
}

async function consultarSugestoes(texto) {
  const consulta = texto.trim();
  const sequencia = ++buscaSequencia;
  try {
    const resposta = await fetch(`${API}/busca?q=${encodeURIComponent(consulta)}`, {
      signal: AbortSignal.timeout(12000),
    });
    if (!resposta.ok) throw new Error("busca indisponível");
    const corpo = await resposta.json();
    if (sequencia !== buscaSequencia || campoTicker.value.trim() !== consulta) return;
    const remotas = Array.isArray(corpo.sugestoes) ? corpo.sugestoes : [];
    mostrarSugestoes(remotas.length ? remotas : locais(consulta));
  } catch {
    if (sequencia === buscaSequencia) mostrarSugestoes(locais(consulta));
  }
}

async function pesquisar(texto) {
  const ticker = texto.trim().toUpperCase();
  if (!/^[A-Z0-9]{1,12}(\.[A-Z]{1,4})?$/.test(ticker)) {
    mostrarAviso("Use o código da B3, por exemplo ITSA4.");
    return;
  }
  campoTicker.value = ticker;
  botaoBusca.disabled = true;
  botaoBusca.textContent = "Buscando…";
  $("aviso").hidden = true;
  $("meus-ativos").hidden = true;
  if (!dados) {
    $("vazio").hidden = true;
    $("painel").hidden = true;
    $("carregando").hidden = false;
    $("carregando-texto").textContent = `Buscando ${ticker}…`;
  }

  try {
    const resposta = await fetch(`${API}/ativos/${encodeURIComponent(ticker)}`, {
      signal: AbortSignal.timeout(90000),
    });
    const corpo = await resposta.json().catch(() => ({}));
    if (!resposta.ok) {
      throw new Error(corpo.detail || "Não encontrei esse ativo.");
    }
    dados = corpo;
    periodoAtivo = corpo.graficos?.["1a"] ? "1a" : "1d";
    history.replaceState(null, "", `#${corpo.ticker}`);
    render();
  } catch (erro) {
    const mensagem = erro.name === "TimeoutError"
      ? "A API demorou demais para responder. Tente de novo em alguns segundos."
      : (erro.message || "Não consegui falar com a API.");
    if (dados) mostrarAviso(mensagem);
    else mostrarErro(mensagem);
  } finally {
    botaoBusca.disabled = false;
    botaoBusca.textContent = "Pesquisar";
    $("carregando").hidden = true;
  }
}

function mostrarErro(mensagem) {
  $("vazio").hidden = false;
  $("painel").hidden = true;
  $("meus-ativos").hidden = carteira.listar().length + suaCarteira.listar().length === 0;
  $("vazio").querySelector("h1").textContent = "Não deu para carregar";
  $("vazio").querySelector("p").textContent = mensagem;
}

function mostrarAviso(mensagem) {
  const aviso = $("aviso");
  aviso.hidden = false;
  aviso.textContent = mensagem;
}

function render() {
  $("vazio").hidden = true;
  $("painel").hidden = false;
  $("meus-ativos").hidden = true;
  document.title = `${dados.ticker} · Teste de Carteira`;
  atualizarBotaoSalvar();

  const cotacao = dados.cotacao;
  $("cotacao-preco").textContent = reais(cotacao.preco);
  pintar($("cotacao-var"), cotacao.variacao_percentual, percentual(cotacao.variacao_percentual, true));

  const ind = dados.indicadores;
  pintar($("var-12m"), ind.variacao_12m_percentual, `${percentual(ind.variacao_12m_percentual, true)} ${seta(ind.variacao_12m_percentual)}`);
  $("pl").textContent = numero(ind.pl);
  $("pvp").textContent = numero(ind.pvp);
  $("dy").textContent = percentual(ind.dy_percentual);

  $("titulo-cotacao").textContent = `Cotação ${dados.ticker}`;
  $("subtitulo-ativo").textContent = dados.nome ? `${dados.nome} · B3` : "";
  $("titulo-rent").textContent = dados.ticker;
  $("preco-periodo").textContent = reais(cotacao.preco);

  montarPeriodos();
  desenharPeriodo();
  montarTabela();
  paginaProventos = 1;
  montarProventos();
  prepararTeto();
  escreverRodape();
  requestAnimationFrame(() => {
    if (!dados) return;
    desenharPeriodo();
    desenharProventos();
  });
}

function montarPeriodos() {
  const caixa = $("periodos");
  caixa.replaceChildren();
  for (const [id, rotulo] of PERIODOS) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.dataset.periodo = id;
    botao.textContent = rotulo;
    botao.setAttribute("role", "tab");
    botao.setAttribute("aria-selected", id === periodoAtivo ? "true" : "false");
    caixa.appendChild(botao);
  }
}

function desenharPeriodo() {
  for (const botao of $("periodos").querySelectorAll("button")) {
    botao.setAttribute("aria-selected", botao.dataset.periodo === periodoAtivo ? "true" : "false");
  }
  const serie = dados.graficos[periodoAtivo];
  pintar($("var-periodo"), serie?.variacao_percentual, percentual(serie?.variacao_percentual, true));
  const simulacao = serie?.simulacao;
  if (!simulacao || simulacao.valor_final == null) {
    $("simulacao").textContent = "Sem histórico suficiente para simular esse período.";
    $("simulacao-nota").textContent = "";
  } else {
    $("simulacao").textContent = "";
    $("simulacao").append(
      document.createTextNode("Se você tivesse investido "),
      negrito(reais(simulacao.valor_inicial)),
      document.createTextNode(` há ${simulacao.periodo}, hoje você teria `),
      negrito(reais(simulacao.valor_final)),
      document.createTextNode("."),
    );
    $("simulacao-nota").textContent = simulacao.considera_reinvestimento_dividendos
      ? "O valor considera o reinvestimento dos dividendos."
      : "Neste período curto, a conta usa a variação do preço negociado.";
  }
  desenharGrafico(serie?.pontos || [], periodoAtivo);
}

function montarTabela() {
  const linhas = dados.rentabilidade || [];
  const cabeca = $("tabela").querySelector("thead");
  const corpo = $("tabela").querySelector("tbody");
  cabeca.replaceChildren();
  corpo.replaceChildren();

  const trCabeca = document.createElement("tr");
  trCabeca.appendChild(document.createElement("th"));
  for (const linha of linhas) {
    const th = document.createElement("th");
    th.textContent = linha.rotulo;
    trCabeca.appendChild(th);
  }
  cabeca.appendChild(trCabeca);

  corpo.append(
    linhaTabela("Rentabilidade", linhas, "nominal_percentual"),
    linhaTabela("Rentabilidade real", linhas, "real_percentual", "Rentabilidade menos a inflação."),
  );
}

function linhaTabela(titulo, linhas, campo, detalhe) {
  const tr = document.createElement("tr");
  const th = document.createElement("th");
  th.textContent = titulo;
  if (detalhe) {
    const small = document.createElement("small");
    small.textContent = detalhe;
    th.appendChild(small);
  }
  tr.appendChild(th);
  for (const linha of linhas) {
    const td = document.createElement("td");
    pintar(td, linha[campo], percentual(linha[campo]));
    tr.appendChild(td);
  }
  return tr;
}

function prepararTeto() {
  const dy = dados.indicadores.dy_percentual;
  const preco = dados.cotacao.preco;
  dividendoDoAtivo = dy == null || preco == null ? null : preco * (dy / 100);
  $("dividendo").value = dividendoDoAtivo == null ? "" : paraCampo(dividendoDoAtivo);
  if (!$("yield").value.trim()) $("yield").value = "10";
  const ajuda = $("dividendo-ajuda");
  ajuda.textContent = dividendoDoAtivo == null
    ? "Este ativo não trouxe dividend yield. Informe o dividendo anual para calcular."
    : `Estimado pela cotação: ${reais(preco)} × ${percentual(dy)} = ${reais(dividendoDoAtivo, 4)} por ação. Você pode trocar, por exemplo para 6.`;
  atualizarTeto();
}

function atualizarTeto() {
  const dividendo = lerNumero($("dividendo").value);
  const yieldDesejado = lerNumero($("yield").value);
  const teto = precoTeto(dividendo, yieldDesejado);
  $("teto-valor").textContent = teto == null ? "—" : reais(teto);
  $("teto-comparacao").textContent = textoComparacao(teto, yieldDesejado);
  const caixa = $("exemplos");
  caixa.replaceChildren();
  for (const taxa of EXEMPLOS) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "exemplo";
    botao.dataset.yield = String(taxa);
    if (yieldDesejado != null && Math.abs(yieldDesejado - taxa) < 0.001) botao.classList.add("ativo");
    const preco = precoTeto(dividendo, taxa);
    const nome = document.createElement("span");
    nome.textContent = `${taxa}% ao ano`;
    const valor = document.createElement("b");
    valor.textContent = preco == null ? "—" : reais(preco);
    botao.append(nome, valor);
    caixa.appendChild(botao);
  }
}

function textoComparacao(teto, yieldDesejado) {
  if (teto == null) return "Informe o dividendo anual e um yield maior que zero.";
  const preco = dados?.cotacao?.preco;
  if (preco == null) return `Comprando a esse preço, o dividendo de ${reais(lerNumero($("dividendo").value))} representa ${percentual(yieldDesejado)} ao ano.`;
  const diferenca = preco - teto;
  if (Math.abs(diferenca) < 0.005) return "A cotação atual está em cima desse preço teto.";
  const lado = diferenca > 0 ? "acima" : "abaixo";
  return `A cotação de ${reais(preco)} está ${reais(Math.abs(diferenca))} ${lado} desse teto.`;
}

function precoTeto(dividendo, yieldPercent) {
  if (dividendo == null || yieldPercent == null || dividendo < 0 || yieldPercent <= 0) return null;
  return dividendo / (yieldPercent / 100);
}

function escreverRodape() {
  const quando = new Date(dados.atualizado_em);
  const hora = Number.isNaN(quando.getTime())
    ? ""
    : ` Atualizado em ${quando.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}.`;
  const defasado = dados.defasado ? " Dado da última consulta que deu certo." : "";
  $("rodape").textContent = `${dados.observacao || ""}${hora}${defasado}`;
}

function desenharGrafico(pontos, periodo) {
  const svg = $("grafico");
  const largura = Math.max(svg.clientWidth || svg.parentElement.clientWidth || 640, 320);
  const altura = svg.clientHeight || 340;
  const margem = { esquerda: 58, direita: 78, topo: 18, base: 32 };
  const amostra = amostrar(pontos, 420);
  pontosDesenhados = [];
  svg.setAttribute("viewBox", `0 0 ${largura} ${altura}`);
  svg.replaceChildren();
  if (amostra.length < 2) {
    const vazio = document.createElementNS("http://www.w3.org/2000/svg", "text");
    vazio.setAttribute("x", largura / 2);
    vazio.setAttribute("y", altura / 2);
    vazio.setAttribute("text-anchor", "middle");
    vazio.setAttribute("fill", "#6d7686");
    vazio.textContent = "Sem pontos para este período.";
    svg.appendChild(vazio);
    return;
  }

  const precos = amostra.map((ponto) => ponto.preco);
  let minimo = Math.min(...precos);
  let maximo = Math.max(...precos);
  const folga = (maximo - minimo) * 0.12 || Math.max(maximo * 0.04, 0.05);
  minimo -= folga;
  maximo += folga;
  const internoLargura = largura - margem.esquerda - margem.direita;
  const internoAltura = altura - margem.topo - margem.base;
  const xDe = (indice) => margem.esquerda + (indice / (amostra.length - 1)) * internoLargura;
  const yDe = (preco) => margem.topo + (1 - (preco - minimo) / (maximo - minimo)) * internoAltura;

  const ns = "http://www.w3.org/2000/svg";
  const defs = document.createElementNS(ns, "defs");
  const gradiente = document.createElementNS(ns, "linearGradient");
  gradiente.id = "area";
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

  const ticks = 4;
  for (let i = 0; i <= ticks; i += 1) {
    const preco = minimo + ((maximo - minimo) * i) / ticks;
    const y = yDe(preco);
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
    rotulo.textContent = reais(preco);
    svg.appendChild(rotulo);
  }

  let linhaPath = "";
  let areaPath = "";
  amostra.forEach((ponto, indice) => {
    const x = xDe(indice);
    const y = yDe(ponto.preco);
    pontosDesenhados.push({ x, y, ponto });
    linhaPath += `${indice === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)} `;
    areaPath += `${indice === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)} `;
  });
  const ultimo = pontosDesenhados[pontosDesenhados.length - 1];
  const primeiro = pontosDesenhados[0];
  areaPath += `L${ultimo.x.toFixed(1)} ${altura - margem.base} L${primeiro.x.toFixed(1)} ${altura - margem.base} Z`;

  const area = document.createElementNS(ns, "path");
  area.setAttribute("d", areaPath);
  area.setAttribute("fill", "url(#area)");
  svg.appendChild(area);
  const traco = document.createElementNS(ns, "path");
  traco.setAttribute("d", linhaPath);
  traco.setAttribute("fill", "none");
  traco.setAttribute("stroke", "#2fbe78");
  traco.setAttribute("stroke-width", "2.4");
  traco.setAttribute("stroke-linejoin", "round");
  traco.setAttribute("stroke-linecap", "round");
  svg.appendChild(traco);

  const datas = [0, 0.33, 0.66, 1].map((parte) => amostra[Math.round(parte * (amostra.length - 1))]);
  const vistos = new Set();
  datas.forEach((ponto, indice) => {
    const posicao = amostra.indexOf(ponto);
    if (vistos.has(posicao)) return;
    vistos.add(posicao);
    const rotulo = document.createElementNS(ns, "text");
    rotulo.setAttribute("x", xDe(posicao));
    rotulo.setAttribute("y", altura - 8);
    rotulo.setAttribute("fill", "#8b93a1");
    rotulo.setAttribute("font-size", "11");
    rotulo.setAttribute("text-anchor", indice === 0 ? "start" : indice === datas.length - 1 ? "end" : "middle");
    rotulo.textContent = formatarEixo(ponto.data, periodo);
    svg.appendChild(rotulo);
  });

  const circulo = document.createElementNS(ns, "circle");
  circulo.setAttribute("cx", ultimo.x);
  circulo.setAttribute("cy", ultimo.y);
  circulo.setAttribute("r", "5");
  circulo.setAttribute("fill", "#14915a");
  circulo.setAttribute("stroke", "white");
  circulo.setAttribute("stroke-width", "2");
  svg.appendChild(circulo);

  const etiqueta = reais(amostra[amostra.length - 1].preco);
  const etiquetaLargura = etiqueta.length * 7.2 + 16;
  const etiquetaX = Math.min(ultimo.x + 10, largura - etiquetaLargura - 6);
  const etiquetaY = Math.max(ultimo.y - 14, 8);
  const pilula = document.createElementNS(ns, "rect");
  pilula.setAttribute("x", etiquetaX);
  pilula.setAttribute("y", etiquetaY);
  pilula.setAttribute("width", etiquetaLargura);
  pilula.setAttribute("height", "22");
  pilula.setAttribute("rx", "11");
  pilula.setAttribute("fill", "#14915a");
  svg.appendChild(pilula);
  const textoEtiqueta = document.createElementNS(ns, "text");
  textoEtiqueta.setAttribute("x", etiquetaX + etiquetaLargura / 2);
  textoEtiqueta.setAttribute("y", etiquetaY + 15);
  textoEtiqueta.setAttribute("text-anchor", "middle");
  textoEtiqueta.setAttribute("fill", "white");
  textoEtiqueta.setAttribute("font-size", "11");
  textoEtiqueta.setAttribute("font-weight", "700");
  textoEtiqueta.textContent = etiqueta;
  svg.appendChild(textoEtiqueta);
}

function mostrarDica(evento) {
  if (!pontosDesenhados.length) return;
  const svg = $("grafico");
  const retangulo = svg.getBoundingClientRect();
  const escala = (svg.viewBox.baseVal.width || retangulo.width) / retangulo.width;
  const x = (evento.clientX - retangulo.left) * escala;
  let perto = pontosDesenhados[0];
  for (const ponto of pontosDesenhados) {
    if (Math.abs(ponto.x - x) < Math.abs(perto.x - x)) perto = ponto;
  }
  const dica = $("dica");
  dica.hidden = false;
  dica.textContent = `${formatarEixo(perto.ponto.data, periodoAtivo)} · ${reais(perto.ponto.preco)}`;
  const caixa = svg.parentElement.getBoundingClientRect();
  dica.style.left = `${((perto.x / (svg.viewBox.baseVal.width || 1)) * caixa.width)}px`;
  dica.style.top = `${((perto.y / (svg.viewBox.baseVal.height || 1)) * caixa.height)}px`;
}

function amostrar(pontos, maximo) {
  if (!pontos || pontos.length <= maximo) return pontos || [];
  const passo = (pontos.length - 1) / (maximo - 1);
  const saida = [];
  for (let i = 0; i < maximo; i += 1) saida.push(pontos[Math.round(i * passo)]);
  return saida;
}

function formatarEixo(texto, periodo) {
  const data = parseData(texto);
  if (Number.isNaN(data.getTime())) return texto;
  const hora = periodo === "1d" || periodo === "7d";
  if (periodo === "1d") {
    return data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }
  const dia = data.toLocaleDateString("pt-BR", hora
    ? { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }
    : { day: "2-digit", month: "2-digit", year: "2-digit" });
  return dia;
}

function parseData(texto) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
    const [ano, mes, dia] = texto.split("-").map(Number);
    return new Date(ano, mes - 1, dia);
  }
  return new Date(texto);
}

function reais(valor, casas) {
  if (valor == null || Number.isNaN(Number(valor))) return "—";
  const digitos = casas ?? (Math.abs(valor) > 0 && Math.abs(valor) < 1 ? 4 : 2);
  return Number(valor).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: digitos,
    maximumFractionDigits: digitos,
  });
}

function numero(valor) {
  if (valor == null || Number.isNaN(Number(valor))) return "—";
  return Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function percentual(valor, comSinal) {
  if (valor == null || Number.isNaN(Number(valor))) return "—";
  const texto = Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (comSinal && valor > 0) return `+${texto}%`;
  return `${texto}%`;
}

function seta(valor) {
  if (valor == null || valor === 0) return "";
  return valor > 0 ? "↑" : "↓";
}

function pintar(elemento, valor, texto) {
  elemento.textContent = texto;
  elemento.classList.remove("alta", "baixa");
  if (valor == null || valor === 0) return;
  elemento.classList.add(valor > 0 ? "alta" : "baixa");
}

function negrito(texto) {
  const strong = document.createElement("strong");
  strong.textContent = texto;
  return strong;
}

function paraCampo(valor) {
  const casas = Math.abs(valor) >= 1 ? 2 : 4;
  return Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

function lerNumero(texto) {
  const limpo = String(texto ?? "").trim().replace(/\s/g, "");
  if (!limpo) return null;
  const normalizado = limpo.includes(",")
    ? limpo.replace(/\./g, "").replace(",", ".")
    : limpo;
  const valor = Number(normalizado);
  return Number.isFinite(valor) ? valor : null;
}

const JANELAS_PROVENTOS = [["5a", "5A"], ["10a", "10A"], ["max", "Máx"]];
const METRICAS_PROVENTOS = [["dy", "Dividend yield"], ["proventos", "Proventos"]];
const POR_PAGINA = 10;

function montarProventos() {
  const bloco = dados.proventos || { pagamentos: [], anos: [], ultimos_12m: {} };
  $("titulo-proventos").textContent = `Histórico de proventos — ${dados.ticker}`;
  $("proventos-fonte").textContent = bloco.fonte ? `Pagamentos: ${bloco.fonte}` : "";
  $("dy-atual").textContent = percentual(bloco.dy_atual_percentual);
  $("dy-medio").textContent = percentual(bloco.dy_medio_5a_percentual);
  $("payout-atual").textContent = percentual(bloco.payout_atual_percentual);
  $("payout-medio").textContent = percentual(bloco.payout_medio_5a_percentual);
  $("proventos-nota").textContent = bloco.pagamentos && bloco.pagamentos.length
    ? "O yield atual é o mesmo do card de DY: proventos dos últimos 12 meses sobre o preço. Cada ano soma os proventos com data-com e divide pelo fechamento do último pregão. JCP e dividendo ficam separados na tabela."
    : "Não encontramos o histórico de proventos deste ativo.";
  preencherEscolha($("metricas-proventos"), METRICAS_PROVENTOS, "metrica", metricaProventos);
  preencherEscolha($("janelas-proventos"), JANELAS_PROVENTOS, "janela", janelaProventos);
  desenharProventos();
  preencherTabelaProventos();
}

function preencherEscolha(caixa, opcoes, campo, ativo) {
  caixa.replaceChildren();
  for (const [id, rotulo] of opcoes) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.dataset[campo] = id;
    botao.textContent = rotulo;
    botao.setAttribute("role", "tab");
    botao.setAttribute("aria-selected", id === ativo ? "true" : "false");
    caixa.appendChild(botao);
  }
}

function serieProventos() {
  const bloco = dados.proventos || { anos: [], ultimos_12m: {} };
  const anos = bloco.anos || [];
  const recorte = janelaProventos === "5a" ? anos.slice(-5) : janelaProventos === "10a" ? anos.slice(-10) : anos;
  const emYield = metricaProventos === "dy";
  const barras = recorte.map((item) => ({
    rotulo: String(item.ano),
    valor: emYield ? item.dy_percentual || 0 : item.proventos || 0,
    texto: emYield ? percentual(item.dy_percentual) : reais(item.proventos, 2),
  }));
  const recente = bloco.ultimos_12m || {};
  if (recente.dy_percentual != null || recente.proventos != null) {
    barras.push({
      rotulo: "Últ. 12M",
      valor: emYield ? recente.dy_percentual || 0 : recente.proventos || 0,
      texto: emYield ? percentual(recente.dy_percentual) : reais(recente.proventos, 2),
    });
  }
  return barras;
}

function desenharProventos() {
  if (!dados || !$("grafico-proventos")) return;
  for (const botao of $("metricas-proventos").querySelectorAll("button")) {
    botao.setAttribute("aria-selected", botao.dataset.metrica === metricaProventos ? "true" : "false");
  }
  for (const botao of $("janelas-proventos").querySelectorAll("button")) {
    botao.setAttribute("aria-selected", botao.dataset.janela === janelaProventos ? "true" : "false");
  }
  const svg = $("grafico-proventos");
  const largura = svg.clientWidth || 640;
  const altura = svg.clientHeight || 280;
  const ns = "http://www.w3.org/2000/svg";
  svg.setAttribute("viewBox", `0 0 ${largura} ${altura}`);
  svg.replaceChildren();
  barrasDesenhadas = [];
  const barras = serieProventos();
  if (!barras.length) return;

  const margem = { esquerda: 52, direita: 12, topo: 16, base: 32 };
  const maximo = Math.max(...barras.map((barra) => barra.valor), 0);
  const topo = maximo === 0 ? 1 : maximo * 1.12;
  const internoLargura = largura - margem.esquerda - margem.direita;
  const yDe = (valor) => margem.topo + (1 - valor / topo) * (altura - margem.topo - margem.base);
  const passo = internoLargura / barras.length;
  const larguraBarra = Math.max(4, Math.min(28, passo * 0.62));

  for (let i = 0; i <= 4; i += 1) {
    const valor = (topo * i) / 4;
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
    rotulo.textContent = metricaProventos === "dy" ? `${Math.round(valor)}%` : reais(valor);
    svg.appendChild(rotulo);
  }

  barras.forEach((barra, indice) => {
    const x = margem.esquerda + indice * passo + (passo - larguraBarra) / 2;
    const y = yDe(Math.max(barra.valor, 0));
    const alturaBarra = Math.max(altura - margem.base - y, barra.valor > 0 ? 2 : 0);
    const retangulo = document.createElementNS(ns, "rect");
    retangulo.setAttribute("x", x);
    retangulo.setAttribute("y", y);
    retangulo.setAttribute("width", larguraBarra);
    retangulo.setAttribute("height", alturaBarra);
    retangulo.setAttribute("rx", "4");
    retangulo.setAttribute("fill", "#1b212b");
    svg.appendChild(retangulo);
    if (barras.length <= 16 || indice % 2 === 0 || indice === barras.length - 1) {
      const texto = document.createElementNS(ns, "text");
      texto.setAttribute("x", x + larguraBarra / 2);
      texto.setAttribute("y", altura - 10);
      texto.setAttribute("text-anchor", "middle");
      texto.setAttribute("fill", "#8b93a1");
      texto.setAttribute("font-size", barras.length > 18 ? "9" : "11");
      texto.textContent = barra.rotulo;
      svg.appendChild(texto);
    }
    barrasDesenhadas.push({ x, largura: larguraBarra, y, barra });
  });
}

function mostrarDicaProventos(evento) {
  if (!barrasDesenhadas.length) return;
  const svg = $("grafico-proventos");
  const retangulo = svg.getBoundingClientRect();
  const escala = (svg.viewBox.baseVal.width || retangulo.width) / retangulo.width;
  const x = (evento.clientX - retangulo.left) * escala;
  const perto = barrasDesenhadas.find((barra) => x >= barra.x && x <= barra.x + barra.largura);
  const dica = $("dica-proventos");
  if (!perto) {
    dica.hidden = true;
    return;
  }
  dica.hidden = false;
  dica.textContent = `${perto.barra.rotulo} · ${perto.barra.texto}`;
  const caixa = svg.parentElement.getBoundingClientRect();
  dica.style.left = `${((perto.x + perto.largura / 2) / (svg.viewBox.baseVal.width || 1)) * caixa.width}px`;
  dica.style.top = `${(perto.y / (svg.viewBox.baseVal.height || 1)) * caixa.height}px`;
}

function preencherTabelaProventos() {
  const corpo = $("tabela-proventos").querySelector("tbody");
  const nav = $("paginas-proventos");
  corpo.replaceChildren();
  nav.replaceChildren();
  const pagamentos = (dados.proventos && dados.proventos.pagamentos) || [];
  $("tabela-proventos").hidden = pagamentos.length === 0;
  if (!pagamentos.length) return;
  const paginas = Math.ceil(pagamentos.length / POR_PAGINA);
  paginaProventos = Math.min(Math.max(paginaProventos, 1), paginas);
  const inicio = (paginaProventos - 1) * POR_PAGINA;
  for (const item of pagamentos.slice(inicio, inicio + POR_PAGINA)) {
    const tr = document.createElement("tr");
    const tipo = document.createElement("td");
    const selo = document.createElement("span");
    selo.className = `tipo ${classeTipo(item.tipo)}`;
    selo.textContent = item.tipo;
    tipo.appendChild(selo);
    const com = document.createElement("td");
    com.textContent = dataCurta(item.data_com);
    const paga = document.createElement("td");
    paga.textContent = dataCurta(item.pagamento);
    const valor = document.createElement("td");
    valor.textContent = valorProvento(item.valor);
    tr.append(tipo, com, paga, valor);
    corpo.appendChild(tr);
  }
  if (paginas < 2) return;
  nav.append(
    botaoPagina("Anterior", paginaProventos - 1, paginaProventos === 1),
    ...numerosPagina(paginas).map((numero) => (numero == null ? rotuloPagina("…") : botaoPagina(String(numero), numero, false, numero === paginaProventos))),
    botaoPagina("Próximo", paginaProventos + 1, paginaProventos === paginas),
  );
}

function numerosPagina(total) {
  if (total <= 7) return Array.from({ length: total }, (_, indice) => indice + 1);
  const candidatos = [1, total, paginaProventos - 1, paginaProventos, paginaProventos + 1]
    .filter((numero, indice, lista) => numero >= 1 && numero <= total && lista.indexOf(numero) === indice)
    .sort((a, b) => a - b);
  const saida = [];
  candidatos.forEach((numero, indice) => {
    if (indice && numero - candidatos[indice - 1] > 1) saida.push(null);
    saida.push(numero);
  });
  return saida;
}

function botaoPagina(rotulo, pagina, desligado, atual) {
  const botao = document.createElement("button");
  botao.type = "button";
  botao.textContent = rotulo;
  botao.dataset.pagina = String(pagina);
  botao.disabled = desligado;
  if (atual) botao.setAttribute("aria-current", "page");
  return botao;
}

function rotuloPagina(texto) {
  const span = document.createElement("span");
  span.textContent = texto;
  span.style.color = "#6d7686";
  return span;
}

function classeTipo(tipo) {
  if (tipo === "JCP") return "tipo-jcp";
  if (tipo === "Dividendo") return "tipo-dividendo";
  return "tipo-rendimento";
}

function dataCurta(iso) {
  if (!iso) return "—";
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}

function valorProvento(valor) {
  if (valor == null || Number.isNaN(Number(valor))) return "—";
  return Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 8 });
}

window.addEventListener("resize", () => {
  if (!dados) return;
  desenharPeriodo();
  desenharProventos();
});

const GRUPOS_CARTEIRA = [
  ["acao", "Ações"],
  ["fii", "FIIs"],
  ["etf", "ETFs"],
  ["crypto", "Criptomoedas"],
  ["renda-fixa", "Renda fixa"],
];

const gruposAbertos = new Set();
let cotacoesCarteira = new Map();
let cotacoesQuando = 0;
let cotacoesPedido = 0;
let notaCarteira = "";
const NOTA_SUA = "Salvo neste navegador. O valor é a cotação atual. A variação é a do dia e a rentabilidade, a de 12 meses.";
const NOTA_FAV = "Salvos em Favoritar, separados da sua carteira.";

$("importar-carteira").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const botao = evento.target.querySelector("button");
  const url = $("url-carteira").value.trim();
  if (!url) {
    mostrarAviso("Cole o link público da carteira no Investidor10.");
    return;
  }
  botao.disabled = true;
  botao.textContent = "Trazendo…";
  $("aviso").hidden = true;
  try {
    const resposta = await fetch(`${API}/carteira/investidor10?url=${encodeURIComponent(url)}`, {
      signal: AbortSignal.timeout(90000),
    });
    const corpo = await resposta.json().catch(() => ({}));
    if (!resposta.ok) throw new Error(corpo.detail || "Não consegui ler essa carteira.");
    const trazidos = [];
    for (const ativo of corpo.ativos || []) {
      const ticker = String(ativo.ticker || "").trim().toUpperCase();
      if (carteira.tem(ticker)) carteira.remover(ticker);
      trazidos.push({
        ticker,
        nome: ativo.nome || "",
        classe: ativo.classe || "acao",
        preco: ativo.preco > 0 ? ativo.preco : null,
      });
    }
    suaCarteira.substituir(trazidos);
    cotacoesQuando = 0;
    await carregarCotacoes();
    notaCarteira = notaCarteira
      ? `${trazidos.length} ativos salvos na sua carteira. ${notaCarteira}`
      : `${trazidos.length} ativos salvos na sua carteira neste navegador.`;
    desenharCarteira();
  } catch (erro) {
    mostrarAviso(erro.message || "Não consegui ler essa carteira.");
  } finally {
    botao.disabled = false;
    botao.textContent = "Trazer ativos";
  }
});

$("salvar-ativo").addEventListener("click", () => {
  if (!dados) return;
  if (carteira.tem(dados.ticker)) carteira.remover(dados.ticker);
  else {
    carteira.salvar({
      ticker: dados.ticker,
      nome: dados.nome || "",
      classe: carteira.classeDe(dados.nome, ""),
    });
  }
  atualizarBotaoSalvar();
});

$("meus-ativos").addEventListener("click", (evento) => {
  const abrir = evento.target.closest("[data-grupo]");
  if (abrir && abrir.tagName === "BUTTON") {
    const id = `${abrir.dataset.lista}:${abrir.dataset.grupo}`;
    if (gruposAbertos.has(id)) gruposAbertos.delete(id);
    else gruposAbertos.add(id);
    desenharCarteira();
    return;
  }
  const remover = evento.target.closest("[data-remover]");
  if (!remover) return;
  const destino = remover.dataset.lista === "favoritos" ? carteira : suaCarteira;
  destino.remover(remover.dataset.remover);
  if (remover.dataset.lista === "favoritos" && dados && dados.ticker === remover.dataset.remover) atualizarBotaoSalvar();
  desenharCarteira();
});

function atualizarBotaoSalvar() {
  const botao = $("salvar-ativo");
  if (!dados) {
    botao.hidden = true;
    return;
  }
  const salvo = carteira.tem(dados.ticker);
  botao.hidden = false;
  botao.textContent = salvo ? "Favorito" : "Favoritar";
  botao.setAttribute("aria-pressed", salvo ? "true" : "false");
}

function mostrarInicio() {
  dados = null;
  document.title = "Teste de Carteira";
  $("painel").hidden = true;
  $("carregando").hidden = true;
  $("aviso").hidden = true;
  $("vazio").querySelector("h1").textContent = "Pesquise um ativo da B3";
  $("vazio").querySelector("p").textContent = "Digite o código ou o nome do ativo. As sugestões aparecem enquanto você escreve. Na cotação, toque em Favoritar para deixar o ativo nesta página.";
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  carregarCotacoes();
}

async function carregarCotacoes() {
  const itens = itensSalvos();
  desenharCarteira();
  if (!itens.length) return;
  if (Date.now() - cotacoesQuando < 60000 && cotacoesCarteira.size) return;
  const pedido = ++cotacoesPedido;
  notaCarteira = "Buscando as cotações salvas…";
  desenharCarteira();
  try {
    const codigos = [...new Set(itens.filter((item) => /^[A-Z]{4}\d{1,2}$/.test(item.ticker)).map((item) => item.ticker))];
    if (!codigos.length) {
      notaCarteira = "";
      desenharCarteira();
      return;
    }
    const resposta = await fetch(`${API}/cotacoes?tickers=${codigos.join(",")}`, {
      signal: AbortSignal.timeout(40000),
    });
    if (!resposta.ok) throw new Error("cotações indisponíveis");
    const corpo = await resposta.json();
    if (pedido !== cotacoesPedido) return;
    cotacoesCarteira = new Map((corpo.cotacoes || []).map((item) => [item.ticker, item]));
    cotacoesQuando = Date.now();
    notaCarteira = "";
  } catch {
    if (pedido !== cotacoesPedido) return;
    notaCarteira = "Os nomes continuam salvos. As cotações não carregaram agora.";
  }
  desenharCarteira();
}

function itensSalvos() {
  const vistos = new Set();
  const itens = [];
  for (const item of [...suaCarteira.listar(), ...carteira.listar()]) {
    if (vistos.has(item.ticker)) continue;
    vistos.add(item.ticker);
    itens.push(item);
  }
  return itens;
}

function desenharCarteira() {
  const sua = suaCarteira.listar();
  const favoritos = carteira.listar();
  const naHome = !dados;
  $("meus-ativos").hidden = !naHome;
  if (naHome) $("vazio").hidden = sua.length + favoritos.length > 0;
  $("carteira-contagem").textContent = sua.length ? `(${sua.length})` : "";
  $("favoritos-contagem").textContent = favoritos.length ? `(${favoritos.length})` : "";
  $("favoritos-bloco").hidden = favoritos.length === 0;
  if (sua.length) $("carteira-nota").textContent = notaCarteira || NOTA_SUA;
  else $("carteira-nota").textContent = notaCarteira && !favoritos.length ? notaCarteira : "";
  $("favoritos-nota").textContent = favoritos.length
    ? (!sua.length && notaCarteira ? notaCarteira : NOTA_FAV)
    : "";
  desenharGrupos($("carteira-grupos"), "sua", sua);
  desenharGrupos($("favoritos-grupos"), "favoritos", favoritos);
}

function desenharGrupos(caixa, lista, itens) {
  caixa.replaceChildren();
  for (const [id, rotulo] of GRUPOS_CARTEIRA) {
    const grupo = itens.filter((item) => (item.classe || "acao") === id);
    if (!grupo.length) continue;
    caixa.appendChild(blocoGrupo(lista, id, rotulo, grupo));
  }
}

function blocoGrupo(lista, id, rotulo, grupo) {
  const chave = `${lista}:${id}`;
  const aberto = gruposAbertos.has(chave);
  const variacao = mediaPonderada(grupo, (item) => cotacoesCarteira.get(item.ticker)?.variacao_percentual, () => 1);
  const rentabilidade = mediaPonderada(grupo, (item) => cotacoesCarteira.get(item.ticker)?.rentabilidade_12m_percentual ?? null, () => 1);

  const secao = document.createElement("section");
  secao.className = aberto ? "grupo aberto" : "grupo";
  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = "grupo-resumo enxuto";
  botao.dataset.lista = lista;
  botao.dataset.grupo = id;
  botao.setAttribute("aria-expanded", aberto ? "true" : "false");
  botao.append(
    nomeGrupo(rotulo),
    metricaGrupo("Ativos", String(grupo.length)),
    metricaGrupo("Variação", percentual(variacao, true), variacao),
    metricaGrupo("Rentabilidade", percentual(rentabilidade, true), rentabilidade),
    setaGrupo(),
  );
  secao.appendChild(botao);
  if (!aberto) return secao;

  const linhas = document.createElement("div");
  linhas.className = "grupo-itens";
  linhas.appendChild(cabecaCarteira());
  for (const item of grupo) linhas.appendChild(linhaAtivo(item, lista));
  secao.appendChild(linhas);
  return secao;
}

function nomeGrupo(rotulo) {
  const caixa = document.createElement("span");
  caixa.className = "grupo-nome";
  const icone = document.createElement("span");
  icone.className = "grupo-icone";
  icone.setAttribute("aria-hidden", "true");
  icone.textContent = rotulo.slice(0, 1);
  const texto = document.createElement("span");
  texto.textContent = rotulo;
  caixa.append(icone, texto);
  return caixa;
}

function metricaGrupo(rotulo, texto, valor) {
  const caixa = document.createElement("span");
  caixa.className = "grupo-metrica";
  const legenda = document.createElement("small");
  legenda.textContent = rotulo;
  const forte = document.createElement("strong");
  if (typeof valor === "number") pintar(forte, valor, texto);
  else forte.textContent = texto;
  caixa.append(legenda, forte);
  return caixa;
}

function setaGrupo() {
  const span = document.createElement("span");
  span.className = "grupo-seta";
  span.setAttribute("aria-hidden", "true");
  span.textContent = "▾";
  return span;
}

function cabecaCarteira() {
  const linha = document.createElement("div");
  linha.className = "ativo-linha enxuta ativo-cabeca";
  for (const texto of ["", "", "Valor atual", "No dia", "12 meses", ""]) {
    const span = document.createElement("span");
    span.textContent = texto;
    linha.appendChild(span);
  }
  return linha;
}

function linhaAtivo(item, lista) {
  const cotacao = cotacoesCarteira.get(item.ticker);
  const linha = document.createElement("div");
  linha.className = "ativo-linha enxuta";
  linha.append(
    linkAtivo(item),
    nomeAtivo(item),
    valorAtual(item),
    variacaoDia(cotacao),
    rentabilidadeCelula(cotacao?.rentabilidade_12m_percentual, "Últimos 12 meses"),
    botaoRemover(item.ticker, lista),
  );
  return linha;
}

function linkAtivo(item) {
  const link = document.createElement("a");
  link.href = `#${item.ticker}`;
  link.textContent = item.ticker;
  return link;
}

function nomeAtivo(item) {
  const nome = document.createElement("span");
  nome.className = "ativo-nome";
  nome.textContent = item.nome || "";
  return nome;
}

function valorAtual(item) {
  const preco = document.createElement("strong");
  preco.textContent = reais(precoAtual(item));
  return preco;
}

function variacaoDia(cotacao) {
  const dia = document.createElement("span");
  pintar(dia, cotacao?.variacao_percentual, percentual(cotacao?.variacao_percentual, true));
  return dia;
}

function rentabilidadeCelula(rentabilidade, titulo) {
  const rent = document.createElement("span");
  pintar(rent, rentabilidade, percentual(rentabilidade, true));
  rent.title = titulo;
  return rent;
}

function precoAtual(item) {
  const aoVivo = cotacoesCarteira.get(item.ticker)?.preco;
  if (aoVivo > 0) return aoVivo;
  return item.preco > 0 ? item.preco : null;
}

function botaoRemover(ticker, lista) {
  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = "remover-ativo";
  botao.dataset.remover = ticker;
  botao.dataset.lista = lista;
  botao.textContent = "Remover";
  return botao;
}

function mediaPonderada(grupo, valorDe, pesoDe) {
  let soma = 0;
  let pesos = 0;
  const pares = [];
  for (const item of grupo) {
    const valor = valorDe(item);
    if (valor == null) continue;
    pares.push(valor);
    const peso = pesoDe(item);
    if (peso > 0) {
      soma += valor * peso;
      pesos += peso;
    }
  }
  if (pesos > 0) return soma / pesos;
  if (!pares.length) return null;
  return pares.reduce((total, valor) => total + valor, 0) / pares.length;
}

window.addEventListener("hashchange", () => {
  const ticker = decodeURIComponent(location.hash.replace("#", "")).trim();
  if (!ticker) {
    mostrarInicio();
    return;
  }
  if (dados && dados.ticker === ticker) return;
  campoTicker.value = ticker;
  pesquisar(ticker);
});

const inicial = decodeURIComponent(location.hash.replace("#", "")).trim();
if (inicial) {
  campoTicker.value = inicial;
  pesquisar(inicial);
} else {
  carregarCotacoes();
}
