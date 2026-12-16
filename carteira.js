const CHAVE_CARTEIRA = "carteira";

function lerCarteira() {
  try {
    const bruto = JSON.parse(localStorage.getItem(CHAVE_CARTEIRA) || "[]");
    if (!Array.isArray(bruto)) return [];
    return bruto.filter((item) => item && /^[A-Z0-9]{4,12}$/.test(item.ticker));
  } catch {
    return [];
  }
}

function gravarCarteira(itens) {
  localStorage.setItem(CHAVE_CARTEIRA, JSON.stringify(itens.slice(0, 40)));
}

const carteira = {
  listar: lerCarteira,
  tem(ticker) {
    return lerCarteira().some((item) => item.ticker === ticker);
  },
  salvar(entrada) {
    const ticker = String(entrada.ticker || "").trim().toUpperCase();
    if (!/^[A-Z0-9]{4,12}$/.test(ticker)) return;
    const atuais = lerCarteira().filter((item) => item.ticker !== ticker);
    const anterior = lerCarteira().find((item) => item.ticker === ticker);
    atuais.unshift({
      ticker,
      nome: entrada.nome || anterior?.nome || "",
      classe: entrada.classe || anterior?.classe || "acao",
      quantidade: entrada.quantidade ?? anterior?.quantidade ?? null,
      precoMedio: entrada.precoMedio ?? anterior?.precoMedio ?? null,
    });
    gravarCarteira(atuais);
  },
  atualizar(ticker, campos) {
    const itens = lerCarteira();
    const item = itens.find((atual) => atual.ticker === ticker);
    if (!item) return;
    Object.assign(item, campos);
    gravarCarteira(itens);
  },
  remover(ticker) {
    gravarCarteira(lerCarteira().filter((item) => item.ticker !== ticker));
  },
  classeDe(nome, tipo) {
    const texto = String(nome || "").toUpperCase();
    if (tipo === "ETF" || texto.includes("ETF") || texto.includes("FUNDO DE ÍNDICE") || texto.includes("FUNDO DE INDICE")) return "etf";
    if (/\bFII\b/.test(texto) || texto.includes("IMOBILI")) return "fii";
    return "acao";
  },
};
