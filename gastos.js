const API = "https://teste-de-carteira-api.onrender.com";
const SALVAR_CSV_NA_API = false;
const CHAVE = "gastos";

const $ = (id) => document.getElementById(id);

let estado = carregar();
let importando = false;

$("url-carteira").value = estado.carteira.url || "";
$("mes").value = mesAtual();
$("renda-inicio").value = mesAtual();
$("gasto-desde").value = mesAtual();
$("preciso-data").value = hojeIso();
atualizarCamposRenda();
atualizarCamposGasto();
desenhar();

$("mes").addEventListener("change", () => {
  if (!mesValido($("mes").value)) $("mes").value = mesAtual();
  desenhar();
});
$("renda-tipo").addEventListener("change", atualizarCamposRenda);
$("gasto-modo").addEventListener("change", atualizarCamposGasto);

$("form-carteira").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (importando) return;
  const url = $("url-carteira").value.trim();
  const perfil = idDaCarteira(url);
  if (!perfil) {
    $("aviso-carteira").textContent = "Use o link público da carteira no Investidor10.";
    return;
  }
  importando = true;
  $("trazer-carteira").disabled = true;
  $("aviso-carteira").textContent = "Lendo lançamentos e proventos.";
  try {
    const resposta = await fetch(`${API}/carteira/investidor10/movimentos?url=${encodeURIComponent(url)}`, {
      signal: AbortSignal.timeout(60000),
    });
    const corpo = await resposta.json();
    if (!resposta.ok) throw new Error(corpo.detail || "Não foi possível ler a carteira.");
    if (!corpo.valores_visiveis) {
      $("aviso-carteira").textContent = corpo.aviso || "Esse link não mostra os valores.";
      return;
    }
    const tinhaPerfil = Boolean(estado.carteira.perfil);
    const mesmoPerfil = tinhaPerfil && estado.carteira.perfil === perfil;
    const trocouPerfil = tinhaPerfil && !mesmoPerfil;
    if (trocouPerfil) estado = estadoVazio();
    const lancamentos = mesmoPerfil
      ? mesclarPorId(estado.carteira.lancamentos, corpo.lancamentos || [])
      : { lista: corpo.lancamentos || [], novos: (corpo.lancamentos || []).length, alterados: 0, removidos: 0 };
    const proventos = mesmoPerfil
      ? mesclarPorId(estado.carteira.proventos, corpo.proventos || [])
      : { lista: corpo.proventos || [], novos: (corpo.proventos || []).length, alterados: 0, removidos: 0 };
    estado.carteira = {
      url,
      perfil,
      atualizadoEm: new Date().toISOString(),
      lancamentos: lancamentos.lista,
      proventos: proventos.lista,
    };
    salvar();
    $("aviso-carteira").textContent = textoImportacao(mesmoPerfil, trocouPerfil, lancamentos, proventos, corpo.aviso);
    desenhar();
    enviarCsvSeAtivo();
  } catch (erro) {
    $("aviso-carteira").textContent = erro.message || "A carteira não respondeu agora.";
  } finally {
    importando = false;
    $("trazer-carteira").disabled = false;
  }
});

$("limpar-dados").addEventListener("click", () => {
  if (!confirm("Limpar todos os dados salvos desta página?")) return;
  localStorage.removeItem(CHAVE);
  estado = estadoVazio();
  $("url-carteira").value = "";
  $("aviso-carteira").textContent = "Os dados salvos foram apagados.";
  $("aviso-excel").textContent = "";
  desenhar();
});

$("form-renda").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const nome = $("renda-nome").value.trim();
  const tipo = $("renda-tipo").value;
  const valor = lerNumero($("renda-valor").value);
  const inicio = $("renda-inicio").value;
  const fim = tipo === "recorrente" ? $("renda-fim").value : tipo === "unica" ? inicio : "";
  if (!nome || valor == null || valor < 0 || !mesValido(inicio)) {
    $("aviso-excel").textContent = "Informe nome, valor e um mês válido.";
    return;
  }
  if (tipo === "recorrente" && (!mesValido(fim) || fim < inicio)) {
    $("aviso-excel").textContent = "A renda com prazo precisa de um mês final válido, igual ou depois do início.";
    return;
  }
  estado.rendas.push({
    id: novoId(),
    nome,
    tipo,
    inicio,
    fim: fim || null,
    vigencias: [{ desde: inicio, ate: null, valor }],
  });
  $("renda-nome").value = "";
  $("renda-valor").value = "";
  salvar();
  desenhar();
  enviarCsvSeAtivo();
});

$("form-gasto").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const nome = $("gasto-nome").value.trim();
  const categoria = $("gasto-categoria").value.trim() || "Outros";
  const modo = $("gasto-modo").value;
  const desde = $("gasto-desde").value;
  const valor = lerNumero($("gasto-valor").value);
  const minimo = lerNumero($("gasto-min").value);
  const maximo = lerNumero($("gasto-max").value);
  if (!nome || !mesValido(desde)) {
    $("aviso-excel").textContent = "Informe o nome do gasto e um mês válido.";
    return;
  }
  if (modo === "fixo" && (valor == null || valor < 0)) {
    $("aviso-excel").textContent = "Informe o valor fixo do gasto.";
    return;
  }
  if (modo === "faixa" && (minimo == null || maximo == null || minimo < 0 || maximo < minimo)) {
    $("aviso-excel").textContent = "A faixa precisa de um mínimo e um máximo maior ou igual.";
    return;
  }
  estado.gastos.push({
    id: novoId(),
    nome,
    categoria,
    vigencias: [{
      desde,
      ate: null,
      modo,
      valor: modo === "fixo" ? valor : null,
      minimo: modo === "faixa" ? minimo : null,
      maximo: modo === "faixa" ? maximo : null,
    }],
  });
  $("gasto-nome").value = "";
  $("gasto-valor").value = "";
  $("gasto-min").value = "";
  $("gasto-max").value = "";
  salvar();
  desenhar();
  enviarCsvSeAtivo();
});

$("form-preciso").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const data = $("preciso-data").value;
  const nome = $("preciso-nome").value.trim();
  const categoria = $("preciso-categoria").value.trim() || "Outros";
  const valor = lerNumero($("preciso-valor").value);
  if (!dataValida(data) || !nome || valor == null || valor < 0) {
    $("aviso-excel").textContent = "Informe uma data válida, o nome e o valor do gasto preciso.";
    return;
  }
  estado.precisos.push({ id: novoId(), data, nome, categoria, valor });
  $("preciso-nome").value = "";
  $("preciso-valor").value = "";
  if (data.slice(0, 7) !== $("mes").value) $("mes").value = data.slice(0, 7);
  salvar();
  desenhar();
  enviarCsvSeAtivo();
});

$("exportar").addEventListener("click", () => {
  const arquivo = montarXlsx(abasDoEstado());
  baixar(arquivo, "gastos.xlsx");
  $("aviso-excel").textContent = "Planilha exportada.";
});

$("importar").addEventListener("change", async () => {
  const arquivo = $("importar").files[0];
  if (!arquivo) return;
  try {
    const abas = arquivo.name.toLowerCase().endsWith(".csv")
      ? abasDoCsv(lerCsv(await arquivo.text()))
      : await lerXlsx(await arquivo.arrayBuffer());
    aplicarAbas(abas);
    salvar();
    desenhar();
    enviarCsvSeAtivo();
    $("aviso-excel").textContent = "Planilha importada.";
  } catch (erro) {
    $("aviso-excel").textContent = erro.message || "Não foi possível ler essa planilha.";
  }
  $("importar").value = "";
});

function estadoVazio() {
  return {
    rendas: [],
    gastos: [],
    precisos: [],
    carteira: { url: "", perfil: "", atualizadoEm: "", lancamentos: [], proventos: [] },
  };
}

function carregar() {
  const vazio = estadoVazio();
  try {
    const bruto = JSON.parse(localStorage.getItem(CHAVE) || "null");
    if (!bruto || typeof bruto !== "object") return vazio;
    const url = bruto.carteira?.url || "";
    return {
      rendas: Array.isArray(bruto.rendas) ? bruto.rendas : [],
      gastos: Array.isArray(bruto.gastos) ? bruto.gastos : [],
      precisos: Array.isArray(bruto.precisos) ? bruto.precisos : [],
      carteira: {
        url,
        perfil: bruto.carteira?.perfil || idDaCarteira(url),
        atualizadoEm: bruto.carteira?.atualizadoEm || "",
        lancamentos: Array.isArray(bruto.carteira?.lancamentos) ? bruto.carteira.lancamentos : [],
        proventos: Array.isArray(bruto.carteira?.proventos) ? bruto.carteira.proventos : [],
      },
    };
  } catch {
    return vazio;
  }
}

function idDaCarteira(url) {
  const achado = String(url || "").match(/investidor10\.com\.br\/wallet\/public\/(\d+)/i);
  return achado ? achado[1] : "";
}

function mesclarPorId(anteriores, novos) {
  const mapa = new Map();
  for (const item of anteriores) mapa.set(chaveMovimento(item), item);
  let adicionados = 0;
  let alterados = 0;
  const vistos = new Set();
  for (const item of novos) {
    const chave = chaveMovimento(item);
    vistos.add(chave);
    const antigo = mapa.get(chave);
    if (!antigo) {
      mapa.set(chave, item);
      adicionados += 1;
    } else if (JSON.stringify(antigo) !== JSON.stringify(item)) {
      mapa.set(chave, item);
      alterados += 1;
    }
  }
  let removidos = 0;
  for (const chave of [...mapa.keys()]) {
    if (!vistos.has(chave)) {
      mapa.delete(chave);
      removidos += 1;
    }
  }
  return { lista: [...mapa.values()], novos: adicionados, alterados, removidos };
}

function chaveMovimento(item) {
  if (item?.id) return `id:${item.id}`;
  return `sem-id:${item?.data || ""}:${item?.ativo || ""}:${item?.ordem || item?.tipo || ""}:${item?.total ?? item?.liquido ?? ""}`;
}

function textoImportacao(mesmoPerfil, trocouPerfil, lancamentos, proventos, aviso) {
  if (trocouPerfil) {
    return `Outro perfil. Os dados anteriores foram apagados. ${lancamentos.lista.length} lançamentos e ${proventos.lista.length} proventos.`;
  }
  if (!mesmoPerfil) {
    return aviso || `${lancamentos.lista.length} lançamentos e ${proventos.lista.length} proventos.`;
  }
  const partes = [];
  if (lancamentos.novos || proventos.novos) partes.push(`${lancamentos.novos} lançamentos e ${proventos.novos} proventos novos`);
  if (lancamentos.alterados || proventos.alterados) partes.push(`${lancamentos.alterados} lançamentos e ${proventos.alterados} proventos alterados`);
  if (lancamentos.removidos || proventos.removidos) partes.push(`${lancamentos.removidos} lançamentos e ${proventos.removidos} proventos que saíram da carteira`);
  if (!partes.length) return aviso || "Nada novo. Os lançamentos e os proventos já estavam salvos.";
  return `${partes.join(". ")}.`;
}

function salvar() {
  localStorage.setItem(CHAVE, JSON.stringify(estado));
}

async function enviarCsvSeAtivo() {
  if (!SALVAR_CSV_NA_API) return;
  await fetch(`${API}/gastos/csv`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      rendas: estado.rendas,
      gastos: estado.gastos,
      precisos: estado.precisos,
      lancamentos: estado.carteira.lancamentos,
      proventos: estado.carteira.proventos,
    }),
  });
}

function atualizarCamposRenda() {
  const tipo = $("renda-tipo").value;
  $("campo-renda-fim").hidden = tipo !== "recorrente";
  $("rotulo-renda-inicio").textContent = tipo === "unica" ? "Mês" : "Começa em";
}

function atualizarCamposGasto() {
  const faixa = $("gasto-modo").value === "faixa";
  $("campo-gasto-valor").hidden = faixa;
  $("campo-gasto-min").hidden = !faixa;
  $("campo-gasto-max").hidden = !faixa;
}

function desenhar() {
  const mes = $("mes").value || mesAtual();
  const resumo = resumoDoMes(mes);
  $("card-recebido").textContent = reais(resumo.recebido);
  $("card-investimento").textContent = reais(resumo.investimento);
  $("card-outros").textContent = reais(resumo.outros);
  $("card-sobrou").textContent = reais(resumo.sobrou);
  $("card-sobrou").classList.toggle("alta", resumo.sobrou > 0);
  $("card-sobrou").classList.toggle("baixa", resumo.sobrou < 0);
  const partes = [
    `Em ${nomeMes(mes)}, entrou ${reais(resumo.recebido)}.`,
    `Desse movimento, ${reais(resumo.investimento)} foi para investimento e ${reais(resumo.outros)} foi para outras coisas.`,
  ];
  if (resumo.vendas) partes.push(`As vendas devolveram ${reais(resumo.vendas)}.`);
  if (resumo.previsto) partes.push(`Ainda há ${reais(resumo.previsto)} de proventos marcados para este mês.`);
  if (resumo.estimado) partes.push("Parte dos outros gastos ainda está no valor cadastrado, porque o gasto preciso deste mês não foi lançado.");
  $("resumo-mes").textContent = partes.join(" ");
  desenharCarteira(mes);
  desenharRendas();
  desenharGastos();
  desenharPrecisos(mes);
  desenharFuturo(mes);
  desenharGraficosGastos(mes, resumo);
}

window.addEventListener("resize", () => desenharGraficosGastos($("mes").value || mesAtual(), resumoDoMes($("mes").value || mesAtual())));

function desenharGraficosGastos(mes, resumo) {
  const destino = [
    { nome: "Investimento", valor: Math.max(resumo.investimento - resumo.vendas, 0), cor: "#e2a03f" },
    { nome: "Outras coisas", valor: resumo.outros, cor: "#e25b70" },
  ];
  if (resumo.sobrou > 0) destino.push({ nome: "Sobrou", valor: resumo.sobrou, cor: "#2fbe78" });
  desenharPizza($("pizza-destino"), $("legenda-destino"), destino, reais);
  desenharPizza($("pizza-categorias"), $("legenda-categorias"), gastosPorCategoria(mes), reais);

  const meses = [];
  for (let i = 11; i >= 0; i -= 1) meses.push(somarMes(mes, -i));
  const historico = meses.map((item) => resumoDoMes(item));
  desenharBarras($("barras-meses"), {
    rotulos: meses.map((item) => item.slice(5)),
    series: [
      { nome: "Recebido", cor: "#2f6fed", valores: historico.map((item) => item.recebido) },
      { nome: "Investimento", cor: "#e2a03f", valores: historico.map((item) => item.investimento) },
      { nome: "Outros gastos", cor: "#e25b70", valores: historico.map((item) => item.outros) },
    ],
    formato: reais,
    eixo: reaisCurto,
  });

  const futuros = [];
  for (let i = 1; i <= 6; i += 1) futuros.push(somarMes(mes, i));
  const previsao = futuros.map((item) => resumoDoMes(item));
  desenharBarras($("barras-futuro"), {
    rotulos: futuros.map((item) => item.slice(5)),
    series: [
      { nome: "Rendas e proventos", cor: "#2f6fed", valores: previsao.map((item) => item.rendas + item.proventos + item.previsto) },
      { nome: "Gastos no pior caso", cor: "#e25b70", valores: previsao.map((item) => item.outrosMax) },
      { nome: "Sobra no pior caso", cor: "#2fbe78", valores: previsao.map((item) => item.rendas + item.proventos + item.previsto - item.outrosMax) },
    ],
    formato: reais,
    eixo: reaisCurto,
  });
}

function gastosPorCategoria(mes) {
  const mapa = new Map();
  const somar = (categoria, valor) => {
    const nome = String(categoria || "Outros").trim() || "Outros";
    mapa.set(nome, (mapa.get(nome) || 0) + (Number(valor) || 0));
  };
  const precisos = estado.precisos.filter((item) => String(item.data || "").startsWith(mes));
  const nomesPrecisos = new Set(precisos.map((item) => item.nome.trim().toLowerCase()));
  for (const item of precisos) somar(item.categoria, item.valor);
  for (const gasto of estado.gastos) {
    if (nomesPrecisos.has(gasto.nome.trim().toLowerCase())) continue;
    const vigencia = vigenciaNoMes(gasto, mes);
    if (!vigencia) continue;
    const valor = vigencia.modo === "faixa"
      ? ((Number(vigencia.minimo) || 0) + (Number(vigencia.maximo) || 0)) / 2
      : Number(vigencia.valor) || 0;
    somar(gasto.categoria, valor);
  }
  return [...mapa.entries()].map(([nome, valor]) => ({ nome, valor }));
}

function reaisCurto(valor) {
  const absoluto = Math.abs(valor);
  if (absoluto >= 1e6) return `R$ ${(valor / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (absoluto >= 1e3) return `R$ ${(valor / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return `R$ ${Math.round(valor).toLocaleString("pt-BR")}`;
}

function resumoDoMes(mes) {
  const hoje = hojeIso();
  let rendas = 0;
  for (const renda of estado.rendas) {
    const vigencia = vigenciaNoMes(renda, mes);
    if (vigencia) rendas += Number(vigencia.valor) || 0;
  }
  let proventos = 0;
  let previsto = 0;
  for (const item of estado.carteira.proventos) {
    if (!String(item.data || "").startsWith(mes)) continue;
    const valor = Number(item.liquido) || 0;
    if (item.data <= hoje) proventos += valor;
    else previsto += valor;
  }
  let investimento = 0;
  let vendas = 0;
  for (const item of estado.carteira.lancamentos) {
    if (!String(item.data || "").startsWith(mes)) continue;
    const valor = Number(item.total) || 0;
    if (ehVenda(item.ordem)) vendas += valor;
    else investimento += valor;
  }
  const precisos = estado.precisos.filter((item) => String(item.data || "").startsWith(mes));
  const nomesPrecisos = new Set(precisos.map((item) => item.nome.trim().toLowerCase()));
  let outros = precisos.reduce((soma, item) => soma + (Number(item.valor) || 0), 0);
  let estimado = false;
  let outrosMin = outros;
  let outrosMax = outros;
  for (const gasto of estado.gastos) {
    if (nomesPrecisos.has(gasto.nome.trim().toLowerCase())) continue;
    const vigencia = vigenciaNoMes(gasto, mes);
    if (!vigencia) continue;
    estimado = true;
    if (vigencia.modo === "faixa") {
      outrosMin += Number(vigencia.minimo) || 0;
      outrosMax += Number(vigencia.maximo) || 0;
      outros += ((Number(vigencia.minimo) || 0) + (Number(vigencia.maximo) || 0)) / 2;
    } else {
      const valor = Number(vigencia.valor) || 0;
      outros += valor;
      outrosMin += valor;
      outrosMax += valor;
    }
  }
  const recebido = rendas + proventos;
  return {
    rendas,
    proventos,
    previsto,
    recebido,
    investimento,
    vendas,
    outros,
    outrosMin,
    outrosMax,
    estimado,
    sobrou: recebido + vendas - investimento - outros,
  };
}

function vigenciaNoMes(item, mes) {
  if (item.inicio && mes < item.inicio) return null;
  if (item.fim && mes > item.fim) return null;
  return (item.vigencias || []).find((vigencia) => vigencia.desde <= mes && (!vigencia.ate || vigencia.ate >= mes)) || null;
}

function desenharCarteira(mes) {
  const lancamentos = estado.carteira.lancamentos.filter((item) => String(item.data || "").startsWith(mes));
  const proventos = estado.carteira.proventos.filter((item) => String(item.data || "").startsWith(mes));
  montarTabela($("tabela-lancamentos"), ["Data", "Ativo", "Ordem", "Qtd", "Total"], lancamentos.map((item) => [
    dataBr(item.data),
    item.ativo,
    item.ordem,
    quantidade(item.quantidade),
    reais(item.total),
  ]), "Lançamentos deste mês");
  montarTabela($("tabela-proventos"), ["Pagamento", "Ativo", "Tipo", "Líquido", "Situação"], proventos.map((item) => [
    dataBr(item.data),
    item.ativo,
    item.tipo,
    reais(item.liquido),
    item.data <= hojeIso() ? "Recebido" : "Previsto",
  ]), "Proventos deste mês");
}

function desenharRendas() {
  const caixa = $("lista-rendas");
  caixa.replaceChildren();
  if (!estado.rendas.length) {
    caixa.appendChild(nota("Nenhuma renda cadastrada."));
    return;
  }
  for (const renda of estado.rendas) caixa.appendChild(cartaoRenda(renda));
}

function cartaoRenda(renda) {
  const artigo = document.createElement("article");
  const atual = renda.vigencias.at(-1);
  const titulo = document.createElement("strong");
  titulo.textContent = renda.nome;
  const detalhe = document.createElement("p");
  const prazo = renda.tipo === "unica"
    ? `só em ${nomeMes(renda.inicio)}`
    : renda.tipo === "recorrente"
      ? `até ${nomeMes(renda.fim)}`
      : "todo mês";
  detalhe.textContent = `${reais(atual?.valor)} por mês, ${prazo}.`;
  artigo.append(titulo, detalhe, historico(renda.vigencias, "valor"));
  artigo.appendChild(formReajuste(renda, "renda"));
  artigo.appendChild(botaoRemover(() => {
    estado.rendas = estado.rendas.filter((item) => item.id !== renda.id);
    salvar();
    desenhar();
  }));
  return artigo;
}

function desenharGastos() {
  const caixa = $("lista-gastos");
  caixa.replaceChildren();
  if (!estado.gastos.length) {
    caixa.appendChild(nota("Nenhum gasto recorrente cadastrado."));
    return;
  }
  for (const gasto of estado.gastos) caixa.appendChild(cartaoGasto(gasto));
}

function cartaoGasto(gasto) {
  const artigo = document.createElement("article");
  const atual = gasto.vigencias.at(-1);
  const titulo = document.createElement("strong");
  titulo.textContent = gasto.nome;
  const detalhe = document.createElement("p");
  detalhe.textContent = `${gasto.categoria}. ${textoVigencia(atual)}.`;
  artigo.append(titulo, detalhe, historico(gasto.vigencias, "gasto"));
  artigo.appendChild(formReajuste(gasto, "gasto"));
  artigo.appendChild(botaoRemover(() => {
    estado.gastos = estado.gastos.filter((item) => item.id !== gasto.id);
    salvar();
    desenhar();
  }));
  return artigo;
}

function desenharPrecisos(mes) {
  const caixa = $("lista-precisos");
  caixa.replaceChildren();
  const lista = estado.precisos.filter((item) => String(item.data || "").startsWith(mes));
  if (!lista.length) {
    caixa.appendChild(nota("Nenhum gasto preciso lançado neste mês."));
    return;
  }
  for (const item of lista) {
    const artigo = document.createElement("article");
    const titulo = document.createElement("strong");
    titulo.textContent = `${item.nome} · ${reais(item.valor)}`;
    const detalhe = document.createElement("p");
    detalhe.textContent = `${dataBr(item.data)} · ${item.categoria}`;
    artigo.append(titulo, detalhe, botaoRemover(() => {
      estado.precisos = estado.precisos.filter((atual) => atual.id !== item.id);
      salvar();
      desenhar();
    }));
    caixa.appendChild(artigo);
  }
}

function desenharFuturo(mes) {
  const linhas = [];
  for (let i = 1; i <= 6; i += 1) {
    const proximo = somarMes(mes, i);
    const resumo = resumoDoMes(proximo);
    const faixa = resumo.outrosMin === resumo.outrosMax
      ? reais(resumo.outros)
      : `${reais(resumo.outrosMin)} a ${reais(resumo.outrosMax)}`;
    linhas.push([
      nomeMes(proximo),
      reais(resumo.rendas),
      reais(resumo.previsto + resumo.proventos),
      faixa,
      reais(resumo.rendas + resumo.previsto + resumo.proventos - resumo.outrosMax),
    ]);
  }
  montarTabela(
    $("tabela-futuro"),
    ["Mês", "Rendas", "Proventos marcados", "Outros gastos", "Sobra no pior caso"],
    linhas,
    "",
  );
}

function formReajuste(item, tipo) {
  const form = document.createElement("form");
  form.className = "grade-gasto reajuste";
  const valor = document.createElement("input");
  valor.inputMode = "decimal";
  valor.placeholder = tipo === "gasto" && item.vigencias.at(-1)?.modo === "faixa" ? "mínimo" : "novo valor";
  const extra = document.createElement("input");
  extra.inputMode = "decimal";
  extra.placeholder = "máximo";
  extra.hidden = !(tipo === "gasto" && item.vigencias.at(-1)?.modo === "faixa");
  const desde = document.createElement("input");
  desde.type = "month";
  desde.min = "1990-01";
  desde.max = "2100-12";
  desde.value = $("mes").value || mesAtual();
  const botao = document.createElement("button");
  botao.type = "submit";
  botao.textContent = "Atualizar a partir deste mês";
  form.append(valor, extra, desde, botao);
  form.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const mes = desde.value;
    if (!mesValido(mes)) {
      $("aviso-excel").textContent = "Informe um mês válido para a mudança.";
      return;
    }
    const atual = item.vigencias.at(-1);
    if (atual && mes < atual.desde) {
      $("aviso-excel").textContent = "A mudança precisa começar no mês atual do valor ou depois dele.";
      return;
    }
    let nova;
    if (tipo === "renda") {
      const numero = lerNumero(valor.value);
      if (numero == null || numero < 0) return;
      nova = { desde: mes, ate: null, valor: numero };
    } else if (atual?.modo === "faixa") {
      const minimo = lerNumero(valor.value);
      const maximo = lerNumero(extra.value);
      if (minimo == null || maximo == null || maximo < minimo) return;
      nova = { desde: mes, ate: null, modo: "faixa", valor: null, minimo, maximo };
    } else {
      const numero = lerNumero(valor.value);
      if (numero == null || numero < 0) return;
      nova = { desde: mes, ate: null, modo: "fixo", valor: numero, minimo: null, maximo: null };
    }
    if (atual && atual.desde === mes) item.vigencias[item.vigencias.length - 1] = nova;
    else {
      if (atual) atual.ate = mesAnterior(mes);
      item.vigencias.push(nova);
    }
    salvar();
    desenhar();
    enviarCsvSeAtivo();
  });
  return form;
}

function historico(vigencias, tipo) {
  const lista = document.createElement("ul");
  lista.className = "historico-gasto";
  vigencias.forEach((vigencia, indice) => {
    const item = document.createElement("li");
    const periodo = vigencia.ate
      ? `${nomeMes(vigencia.desde)} até ${nomeMes(vigencia.ate)}`
      : `desde ${nomeMes(vigencia.desde)}`;
    const mudanca = indice === 0 ? "Valor inicial" : `Mudança em ${nomeMes(vigencia.desde)}`;
    item.textContent = `${mudanca}: ${periodo}, ${tipo === "gasto" ? textoVigencia(vigencia) : reais(vigencia.valor)}.`;
    lista.appendChild(item);
  });
  return lista;
}

function textoVigencia(vigencia) {
  if (!vigencia) return "sem valor";
  if (vigencia.modo === "faixa") return `${reais(vigencia.minimo)} a ${reais(vigencia.maximo)}`;
  return reais(vigencia.valor);
}

function botaoRemover(acao) {
  const botao = document.createElement("button");
  botao.type = "button";
  botao.textContent = "Remover";
  botao.addEventListener("click", acao);
  return botao;
}

function nota(texto) {
  const p = document.createElement("p");
  p.className = "nota";
  p.textContent = texto;
  return p;
}

function montarTabela(tabela, cabeca, linhas, titulo) {
  const thead = tabela.querySelector("thead");
  const tbody = tabela.querySelector("tbody");
  thead.replaceChildren();
  tbody.replaceChildren();
  if (titulo) tabela.setAttribute("aria-label", titulo);
  const tr = document.createElement("tr");
  for (const coluna of cabeca) {
    const th = document.createElement("th");
    th.textContent = coluna;
    tr.appendChild(th);
  }
  thead.appendChild(tr);
  if (!linhas.length) {
    const vazia = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = cabeca.length;
    td.textContent = titulo ? `Nenhum registro em ${titulo.toLowerCase()}.` : "Nenhum registro.";
    vazia.appendChild(td);
    tbody.appendChild(vazia);
    return;
  }
  for (const linha of linhas) {
    const trLinha = document.createElement("tr");
    linha.forEach((valor, indice) => {
      const celula = document.createElement(indice === 0 ? "th" : "td");
      celula.textContent = valor;
      trLinha.appendChild(celula);
    });
    tbody.appendChild(trLinha);
  }
}

function abasDoEstado() {
  const rendas = [["id", "nome", "tipo", "inicio", "fim", "desde", "ate", "valor"]];
  for (const item of estado.rendas) {
    for (const vigencia of item.vigencias) {
      rendas.push([item.id, item.nome, item.tipo, item.inicio, item.fim || "", vigencia.desde, vigencia.ate || "", vigencia.valor]);
    }
  }
  const gastos = [["id", "nome", "categoria", "desde", "ate", "modo", "valor", "minimo", "maximo"]];
  for (const item of estado.gastos) {
    for (const vigencia of item.vigencias) {
      gastos.push([item.id, item.nome, item.categoria, vigencia.desde, vigencia.ate || "", vigencia.modo, vigencia.valor ?? "", vigencia.minimo ?? "", vigencia.maximo ?? ""]);
    }
  }
  return {
    Rendas: rendas,
    Gastos: gastos,
    Precisos: [["id", "data", "nome", "categoria", "valor"], ...estado.precisos.map((item) => [item.id, item.data, item.nome, item.categoria, item.valor])],
    Lancamentos: [["id", "data", "ativo", "classe", "ordem", "quantidade", "preco", "total"], ...estado.carteira.lancamentos.map((item) => [item.id, item.data, item.ativo, item.classe, item.ordem, item.quantidade ?? "", item.preco ?? "", item.total])],
    Proventos: [["id", "data", "ativo", "nome", "tipo", "bruto", "liquido"], ...estado.carteira.proventos.map((item) => [item.id, item.data, item.ativo, item.nome, item.tipo, item.bruto ?? "", item.liquido])],
  };
}

function aplicarAbas(abas) {
  const rendas = agruparVigencias(linhasDaAba(abas, "Rendas"), (linha) => ({
    id: linha.id || novoId(),
    nome: linha.nome,
    tipo: linha.tipo || "salario",
    inicio: linha.inicio || linha.desde,
    fim: linha.fim || (linha.tipo === "unica" ? (linha.inicio || linha.desde) : null),
  }), (linha) => ({ desde: linha.desde, ate: linha.ate || null, valor: Number(linha.valor) }));
  const gastos = agruparVigencias(linhasDaAba(abas, "Gastos"), (linha) => ({
    id: linha.id || novoId(),
    nome: linha.nome,
    categoria: linha.categoria || "Outros",
  }), (linha) => ({
    desde: linha.desde,
    ate: linha.ate || null,
    modo: linha.modo || "fixo",
    valor: linha.valor === "" ? null : Number(linha.valor),
    minimo: linha.minimo === "" ? null : Number(linha.minimo),
    maximo: linha.maximo === "" ? null : Number(linha.maximo),
  }));
  if (rendas) estado.rendas = rendas;
  if (gastos) estado.gastos = gastos;
  const precisos = linhasDaAba(abas, "Precisos");
  if (precisos) {
    estado.precisos = precisos.map((linha) => ({
      id: linha.id || novoId(),
      data: dataImportada(linha.data),
      nome: linha.nome,
      categoria: linha.categoria || "Outros",
      valor: Number(linha.valor),
    }));
  }
  const lancamentos = linhasDaAba(abas, "Lancamentos");
  const proventos = linhasDaAba(abas, "Proventos");
  if (lancamentos || proventos) {
    estado.carteira.lancamentos = (lancamentos || []).map((linha) => ({
      id: linha.id,
      data: dataImportada(linha.data),
      ativo: linha.ativo,
      classe: linha.classe,
      ordem: linha.ordem,
      quantidade: linha.quantidade === "" ? null : Number(linha.quantidade),
      preco: linha.preco === "" ? null : Number(linha.preco),
      total: Number(linha.total),
    }));
    estado.carteira.proventos = (proventos || []).map((linha) => ({
      id: linha.id,
      data: dataImportada(linha.data),
      ativo: linha.ativo,
      nome: linha.nome,
      tipo: linha.tipo,
      bruto: linha.bruto === "" ? null : Number(linha.bruto),
      liquido: Number(linha.liquido),
    }));
  }
}

function abasDoCsv(linhas) {
  const cabeca = (linhas[0] || []).map((item) => String(item || "").trim().toLowerCase());
  if (cabeca.includes("liquido")) return { Proventos: linhas };
  if (cabeca.includes("ordem")) return { Lancamentos: linhas };
  if (cabeca.includes("categoria") && cabeca.includes("data")) return { Precisos: linhas };
  if (cabeca.includes("modo")) return { Gastos: linhas };
  if (cabeca.includes("tipo") && cabeca.includes("inicio")) return { Rendas: linhas };
  throw new Error("Esse CSV não tem as colunas da planilha de gastos.");
}

function dataImportada(valor) {
  const texto = String(valor || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) return texto;
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;
  const serial = Number(texto);
  if (serial > 20000 && serial < 80000) {
    const data = new Date(Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000);
    return data.toISOString().slice(0, 10);
  }
  return texto;
}

function linhasDaAba(abas, nome) {
  const chave = Object.keys(abas).find((item) => item.toLowerCase() === nome.toLowerCase());
  if (!chave) return null;
  const linhas = abas[chave];
  if (!linhas.length) return [];
  const cabeca = linhas[0].map((item) => String(item || "").trim());
  return linhas.slice(1).filter((linha) => linha.some((celula) => String(celula || "").trim())).map((linha) => {
    const objeto = {};
    cabeca.forEach((coluna, indice) => {
      objeto[coluna] = linha[indice] == null ? "" : String(linha[indice]).trim();
    });
    return objeto;
  });
}

function agruparVigencias(linhas, base, vigencia) {
  if (!linhas) return null;
  const mapa = new Map();
  for (const linha of linhas) {
    const id = linha.id || `${linha.nome}-${linha.desde}`;
    if (!mapa.has(id)) mapa.set(id, { ...base(linha), id, vigencias: [] });
    mapa.get(id).vigencias.push(vigencia(linha));
  }
  return [...mapa.values()];
}

function montarXlsx(abas) {
  const nomes = Object.keys(abas);
  const arquivos = {
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${nomes.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
    "_rels/.rels": `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${nomes.map((nome, i) => `<sheet name="${xml(nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${nomes.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}</Relationships>`,
  };
  nomes.forEach((nome, i) => {
    arquivos[`xl/worksheets/sheet${i + 1}.xml`] = folhaXml(abas[nome]);
  });
  return zipLoja(arquivos);
}

function folhaXml(linhas) {
  const corpo = linhas.map((linha, r) => {
    const celulas = linha.map((valor, c) => {
      const ref = `${colunaNome(c)}${r + 1}`;
      if (typeof valor === "number" && Number.isFinite(valor)) return `<c r="${ref}"><v>${valor}</v></c>`;
      return `<c r="${ref}" t="inlineStr"><is><t>${xml(valor)}</t></is></c>`;
    }).join("");
    return `<row r="${r + 1}">${celulas}</row>`;
  }).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${corpo}</sheetData></worksheet>`;
}

async function lerXlsx(buffer) {
  const arquivos = await unzip(buffer);
  const workbook = textoArquivo(arquivos, "xl/workbook.xml");
  const rels = textoArquivo(arquivos, "xl/_rels/workbook.xml.rels");
  const nomes = [...workbook.matchAll(/<sheet [^>]*name="([^"]+)"[^>]*r:id="([^"]+)"/g)];
  const alvos = Object.fromEntries([...rels.matchAll(/Id="([^"]+)"[^>]*Target="([^"]+)"/g)].map((item) => [item[1], item[2]]));
  const shared = arquivos["xl/sharedStrings.xml"] ? lerShared(textoArquivo(arquivos, "xl/sharedStrings.xml")) : [];
  const abas = {};
  for (const item of nomes) {
    const alvo = alvos[item[2]].replace(/^\//, "");
    const caminho = alvo.startsWith("xl/") ? alvo : `xl/${alvo}`;
    abas[item[1]] = lerFolha(textoArquivo(arquivos, caminho), shared);
  }
  return abas;
}

function lerFolha(xmlTexto, shared) {
  const linhas = [];
  for (const row of xmlTexto.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const linha = [];
    for (const celula of row[1].matchAll(/<c([^>]*)>([\s\S]*?)<\/c>/g)) {
      const ref = /r="([A-Z]+)\d+"/.exec(celula[1]);
      const indice = ref ? colunaIndice(ref[1]) : linha.length;
      const tipo = /t="([^"]+)"/.exec(celula[1]);
      let valor = "";
      if (tipo && tipo[1] === "inlineStr") valor = textoXml(celula[2]);
      else if (tipo && tipo[1] === "s") valor = shared[Number((/<v>([\s\S]*?)<\/v>/.exec(celula[2]) || [])[1])] || "";
      else valor = ((/<v>([\s\S]*?)<\/v>/.exec(celula[2]) || [])[1] || "");
      linha[indice] = valor;
    }
    linhas.push(linha);
  }
  return linhas;
}

function lerShared(xmlTexto) {
  return [...xmlTexto.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((item) => textoXml(item[1]));
}

function lerCsv(texto) {
  const limpo = texto.replace(/^\uFEFF/, "");
  const linhas = [];
  let atual = [];
  let campo = "";
  let aspas = false;
  for (let i = 0; i < limpo.length; i += 1) {
    const char = limpo[i];
    if (aspas) {
      if (char === '"' && limpo[i + 1] === '"') {
        campo += '"';
        i += 1;
      } else if (char === '"') aspas = false;
      else campo += char;
    } else if (char === '"') aspas = true;
    else if (char === ";" || char === ",") {
      atual.push(campo);
      campo = "";
    } else if (char === "\n") {
      atual.push(campo);
      linhas.push(atual);
      atual = [];
      campo = "";
    } else if (char !== "\r") campo += char;
  }
  if (campo || atual.length) {
    atual.push(campo);
    linhas.push(atual);
  }
  return linhas;
}

function zipLoja(arquivos) {
  const partes = [];
  const central = [];
  let offset = 0;
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    const nomeBytes = new TextEncoder().encode(nome);
    const dados = new TextEncoder().encode(conteudo);
    const crc = crc32(dados);
    const local = new Uint8Array(30 + nomeBytes.length);
    const visao = new DataView(local.buffer);
    visao.setUint32(0, 0x04034b50, true);
    visao.setUint16(8, 0, true);
    visao.setUint32(14, crc, true);
    visao.setUint32(18, dados.length, true);
    visao.setUint32(22, dados.length, true);
    visao.setUint16(26, nomeBytes.length, true);
    local.set(nomeBytes, 30);
    partes.push(local, dados);
    const centro = new Uint8Array(46 + nomeBytes.length);
    const visaoCentro = new DataView(centro.buffer);
    visaoCentro.setUint32(0, 0x02014b50, true);
    visaoCentro.setUint16(10, 0, true);
    visaoCentro.setUint32(16, crc, true);
    visaoCentro.setUint32(20, dados.length, true);
    visaoCentro.setUint32(24, dados.length, true);
    visaoCentro.setUint16(28, nomeBytes.length, true);
    visaoCentro.setUint32(42, offset, true);
    centro.set(nomeBytes, 46);
    central.push(centro);
    offset += local.length + dados.length;
  }
  const tamanhoCentral = central.reduce((soma, item) => soma + item.length, 0);
  const fim = new Uint8Array(22);
  const visaoFim = new DataView(fim.buffer);
  visaoFim.setUint32(0, 0x06054b50, true);
  visaoFim.setUint16(8, central.length, true);
  visaoFim.setUint16(10, central.length, true);
  visaoFim.setUint32(12, tamanhoCentral, true);
  visaoFim.setUint32(16, offset, true);
  return new Blob([...partes, ...central, fim], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

async function unzip(buffer) {
  const bytes = new Uint8Array(buffer);
  const visao = new DataView(buffer);
  let fim = bytes.length - 22;
  while (fim >= 0 && visao.getUint32(fim, true) !== 0x06054b50) fim -= 1;
  if (fim < 0) throw new Error("O arquivo não é uma planilha Excel.");
  const total = visao.getUint16(fim + 10, true);
  let cursor = visao.getUint32(fim + 16, true);
  const arquivos = {};
  for (let i = 0; i < total; i += 1) {
    const metodo = visao.getUint16(cursor + 10, true);
    const comprimido = visao.getUint32(cursor + 20, true);
    const nomeTam = visao.getUint16(cursor + 28, true);
    const extraTam = visao.getUint16(cursor + 30, true);
    const comentario = visao.getUint16(cursor + 32, true);
    const local = visao.getUint32(cursor + 42, true);
    const nome = new TextDecoder().decode(bytes.slice(cursor + 46, cursor + 46 + nomeTam));
    const nomeLocal = visao.getUint16(local + 26, true);
    const extraLocal = visao.getUint16(local + 28, true);
    const inicio = local + 30 + nomeLocal + extraLocal;
    const fatia = bytes.slice(inicio, inicio + comprimido);
    arquivos[nome] = metodo === 0 ? fatia : await inflar(fatia);
    cursor += 46 + nomeTam + extraTam + comentario;
  }
  return arquivos;
}

async function inflar(bytes) {
  const fluxo = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(fluxo).arrayBuffer());
}

function textoArquivo(arquivos, nome) {
  const dados = arquivos[nome];
  if (!dados) throw new Error("A planilha está incompleta.");
  return new TextDecoder().decode(dados);
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function baixar(blob, nome) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = nome;
  link.click();
  URL.revokeObjectURL(link.href);
}

function colunaNome(indice) {
  let nome = "";
  let n = indice + 1;
  while (n) {
    const resto = (n - 1) % 26;
    nome = String.fromCharCode(65 + resto) + nome;
    n = Math.floor((n - 1) / 26);
  }
  return nome;
}

function colunaIndice(nome) {
  let n = 0;
  for (const char of nome) n = n * 26 + (char.charCodeAt(0) - 64);
  return n - 1;
}

function xml(valor) {
  return String(valor ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function textoXml(valor) {
  return String(valor || "").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
}

function ehVenda(ordem) {
  return String(ordem || "").toLowerCase().includes("venda") || String(ordem || "").toLowerCase().includes("resgate");
}

function novoId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function mesAtual() {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}`;
}

function hojeIso() {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
}

function somarMes(mes, quantidade) {
  const [ano, numero] = mes.split("-").map(Number);
  const data = new Date(ano, numero - 1 + quantidade, 1);
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;
}

function mesAnterior(mes) {
  return somarMes(mes, -1);
}

function nomeMes(mes) {
  if (!mes) return "";
  const [ano, numero] = mes.split("-");
  const nomes = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  return `${nomes[Number(numero) - 1]} de ${ano}`;
}

function dataBr(iso) {
  if (!iso) return "";
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}

function reais(valor) {
  if (valor == null || Number.isNaN(Number(valor))) return "—";
  return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function quantidade(valor) {
  if (valor == null || Number.isNaN(Number(valor))) return "—";
  return Number(valor).toLocaleString("pt-BR", { maximumFractionDigits: 8 });
}
