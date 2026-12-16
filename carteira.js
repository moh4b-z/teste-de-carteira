const CHAVE_CARTEIRA = "carteira";
const CHAVE_SUA_CARTEIRA = "sua-carteira";

function lerLista(chave) {
  try {
    const bruto = JSON.parse(localStorage.getItem(chave) || "[]");
    if (!Array.isArray(bruto)) return [];
    return bruto.filter((item) => item && /^[A-Z0-9]{2,12}$/.test(item.ticker));
  } catch {
    return [];
  }
}

function gravarLista(chave, itens) {
  localStorage.setItem(chave, JSON.stringify(itens.slice(0, 40)));
}

function tickerDe(entrada) {
  const ticker = String(entrada?.ticker || "").trim().toUpperCase();
  return /^[A-Z0-9]{2,12}$/.test(ticker) ? ticker : "";
}

function criarColecao(chave, opcoes) {
  return {
    listar() {
      return lerLista(chave);
    },
    tem(ticker) {
      return lerLista(chave).some((item) => item.ticker === ticker);
    },
    salvar(entrada) {
      const ticker = tickerDe(entrada);
      if (!ticker) return;
      const anteriores = lerLista(chave);
      const anterior = anteriores.find((item) => item.ticker === ticker);
      const atuais = anteriores.filter((item) => item.ticker !== ticker);
      atuais.unshift(montarItem(entrada, anterior, ticker, opcoes));
      gravarLista(chave, atuais);
    },
    substituir(entradas) {
      const itens = [];
      const vistos = new Set();
      for (const entrada of entradas || []) {
        const ticker = tickerDe(entrada);
        if (!ticker || vistos.has(ticker)) continue;
        vistos.add(ticker);
        itens.push(montarItem(entrada, null, ticker, opcoes));
      }
      gravarLista(chave, itens);
    },
    atualizar(ticker, campos) {
      const itens = lerLista(chave);
      const item = itens.find((atual) => atual.ticker === ticker);
      if (!item) return;
      Object.assign(item, campos);
      gravarLista(chave, itens);
    },
    remover(ticker) {
      gravarLista(chave, lerLista(chave).filter((item) => item.ticker !== ticker));
    },
  };
}

function montarItem(entrada, anterior, ticker, opcoes) {
  const item = {
    ticker,
    nome: entrada.nome || anterior?.nome || "",
    classe: entrada.classe || anterior?.classe || "acao",
  };
  if (opcoes.posicao) {
    item.quantidade = entrada.quantidade ?? anterior?.quantidade ?? null;
    item.precoMedio = entrada.precoMedio ?? anterior?.precoMedio ?? null;
  }
  if (opcoes.preco) {
    const preco = entrada.preco ?? anterior?.preco ?? null;
    item.preco = preco > 0 ? preco : null;
  }
  return item;
}

const carteira = {
  ...criarColecao(CHAVE_CARTEIRA, { posicao: true }),
  classeDe(nome, tipo) {
    const texto = String(nome || "").toUpperCase();
    if (tipo === "ETF" || texto.includes("ETF") || texto.includes("FUNDO DE ÍNDICE") || texto.includes("FUNDO DE INDICE")) return "etf";
    if (/\bFII\b/.test(texto) || texto.includes("IMOBILI")) return "fii";
    return "acao";
  },
};

const suaCarteira = criarColecao(CHAVE_SUA_CARTEIRA, { preco: true });
