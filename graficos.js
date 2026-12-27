const CORES_GRAFICO = ["#2fbe78", "#2f6fed", "#7c5cbf", "#e2a03f", "#e25b70", "#1aa6a6", "#5b6b82", "#c45c26", "#0f766e", "#8b5cf6", "#b45309", "#3d8b6e"];

function corDoGrafico(indice) {
  return CORES_GRAFICO[indice % CORES_GRAFICO.length];
}

function agruparFatias(fatias, limite) {
  const validas = fatias.filter((item) => item.valor > 0).sort((a, b) => b.valor - a.valor);
  if (validas.length <= limite) return validas;
  const principais = validas.slice(0, limite - 1);
  const resto = validas.slice(limite - 1).reduce((soma, item) => soma + item.valor, 0);
  return [...principais, { nome: "Outros", valor: resto }];
}

function desenharPizza(svg, legenda, fatias, formato) {
  const ns = "http://www.w3.org/2000/svg";
  const largura = Math.max(svg.clientWidth || svg.parentElement.clientWidth || 320, 240);
  const altura = svg.clientHeight || 280;
  svg.setAttribute("viewBox", `0 0 ${largura} ${altura}`);
  svg.replaceChildren();
  const itens = agruparFatias(fatias, 8).map((item, indice) => ({ ...item, cor: item.cor || corDoGrafico(indice) }));
  const total = itens.reduce((soma, item) => soma + item.valor, 0);
  if (legenda) preencherLegenda(legenda, itens, total, formato);
  if (!total) {
    svg.appendChild(textoVazio(ns, largura, altura, "Sem valores para este gráfico."));
    return;
  }
  const cx = largura / 2;
  const cy = altura / 2;
  const raio = Math.min(largura, altura) * 0.38;
  const interno = raio * 0.58;
  let angulo = -Math.PI / 2;
  itens.forEach((item) => {
    const fatia = (item.valor / total) * Math.PI * 2;
    const fim = angulo + fatia;
    const caminho = document.createElementNS(ns, "path");
    caminho.setAttribute("d", arcoDonut(cx, cy, raio, interno, angulo, fim));
    caminho.setAttribute("fill", item.cor);
    const titulo = document.createElementNS(ns, "title");
    titulo.textContent = `${item.nome}: ${formato(item.valor)} (${percentualGrafico(item.valor / total * 100)})`;
    caminho.appendChild(titulo);
    svg.appendChild(caminho);
    angulo = fim;
  });
  const centro = document.createElementNS(ns, "text");
  centro.setAttribute("x", String(cx));
  centro.setAttribute("y", String(cy + 5));
  centro.setAttribute("text-anchor", "middle");
  centro.setAttribute("fill", "#1c2430");
  centro.setAttribute("font-size", "13");
  centro.setAttribute("font-weight", "800");
  centro.textContent = formato(total);
  svg.appendChild(centro);
}

function desenharBarras(svg, config) {
  const ns = "http://www.w3.org/2000/svg";
  const largura = Math.max(svg.clientWidth || svg.parentElement.clientWidth || 320, 280);
  const altura = svg.clientHeight || 280;
  const margem = { esquerda: 64, direita: 12, topo: 16, base: 42 };
  svg.setAttribute("viewBox", `0 0 ${largura} ${altura}`);
  svg.replaceChildren();
  const rotulos = config.rotulos || [];
  const series = config.series || [];
  const valores = series.flatMap((serie) => serie.valores);
  const maximo = Math.max(0, ...valores);
  const minimo = Math.min(0, ...valores);
  if (!rotulos.length || (maximo === 0 && minimo === 0)) {
    svg.appendChild(textoVazio(ns, largura, altura, "Sem valores para este gráfico."));
    return;
  }
  const teto = maximo === minimo ? 1 : maximo * 1.08;
  const piso = minimo < 0 ? minimo * 1.08 : 0;
  const internoLargura = largura - margem.esquerda - margem.direita;
  const internoAltura = altura - margem.topo - margem.base;
  const yDe = (valor) => margem.topo + ((teto - valor) / (teto - piso)) * internoAltura;
  const base = yDe(0);
  for (let i = 0; i <= 4; i += 1) {
    const valor = piso + ((teto - piso) * i) / 4;
    const y = yDe(valor);
    const linha = document.createElementNS(ns, "line");
    linha.setAttribute("x1", String(margem.esquerda));
    linha.setAttribute("x2", String(largura - margem.direita));
    linha.setAttribute("y1", String(y));
    linha.setAttribute("y2", String(y));
    linha.setAttribute("stroke", "#e4e8ee");
    svg.appendChild(linha);
    const rotulo = document.createElementNS(ns, "text");
    rotulo.setAttribute("x", String(margem.esquerda - 8));
    rotulo.setAttribute("y", String(y + 4));
    rotulo.setAttribute("text-anchor", "end");
    rotulo.setAttribute("fill", "#6d7686");
    rotulo.setAttribute("font-size", "11");
    rotulo.textContent = config.eixo ? config.eixo(valor) : String(Math.round(valor));
    svg.appendChild(rotulo);
  }
  const passo = internoLargura / rotulos.length;
  const larguraGrupo = passo * 0.72;
  const larguraBarra = larguraGrupo / Math.max(series.length, 1);
  rotulos.forEach((rotulo, indice) => {
    const origem = margem.esquerda + indice * passo + (passo - larguraGrupo) / 2;
    series.forEach((serie, serieIndice) => {
      const valor = Number(serie.valores[indice]) || 0;
      const y = yDe(Math.max(valor, 0));
      const alturaBarra = Math.max(Math.abs(yDe(valor) - base), valor === 0 ? 0 : 2);
      const retangulo = document.createElementNS(ns, "rect");
      retangulo.setAttribute("x", String(origem + serieIndice * larguraBarra));
      retangulo.setAttribute("y", String(valor >= 0 ? y : base));
      retangulo.setAttribute("width", String(Math.max(larguraBarra - 2, 2)));
      retangulo.setAttribute("height", String(alturaBarra));
      retangulo.setAttribute("rx", "3");
      retangulo.setAttribute("fill", serie.cores ? serie.cores[indice] : serie.cor);
      const titulo = document.createElementNS(ns, "title");
      titulo.textContent = `${rotulo} · ${serie.nome}: ${config.formato ? config.formato(valor) : valor}`;
      retangulo.appendChild(titulo);
      svg.appendChild(retangulo);
    });
    if (rotulos.length <= 14 || indice % 2 === 0 || indice === rotulos.length - 1) {
      const texto = document.createElementNS(ns, "text");
      texto.setAttribute("x", String(margem.esquerda + indice * passo + passo / 2));
      texto.setAttribute("y", String(altura - 16));
      texto.setAttribute("text-anchor", "middle");
      texto.setAttribute("fill", "#6d7686");
      texto.setAttribute("font-size", rotulos.length > 10 ? "10" : "11");
      texto.textContent = rotulo;
      svg.appendChild(texto);
    }
  });
}

function desenharBarrasHorizontais(svg, itens, formato) {
  const ns = "http://www.w3.org/2000/svg";
  const largura = Math.max(svg.clientWidth || svg.parentElement.clientWidth || 320, 280);
  const altura = Math.max(svg.clientHeight || 280, itens.length * 28 + 24);
  svg.setAttribute("viewBox", `0 0 ${largura} ${altura}`);
  svg.replaceChildren();
  const validos = itens.filter((item) => item.valor > 0);
  if (!validos.length) {
    svg.appendChild(textoVazio(ns, largura, altura, "Sem valores para este gráfico."));
    return;
  }
  const maximo = Math.max(...validos.map((item) => item.valor)) || 1;
  const esquerda = 92;
  const direita = 78;
  validos.forEach((item, indice) => {
    const y = 16 + indice * 28;
    const nome = document.createElementNS(ns, "text");
    nome.setAttribute("x", "0");
    nome.setAttribute("y", String(y + 14));
    nome.setAttribute("fill", "#1c2430");
    nome.setAttribute("font-size", "12");
    nome.setAttribute("font-weight", "700");
    nome.textContent = item.nome.length > 12 ? `${item.nome.slice(0, 11)}…` : item.nome;
    const barra = document.createElementNS(ns, "rect");
    const larguraBarra = Math.max(((largura - esquerda - direita) * item.valor) / maximo, 2);
    barra.setAttribute("x", String(esquerda));
    barra.setAttribute("y", String(y));
    barra.setAttribute("width", String(larguraBarra));
    barra.setAttribute("height", "18");
    barra.setAttribute("rx", "6");
    barra.setAttribute("fill", item.cor || corDoGrafico(indice));
    const titulo = document.createElementNS(ns, "title");
    titulo.textContent = `${item.nome}: ${formato(item.valor)}`;
    barra.appendChild(titulo);
    const valor = document.createElementNS(ns, "text");
    valor.setAttribute("x", String(esquerda + larguraBarra + 8));
    valor.setAttribute("y", String(y + 14));
    valor.setAttribute("fill", "#6d7686");
    valor.setAttribute("font-size", "12");
    valor.setAttribute("font-weight", "700");
    valor.textContent = formato(item.valor);
    svg.append(nome, barra, valor);
  });
}

function preencherLegenda(caixa, itens, total, formato) {
  caixa.replaceChildren();
  itens.forEach((item) => {
    const linha = document.createElement("span");
    const marca = document.createElement("i");
    marca.style.background = item.cor;
    const parte = total ? ` · ${percentualGrafico(item.valor / total * 100)}` : "";
    linha.append(marca, document.createTextNode(`${item.nome} · ${formato(item.valor)}${parte}`));
    caixa.appendChild(linha);
  });
}

function arcoDonut(cx, cy, raio, interno, inicio, fim) {
  const grande = fim - inicio > Math.PI ? 1 : 0;
  const ponto = (raioAtual, angulo) => [cx + Math.cos(angulo) * raioAtual, cy + Math.sin(angulo) * raioAtual];
  const [x1, y1] = ponto(raio, inicio);
  const [x2, y2] = ponto(raio, fim);
  const [x3, y3] = ponto(interno, fim);
  const [x4, y4] = ponto(interno, inicio);
  return `M ${x1} ${y1} A ${raio} ${raio} 0 ${grande} 1 ${x2} ${y2} L ${x3} ${y3} A ${interno} ${interno} 0 ${grande} 0 ${x4} ${y4} Z`;
}

function textoVazio(ns, largura, altura, texto) {
  const vazio = document.createElementNS(ns, "text");
  vazio.setAttribute("x", String(largura / 2));
  vazio.setAttribute("y", String(altura / 2));
  vazio.setAttribute("text-anchor", "middle");
  vazio.setAttribute("fill", "#6d7686");
  vazio.setAttribute("font-size", "14");
  vazio.textContent = texto;
  return vazio;
}

function percentualGrafico(valor) {
  return `${Number(valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}
