const API = "https://teste-de-carteira-api.onrender.com";
const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const MESES_LONGOS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

const $ = (id) => document.getElementById(id);

function lerNumero(texto) {
  const limpo = String(texto ?? "").trim().replace(/\s/g, "");
  if (!limpo || !/^[\d.,]+$/.test(limpo)) return null;
  let normalizado = limpo;
  if (limpo.includes(",")) {
    if ((limpo.match(/,/g) || []).length > 1) return null;
    normalizado = limpo.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) {
    normalizado = limpo.replace(/\./g, "");
  } else if ((limpo.match(/\./g) || []).length > 1) {
    return null;
  }
  if (!/^\d+(\.\d+)?$/.test(normalizado)) return null;
  const valor = Number(normalizado);
  return Number.isFinite(valor) ? valor : null;
}

function lerInteiro(texto) {
  const limpo = String(texto ?? "").trim();
  if (!/^\d+$/.test(limpo)) return null;
  return Number(limpo);
}

function reais(valor, casas) {
  if (valor == null || Number.isNaN(Number(valor))) return "—";
  if (casas == null) {
    return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  }
  return Number(valor).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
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

function reaisCurto(valor) {
  const absoluto = Math.abs(valor);
  if (absoluto >= 1e6) return `R$ ${(valor / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (absoluto >= 1e3) return `R$ ${(valor / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return `R$ ${Math.round(valor).toLocaleString("pt-BR")}`;
}

function reaisCurtoGrafico(valor) {
  const absoluto = Math.abs(valor);
  if (absoluto >= 1e6) return `R$ ${(valor / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (absoluto >= 1e3) return `R$ ${(valor / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} mil`;
  return reais(valor);
}

function textoPrazo(meses) {
  const anos = Math.floor(meses / 12);
  const resto = meses % 12;
  const partes = [];
  if (anos) partes.push(anos === 1 ? "1 ano" : `${anos} anos`);
  if (resto) partes.push(resto === 1 ? "1 mês" : `${resto} meses`);
  return partes.join(" e ") || "0 meses";
}
