function mesValido(texto) {
  if (!/^\d{4}-\d{2}$/.test(String(texto || ""))) return false;
  const [ano, mes] = String(texto).split("-").map(Number);
  return ano >= 1990 && ano <= 2100 && mes >= 1 && mes <= 12;
}

function dataValida(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(texto || ""))) return false;
  const [ano, mes, dia] = String(texto).split("-").map(Number);
  const data = new Date(ano, mes - 1, dia);
  return ano >= 1990 && ano <= 2100
    && data.getFullYear() === ano
    && data.getMonth() === mes - 1
    && data.getDate() === dia;
}

function filtrarDecimal(valor) {
  let texto = String(valor ?? "").replace(/[^\d.,]/g, "");
  const virgula = texto.indexOf(",");
  if (virgula >= 0) texto = texto.slice(0, virgula + 1) + texto.slice(virgula + 1).replace(/,/g, "");
  return texto;
}

function prepararCampo(campo) {
  if (!(campo instanceof HTMLInputElement)) return;
  if (campo.type === "month") {
    if (!campo.min) campo.min = "1990-01";
    if (!campo.max) campo.max = "2100-12";
  }
  if (campo.type === "date") {
    if (!campo.min) campo.min = "1990-01-01";
    if (!campo.max) campo.max = "2100-12-31";
  }
}

function validarDataCampo(campo) {
  if (!(campo instanceof HTMLInputElement)) return true;
  if (campo.type === "month") {
    const ok = !campo.value || mesValido(campo.value);
    campo.setCustomValidity(ok ? "" : "Informe um mês válido.");
    campo.classList.toggle("campo-invalido", !ok);
    return ok;
  }
  if (campo.type === "date") {
    const ok = !campo.value || dataValida(campo.value);
    campo.setCustomValidity(ok ? "" : "Informe uma data válida.");
    campo.classList.toggle("campo-invalido", !ok);
    return ok;
  }
  return true;
}

function prepararCampos(raiz = document) {
  for (const campo of raiz.querySelectorAll("input")) prepararCampo(campo);
}

document.addEventListener("input", (evento) => {
  const campo = evento.target;
  if (!(campo instanceof HTMLInputElement)) return;
  if (campo.inputMode === "numeric") {
    const limpo = campo.value.replace(/\D/g, "");
    if (campo.value !== limpo) campo.value = limpo;
  } else if (campo.inputMode === "decimal") {
    const limpo = filtrarDecimal(campo.value);
    if (campo.value !== limpo) campo.value = limpo;
  }
  if (campo.type === "month" || campo.type === "date") validarDataCampo(campo);
});

document.addEventListener("change", (evento) => {
  validarDataCampo(evento.target);
});

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => prepararCampos());
else prepararCampos();
new MutationObserver((mutacoes) => {
  for (const mutacao of mutacoes) {
    for (const no of mutacao.addedNodes) {
      if (!(no instanceof HTMLElement)) continue;
      if (no instanceof HTMLInputElement) prepararCampo(no);
      prepararCampos(no);
    }
  }
}).observe(document.documentElement, { childList: true, subtree: true });
