"use strict";

const VERSAO_FRONTEND = "20261211-03";

const CORES = {
  azul: "#0b4ea2",
  azulEscuro: "#062b5f",
  azulClaro: "#7aa6dc",
  vermelho: "#dc2626",
  verde: "#16a34a",
  amarelo: "#f5be1a",
  cinza: "#64748b",
  linha: "#e2e8f0",
  texto: "#0e1b2e",
};

const CORES_QUADRANTES_APTIDAO = {
  "Atração imediata": "#72a98a",
  "Prioridade estratégica": "#d6a34b",
  "Prioridade social": "#c77c6f",
  "Baixa prioridade relativa": "#899daf",
};

const NOMES_MAPAS_APTIDAO = {
  "AG-A": "Agroindústria de base agrícola",
  "AG-P": "Agroindústria de base pecuária",
  "DC": "Data Centers",
  "H₂": "Hidrogênio Verde",
  "IG-I": "Indústria Geral — Porte I",
  "IG-II": "Indústria Geral — Porte II",
};

const CONFIG_PLOTLY = {
  responsive: true,
  displayModeBar: false,
  displaylogo: false,
  showSendToCloud: false,
  scrollZoom: false,
  doubleClick: false,
  editable: false,
};

const CONFIG_MAPA = {
  ...CONFIG_PLOTLY,
  displayModeBar: false,
  scrollZoom: true,
};

const estado = {
  ano: 2025,
  codigoMunicipio: null,
  aba: "geral",
  indicadorTarifa: "cobertura",
  ordemQualidade: "crescente",
  detalheRendaAberto: false,
  comparacaoAtiva: false,
  municipiosComparacao: [],
  territoriosAtivos: false,
  territorioSelecionado: null,
  avisoComparacao: "",
  nivelAptidao: "territorios",
  mapaAptidao: null,
  territorioAptidao: null,
};

const dados = {};

document.addEventListener("DOMContentLoaded", iniciar);

async function iniciar() {
  try {
    const [
      municipios,
      ivel,
      continuidade,
      inclusao,
      dependencia,
      geografia,
      territorios,
      gerais,
      pacote,
      aptidao,
    ] = await Promise.all([
      carregarJson("dados/caderno_3/municipios.json"),
      carregarJson("dados/caderno_3/ivel/ivel_municipal_2025.json"),
      carregarJson("dados/caderno_3/qualidade/continuidade_municipal.json"),
      carregarJson("dados/caderno_3/tarifa/inclusao_tarifaria_municipal.json"),
      carregarJson("dados/caderno_3/tarifa/dependencia_tarifaria_municipal.json"),
      carregarJson("dados/caderno_3/geografia/municipios_pi.geojson"),
      carregarJson("dados/caderno_3/geografia/territorios_desenvolvimento_pi.geojson"),
      carregarJson("dados/caderno_3/indicadores_gerais.json"),
      carregarJson("dados/caderno_3/metadados/pacote_dados.json"),
      carregarJson("dados/caderno_3/aptidao/aptidao_d2_d3.json"),
    ]);

    Object.assign(dados, {
      municipios,
      ivel,
      continuidade,
      inclusao,
      dependencia,
      geografia,
      territorios,
      gerais,
      pacote,
      aptidao,
    });

    dados.municipiosPorCodigo = new Map(municipios.map((item) => [item.codigo_ibge, item]));
    dados.ivelPorCodigo = new Map(ivel.map((item) => [item.codigo_ibge, item]));
    dados.municipiosOrdenados = [...municipios].sort((a, b) =>
      a.municipio.localeCompare(b.municipio, "pt-BR"),
    );
    dados.territoriosOrdenados = [...new Set(
      municipios.map((item) => item.territorio_desenvolvimento).filter(Boolean),
    )].sort((a, b) => a.localeCompare(b, "pt-BR"));
    estado.mapaAptidao = aptidao.mapas[0] ?? null;
    prepararSeletoresAptidao();

    aplicarParametrosUrl();

    configurarEventos();
    document.getElementById("filtro-ano").value = String(estado.ano);
    atualizarCampoMunicipio();
    atualizarCampoTerritorio();
    sincronizarSeletoresAptidao();
    ativarAba(estado.aba);
  } catch (erro) {
    console.error(erro);
    const mensagem = document.getElementById("mensagem-erro");
    mensagem.hidden = false;
    mensagem.textContent = `Não foi possível carregar o painel: ${erro.message}`;
  } finally {
    document.getElementById("carregamento").classList.add("oculto");
  }
}

function aplicarParametrosUrl() {
  const parametros = new URLSearchParams(window.location.search);
  const ano = Number(parametros.get("ano"));
  if ([2023, 2024, 2025].includes(ano)) estado.ano = ano;

  const aba = parametros.get("aba");
  if (["geral", "qualidade", "tarifa", "ivel", "aptidao"].includes(aba)) estado.aba = aba;

  const nivelAptidao = parametros.get("nivel");
  if (["municipios", "territorios"].includes(nivelAptidao)) {
    estado.nivelAptidao = nivelAptidao;
  }
  const mapaAptidao = parametros.get("mapa");
  if (dados.aptidao.mapas.includes(mapaAptidao)) estado.mapaAptidao = mapaAptidao;
  const territorioAptidao = dados.territoriosOrdenados.find(
    (item) => normalizarBusca(item) === normalizarBusca(parametros.get("territorio_aptidao") || ""),
  );
  if (territorioAptidao) estado.territorioAptidao = territorioAptidao;

  const nomeMunicipio = normalizarBusca(parametros.get("municipio") || "");
  if (nomeMunicipio && !["todos", "todos os municipios"].includes(nomeMunicipio)) {
    const encontrado = dados.municipiosOrdenados.find(
      (item) => normalizarBusca(item.municipio) === nomeMunicipio,
    );
    if (encontrado) estado.codigoMunicipio = encontrado.codigo_ibge;
  }

  if (parametros.get("territorios") === "1") estado.territoriosAtivos = true;
  const nomeTerritorio = normalizarBusca(parametros.get("territorio") || "");
  const territorio = dados.territoriosOrdenados.find(
    (item) => normalizarBusca(item) === nomeTerritorio,
  );
  if (territorio) {
    estado.territorioSelecionado = territorio;
    estado.territoriosAtivos = true;
  }
  const comparar = (parametros.get("comparar") || "")
    .split(",")
    .map((nome) => normalizarBusca(nome))
    .filter(Boolean)
    .slice(0, 3);
  if (comparar.length) {
    estado.comparacaoAtiva = true;
    estado.municipiosComparacao = comparar
      .map((nome) => dados.municipiosOrdenados.find(
        (item) => normalizarBusca(item.municipio) === nome,
      )?.codigo_ibge)
      .filter(Boolean);
    estado.codigoMunicipio = estado.municipiosComparacao.at(-1) ?? estado.codigoMunicipio;
  }
}

async function carregarJson(caminho) {
  const separador = caminho.includes("?") ? "&" : "?";
  const resposta = await fetch(`${caminho}${separador}v=${VERSAO_FRONTEND}`, {
    cache: "no-store",
  });
  if (!resposta.ok) {
    throw new Error(`${caminho} (${resposta.status})`);
  }
  return resposta.json();
}

function prepararSeletoresAptidao() {
  const seletorMapa = document.getElementById("aptidao-mapa");
  seletorMapa.replaceChildren(...dados.aptidao.mapas.map((mapa) => {
    const opcao = document.createElement("option");
    opcao.value = mapa;
    const descricao = NOMES_MAPAS_APTIDAO[mapa];
    opcao.textContent = descricao ? `${mapa} — ${descricao}` : mapa;
    return opcao;
  }));

  const seletorTerritorio = document.getElementById("aptidao-territorio");
  const opcoes = dados.territoriosOrdenados.map((territorio) => {
    const opcao = document.createElement("option");
    opcao.value = territorio;
    opcao.textContent = territorio;
    return opcao;
  });
  seletorTerritorio.replaceChildren(...opcoes);
  estado.territorioAptidao ??= dados.territoriosOrdenados[0] ?? null;
}

function sincronizarSeletoresAptidao() {
  document.getElementById("aptidao-nivel").value = estado.nivelAptidao;
  document.getElementById("aptidao-mapa").value = estado.mapaAptidao;
  document.getElementById("aptidao-territorio").value = estado.territorioAptidao;
  document.getElementById("campo-aptidao-territorio").hidden = (
    estado.nivelAptidao !== "municipios"
  );
}

function configurarEventos() {
  document.getElementById("filtro-ano").addEventListener("change", (evento) => {
    estado.ano = Number(evento.target.value);
    atualizarResumoSelecao();
    renderizarAbaAtual();
  });

  document.querySelectorAll(".aba-botao").forEach((botao) => {
    botao.addEventListener("click", () => ativarAba(botao.dataset.aba));
  });

  const gatilhoMunicipios = document.getElementById("abrir-municipios");
  const campo = document.getElementById("filtro-municipio");
  gatilhoMunicipios.addEventListener("click", () => {
    const aberto = document.getElementById("menu-municipios").classList.contains("aberto");
    if (aberto) {
      fecharSugestoes();
      return;
    }
    campo.value = "";
    mostrarSugestoes("");
    campo.focus();
  });
  campo.addEventListener("input", () => mostrarSugestoes(campo.value));
  campo.addEventListener("keydown", (evento) => {
    if (evento.key === "Enter") {
      const primeira = normalizarBusca(campo.value)
        ? document.querySelector("#sugestoes-municipio .sugestao:not(.sugestao--todos)")
        : document.querySelector("#sugestoes-municipio .sugestao");
      if (primeira) {
        evento.preventDefault();
        selecionarMunicipio(primeira.dataset.codigo);
      }
    }
    if (evento.key === "Escape") {
      fecharSugestoes();
      gatilhoMunicipios.focus();
    }
  });

  const gatilhoTerritorios = document.getElementById("abrir-territorios");
  const campoTerritorio = document.getElementById("filtro-territorio");
  gatilhoTerritorios.addEventListener("click", () => {
    const aberto = document.getElementById("menu-territorios").classList.contains("aberto");
    if (aberto) {
      fecharSugestoesTerritorios();
      return;
    }
    campoTerritorio.value = "";
    mostrarSugestoesTerritorios("");
    campoTerritorio.focus();
  });
  campoTerritorio.addEventListener("input", () =>
    mostrarSugestoesTerritorios(campoTerritorio.value));
  campoTerritorio.addEventListener("keydown", (evento) => {
    if (evento.key === "Enter") {
      const primeira = normalizarBusca(campoTerritorio.value)
        ? document.querySelector("#sugestoes-territorios .sugestao:not(.sugestao--todos)")
        : document.querySelector("#sugestoes-territorios .sugestao");
      if (primeira) {
        evento.preventDefault();
        selecionarTerritorio(primeira.dataset.territorio || null);
      }
    }
    if (evento.key === "Escape") {
      fecharSugestoesTerritorios();
      gatilhoTerritorios.focus();
    }
  });

  document.addEventListener("click", (evento) => {
    if (!evento.target.closest(".campo--municipio")) {
      fecharSugestoes();
    }
    if (!evento.target.closest(".campo--territorio")) {
      fecharSugestoesTerritorios();
    }
  });

  document.getElementById("indicador-tarifa").addEventListener("change", (evento) => {
    estado.indicadorTarifa = evento.target.value;
    renderizarTarifa();
  });

  document.getElementById("aptidao-nivel").addEventListener("change", (evento) => {
    estado.nivelAptidao = evento.target.value;
    sincronizarSeletoresAptidao();
    atualizarResumoSelecao();
    renderizarAptidao();
  });
  document.getElementById("aptidao-mapa").addEventListener("change", (evento) => {
    estado.mapaAptidao = evento.target.value;
    atualizarResumoSelecao();
    renderizarAptidao();
  });
  document.getElementById("aptidao-territorio").addEventListener("change", (evento) => {
    estado.territorioAptidao = evento.target.value || null;
    renderizarAptidao();
  });

  document.getElementById("ordem-ranking-qualidade").addEventListener("change", (evento) => {
    estado.ordemQualidade = evento.target.value;
    renderizarQualidade();
  });

  document.getElementById("mostrar-renda").addEventListener("click", () => {
    estado.detalheRendaAberto = !estado.detalheRendaAberto;
    atualizarDetalheRenda();
  });

  document.getElementById("alternar-comparacao").addEventListener("click", () => {
    estado.comparacaoAtiva = !estado.comparacaoAtiva;
    estado.avisoComparacao = "";
    if (estado.comparacaoAtiva && estado.codigoMunicipio) {
      estado.municipiosComparacao = [estado.codigoMunicipio];
    }
    if (!estado.comparacaoAtiva) {
      estado.municipiosComparacao = [];
    }
    atualizarControlesIvel();
    renderizarIvel();
  });

  document.getElementById("alternar-territorios").addEventListener("click", () => {
    estado.territoriosAtivos = !estado.territoriosAtivos;
    atualizarControlesIvel();
    renderizarIvel();
  });

  document.getElementById("limpar-foco-ivel").addEventListener("click", () => {
    estado.territorioSelecionado = null;
    atualizarCampoTerritorio();
    selecionarMunicipio(null);
  });

  document.getElementById("limpar-foco-qualidade").addEventListener("click", () => {
    estado.territorioSelecionado = null;
    atualizarCampoTerritorio();
    selecionarMunicipio(null);
  });

  document.getElementById("limpar-foco-tarifa").addEventListener("click", () => {
    estado.territorioSelecionado = null;
    atualizarCampoTerritorio();
    selecionarMunicipio(null);
  });
}

function ativarAba(nome) {
  cancelarTodasAnimacoesGraficos();
  estado.aba = nome;
  document.querySelectorAll(".aba-botao").forEach((botao) => {
    botao.classList.toggle("ativo", botao.dataset.aba === nome);
  });
  document.querySelectorAll(".painel-aba").forEach((secao) => {
    const ativa = secao.id === `aba-${nome}`;
    secao.hidden = !ativa;
    secao.classList.toggle("ativo", ativa);
  });
  atualizarVisibilidadeFiltros();
  atualizarResumoSelecao();
  renderizarAbaAtual();
}

function atualizarVisibilidadeFiltros() {
  const visaoGeral = estado.aba === "geral";
  const visaoQualidade = estado.aba === "qualidade";
  const visaoIvel = estado.aba === "ivel";
  const visaoAptidao = estado.aba === "aptidao";
  document.getElementById("campo-ano").hidden = visaoAptidao || visaoQualidade;
  document.getElementById("campo-municipio").hidden = visaoGeral || visaoAptidao;
  document.getElementById("campo-territorio").hidden = !visaoIvel;
  const filtros = document.querySelector(".filtros");
  filtros.classList.toggle("filtros--geral", visaoGeral);
  filtros.classList.toggle("filtros--ivel", visaoIvel);
  filtros.classList.toggle("filtros--aptidao", visaoAptidao);
}

function renderizarAbaAtual() {
  if (!dados.municipios) return;
  const renderizadores = {
    geral: renderizarGeral,
    qualidade: renderizarQualidade,
    tarifa: renderizarTarifa,
    ivel: renderizarIvel,
    aptidao: renderizarAptidao,
  };
  if (estado.aba !== "geral") {
    estado.geralGraficosRenderizados = false;
  }
  renderizadores[estado.aba]();
  if (estado.ultimaAbaAnimada !== estado.aba) {
    estado.ultimaAbaAnimada = estado.aba;
    if (estado.aba !== "geral") {
      const secaoAtiva = document.getElementById(`aba-${estado.aba}`);
      if (secaoAtiva) {
        secaoAtiva.querySelectorAll(".grafico:not(.grafico--mapa):not(.grafico--mapa-ivel)").forEach((el) => {
          if (el.id) animarGrafico(el.id);
        });
      }
    }
  }
}

function normalizarBusca(valor) {
  return String(valor)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .trim();
}

function mostrarSugestoes(termo) {
  const alvo = normalizarBusca(termo);
  const correspondencias = dados.municipiosOrdenados
    .filter((item) => estado.aba !== "ivel" || !estado.territorioSelecionado
      || item.territorio_desenvolvimento === estado.territorioSelecionado)
    .filter((item) => normalizarBusca(item.municipio).includes(alvo))
    .sort((a, b) => {
      const aComeca = normalizarBusca(a.municipio).startsWith(alvo) ? 0 : 1;
      const bComeca = normalizarBusca(b.municipio).startsWith(alvo) ? 0 : 1;
      return aComeca - bComeca || a.municipio.localeCompare(b.municipio, "pt-BR");
    });

  const lista = document.getElementById("sugestoes-municipio");
  lista.replaceChildren();

  const todos = document.createElement("button");
  todos.type = "button";
  todos.className = "sugestao sugestao--todos";
  todos.dataset.codigo = "";
  todos.setAttribute("role", "option");
  todos.setAttribute("aria-selected", String(!estado.codigoMunicipio));
  const marcadorTodos = document.createElement("span");
  marcadorTodos.className = "sugestao__marcador";
  const nomeTodos = document.createElement("strong");
  nomeTodos.textContent = "Todos os municípios";
  todos.append(marcadorTodos, nomeTodos);
  todos.addEventListener("click", () => selecionarMunicipio(null));
  lista.appendChild(todos);

  correspondencias.forEach((item) => {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "sugestao";
    botao.dataset.codigo = item.codigo_ibge;
    botao.setAttribute("role", "option");
    botao.setAttribute("aria-selected", String(item.codigo_ibge === estado.codigoMunicipio));

    const marcador = document.createElement("span");
    marcador.className = "sugestao__marcador";
    const nome = document.createElement("strong");
    nome.textContent = item.municipio;
    botao.append(marcador, nome);
    botao.addEventListener("click", () => selecionarMunicipio(item.codigo_ibge));
    lista.appendChild(botao);
  });

  if (!correspondencias.length && alvo) {
    const vazio = document.createElement("p");
    vazio.className = "sugestoes__vazio";
    vazio.textContent = "Nenhum município encontrado.";
    lista.appendChild(vazio);
  }

  document.getElementById("menu-municipios").classList.add("aberto");
  document.getElementById("abrir-municipios").setAttribute("aria-expanded", "true");
}

function fecharSugestoes() {
  document.getElementById("menu-municipios").classList.remove("aberto");
  document.getElementById("abrir-municipios").setAttribute("aria-expanded", "false");
}

function mostrarSugestoesTerritorios(termo) {
  const alvo = normalizarBusca(termo);
  const correspondencias = dados.territoriosOrdenados
    .filter((item) => normalizarBusca(item).includes(alvo))
    .sort((a, b) => {
      const aComeca = normalizarBusca(a).startsWith(alvo) ? 0 : 1;
      const bComeca = normalizarBusca(b).startsWith(alvo) ? 0 : 1;
      return aComeca - bComeca || a.localeCompare(b, "pt-BR");
    });
  const lista = document.getElementById("sugestoes-territorios");
  lista.replaceChildren();

  const todos = document.createElement("button");
  todos.type = "button";
  todos.className = "sugestao sugestao--todos";
  todos.dataset.territorio = "";
  todos.setAttribute("role", "option");
  todos.setAttribute("aria-selected", String(!estado.territorioSelecionado));
  const marcadorTodos = document.createElement("span");
  marcadorTodos.className = "sugestao__marcador";
  const nomeTodos = document.createElement("strong");
  nomeTodos.textContent = "Todos os territórios";
  todos.append(marcadorTodos, nomeTodos);
  todos.addEventListener("click", () => selecionarTerritorio(null));
  lista.appendChild(todos);

  correspondencias.forEach((territorio) => {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "sugestao";
    botao.dataset.territorio = territorio;
    botao.setAttribute("role", "option");
    botao.setAttribute("aria-selected", String(territorio === estado.territorioSelecionado));
    const marcador = document.createElement("span");
    marcador.className = "sugestao__marcador";
    const nome = document.createElement("strong");
    nome.textContent = territorio;
    botao.append(marcador, nome);
    botao.addEventListener("click", () => selecionarTerritorio(territorio));
    lista.appendChild(botao);
  });

  if (!correspondencias.length && alvo) {
    const vazio = document.createElement("p");
    vazio.className = "sugestoes__vazio";
    vazio.textContent = "Nenhum território encontrado.";
    lista.appendChild(vazio);
  }
  document.getElementById("menu-territorios").classList.add("aberto");
  document.getElementById("abrir-territorios").setAttribute("aria-expanded", "true");
}

function fecharSugestoesTerritorios() {
  document.getElementById("menu-territorios").classList.remove("aberto");
  document.getElementById("abrir-territorios").setAttribute("aria-expanded", "false");
}

function selecionarTerritorio(territorio) {
  if (territorio && !dados.territoriosOrdenados.includes(territorio)) return;
  estado.territorioSelecionado = territorio || null;
  estado.territoriosAtivos = Boolean(territorio) || estado.territoriosAtivos;
  const municipio = dados.municipiosPorCodigo.get(estado.codigoMunicipio);
  if (territorio && municipio?.territorio_desenvolvimento !== territorio) {
    estado.codigoMunicipio = null;
  }
  atualizarCampoTerritorio();
  atualizarCampoMunicipio();
  atualizarResumoSelecao();
  atualizarControlesIvel();
  fecharSugestoesTerritorios();
  renderizarIvel();
}

function atualizarCampoTerritorio() {
  const rotulo = estado.territorioSelecionado || "Todos os territórios";
  document.getElementById("territorio-selecionado").textContent = rotulo;
}

function selecionarMunicipio(codigo) {
  if (((estado.aba === "ivel" && !estado.comparacaoAtiva) || estado.aba === "qualidade" || estado.aba === "tarifa")
    && codigo && codigo === estado.codigoMunicipio) {
    codigo = null;
  }
  if (codigo && !dados.municipiosPorCodigo.has(codigo)) return;
  const municipio = dados.municipiosPorCodigo.get(codigo);
  if (codigo && estado.territorioSelecionado
    && municipio?.territorio_desenvolvimento !== estado.territorioSelecionado) {
    estado.territorioSelecionado = null;
    atualizarCampoTerritorio();
  }
  if (estado.aba === "ivel" && estado.comparacaoAtiva) {
    if (!codigo) {
      estado.municipiosComparacao = [];
      estado.avisoComparacao = "";
    } else if (!estado.municipiosComparacao.includes(codigo)) {
      if (estado.municipiosComparacao.length >= 3) {
        estado.avisoComparacao = "O limite de três municípios foi atingido. Remova um para incluir outro.";
        atualizarControlesIvel();
        fecharSugestoes();
        return;
      }
      estado.municipiosComparacao.push(codigo);
      estado.avisoComparacao = "";
    }
  }
  estado.codigoMunicipio = codigo || null;
  atualizarCampoMunicipio();
  atualizarResumoSelecao();
  fecharSugestoes();
  renderizarAbaAtual();
}

function removerMunicipioComparacao(codigo) {
  estado.municipiosComparacao = estado.municipiosComparacao.filter(
    (item) => item !== codigo,
  );
  estado.avisoComparacao = "";
  if (estado.codigoMunicipio === codigo) {
    estado.codigoMunicipio = estado.municipiosComparacao.at(-1) ?? null;
  }
  atualizarCampoMunicipio();
  atualizarResumoSelecao();
  renderizarIvel();
}

function atualizarControlesIvel() {
  const botaoComparacao = document.getElementById("alternar-comparacao");
  const botaoTerritorios = document.getElementById("alternar-territorios");
  const painel = document.getElementById("painel-comparacao");
  const lista = document.getElementById("municipios-comparacao");
  const cores = [CORES.azul, CORES.vermelho, CORES.verde];

  botaoComparacao.setAttribute("aria-pressed", String(estado.comparacaoAtiva));
  botaoTerritorios.setAttribute("aria-pressed", String(estado.territoriosAtivos));
  document.getElementById("estado-limites-ivel").textContent = estado.territoriosAtivos
    ? "Limites dos 12 territórios destacados"
    : "Limites municipais";
  document.getElementById("ivel-mapa-instrucao").textContent = estado.comparacaoAtiva
    ? "Selecione até três municípios"
    : "Selecione um município";

  painel.hidden = !estado.comparacaoAtiva;
  const instrucao = document.getElementById("instrucao-comparacao");
  instrucao.textContent = estado.avisoComparacao
    || "Selecione até três municípios no mapa, no ranking ou no campo Município.";
  instrucao.classList.toggle("aviso", Boolean(estado.avisoComparacao));
  lista.replaceChildren();

  estado.municipiosComparacao.forEach((codigo, indice) => {
    const municipio = dados.municipiosPorCodigo.get(codigo);
    if (!municipio) return;
    const item = document.createElement("span");
    item.className = "municipio-comparacao";
    item.style.color = cores[indice];
    item.append(document.createTextNode(municipio.municipio));
    const remover = document.createElement("button");
    remover.type = "button";
    remover.textContent = "×";
    remover.setAttribute("aria-label", `Remover ${municipio.municipio} da comparação`);
    remover.addEventListener("click", () => removerMunicipioComparacao(codigo));
    item.appendChild(remover);
    lista.appendChild(item);
  });
}

function atualizarCampoMunicipio() {
  const municipio = dados.municipiosPorCodigo.get(estado.codigoMunicipio);
  document.getElementById("municipio-selecionado").textContent =
    municipio?.municipio ?? "Todos os municípios";
  document.getElementById("filtro-municipio").value = "";
}

function atualizarResumoSelecao() {
  if (estado.aba === "aptidao") {
    const nivel = estado.nivelAptidao === "municipios" ? "Municípios" : "Territórios";
    document.getElementById("resumo-selecao").textContent = `${nivel} · ${estado.mapaAptidao}`;
    return;
  }
  const municipio = dados.municipiosPorCodigo.get(estado.codigoMunicipio);
  const recorte = estado.aba === "geral"
    ? "Piauí"
    : (municipio?.municipio ?? (
      estado.aba === "ivel" && estado.territorioSelecionado
        ? estado.territorioSelecionado
        : "Todos os municípios"
    ));
  const periodoResumo = estado.aba === "qualidade" ? "2023–2025" : estado.ano;
  document.getElementById("resumo-selecao").textContent = `${recorte} · ${periodoResumo}`;
}

function numero(valor, casas = 0) {
  if (valor === null || valor === undefined || Number.isNaN(Number(valor))) return "—";
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  }).format(Number(valor));
}

function quebrarRotulo(valor, limite = 22) {
  const linhas = [];
  let atual = "";
  String(valor).split(" ").forEach((palavra) => {
    const candidato = atual ? `${atual} ${palavra}` : palavra;
    if (atual && candidato.length > limite) {
      linhas.push(atual);
      atual = palavra;
    } else {
      atual = candidato;
    }
  });
  if (atual) linhas.push(atual);
  return linhas.join("<br>");
}

function criarAnotacaoTerritorio(item, indice) {
  const deslocamentos = [-64, -32, 0, 32, 64];
  return {
    x: Number(item.d2_d3),
    y: Number(item.area_alta_pct),
    text: quebrarRotulo(item.territorio_desenvolvimento),
    showarrow: true,
    arrowhead: 0,
    arrowcolor: "#8aa0b2",
    arrowwidth: 0.8,
    ax: deslocamentos[indice % deslocamentos.length],
    ay: -34 - (indice % 3) * 20,
    bgcolor: "rgba(255,255,255,0.82)",
    borderpad: 2,
    font: { color: CORES.texto, size: 10 },
  };
}

function percentual(valor, casas = 1) {
  return valor === null || valor === undefined ? "—" : `${numero(valor, casas)}%`;
}

function moeda(valor) {
  if (valor === null || valor === undefined || Number.isNaN(Number(valor))) return "—";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(valor));
}

function media(registros, campo) {
  const valores = registros
    .map((item) => Number(item[campo]))
    .filter((valor) => Number.isFinite(valor));
  return valores.length ? valores.reduce((total, valor) => total + valor, 0) / valores.length : null;
}

function soma(registros, campo) {
  return registros.reduce((total, item) => total + (Number(item[campo]) || 0), 0);
}

const animacoesAtivas = new Map();

function animarValor(id, valorFinal, formatador, duracao = 420) {
  const elemento = document.getElementById(id);
  if (!elemento) return;
  const anteriorId = animacoesAtivas.get(id);
  if (anteriorId) {
    cancelAnimationFrame(anteriorId);
    animacoesAtivas.delete(id);
  }
  const numeroFinal = Number(valorFinal);
  if (valorFinal === null || valorFinal === undefined || Number.isNaN(numeroFinal)) {
    delete elemento.dataset.valorNumerico;
    elemento.textContent = "—";
    return;
  }
  const valorInicial = elemento.dataset.valorNumerico !== undefined
    ? Number(elemento.dataset.valorNumerico)
    : 0;
  elemento.dataset.valorNumerico = String(numeroFinal);
  if (Math.abs(valorInicial - numeroFinal) < 1e-6) {
    elemento.textContent = formatador(numeroFinal);
    return;
  }
  const inicio = performance.now();
  function passo(agora) {
    const progresso = Math.min(1, (agora - inicio) / duracao);
    const suavizado = 1 - Math.pow(1 - progresso, 3);
    const atual = valorInicial + (numeroFinal - valorInicial) * suavizado;
    elemento.textContent = formatador(progresso < 1 ? atual : numeroFinal);
    if (progresso < 1) {
      animacoesAtivas.set(id, requestAnimationFrame(passo));
    } else {
      animacoesAtivas.delete(id);
    }
  }
  animacoesAtivas.set(id, requestAnimationFrame(passo));
}

function animarGrafico(id) {
  const elemento = document.getElementById(id);
  if (!elemento) return;
  elemento.classList.remove("grafico--animando");
  void elemento.offsetWidth;
  elemento.classList.add("grafico--animando");
}

const animacoesSerie = new Map();
const canceladoresGraficos = new Map();

function cancelarAnimacaoGrafico(id) {
  const frameId = animacoesSerie.get(id);
  if (frameId) {
    cancelAnimationFrame(frameId);
    animacoesSerie.delete(id);
  }
  const cancelar = canceladoresGraficos.get(id);
  if (cancelar) {
    cancelar();
    canceladoresGraficos.delete(id);
  }
}

function cancelarTodasAnimacoesGraficos() {
  for (const id of [...canceladoresGraficos.keys(), ...animacoesSerie.keys()]) {
    cancelarAnimacaoGrafico(id);
  }
}

function executarPlotSeguro(id, fn) {
  const elemento = document.getElementById(id);
  if (!elemento) return Promise.resolve();
  const anterior = Promise.resolve(elemento._plotPromise).catch(() => {});
  const atual = anterior.then(() => fn(elemento));
  elemento._plotPromise = atual;
  return atual;
}

function desenharSerieAnimada({ id, registros, campoValor, nome, cor }) {
  const elemento = document.getElementById(id);
  if (!elemento) return;

  cancelarAnimacaoGrafico(id);
  let cancelado = false;
  canceladoresGraficos.set(id, () => { cancelado = true; });

  const ordenados = [...registros].sort((a, b) => Number(a.ano) - Number(b.ano));
  const anos = ordenados.map((item) => Number(item.ano));
  const valores = ordenados.map((item) => Number(item[campoValor]));
  const textos = valores.map((v) => percentual(v, 2));
  const maxValor = Math.max(...valores.filter((v) => Number.isFinite(v)), 10);
  const tetoY = Math.ceil(maxValor * 1.15);

  const layout = layoutBase({
    showlegend: false,
    transition: { duration: 0 },
    margin: { l: 48, r: 18, t: 12, b: 34 },
    xaxis: {
      ...eixoBasico(),
      type: "linear",
      range: [anos[0] - 0.18, anos[anos.length - 1] + 0.18],
      tickvals: anos,
      ticktext: anos.map(String),
    },
    yaxis: { ...eixoBasico("%", true), range: [0, tetoY] },
  });

  if (anos.length < 2 || valores.some((v) => !Number.isFinite(v))) {
    Plotly.react(
      id,
      [{
        x: anos,
        y: valores,
        text: textos,
        name: nome,
        type: "scatter",
        mode: "lines+markers",
        line: { color: cor, width: 3 },
        marker: { size: 8, line: { color: "#ffffff", width: 2 } },
        hovertemplate: `%{x:.0f}<br><b>%{text}</b><extra>${nome}</extra>`,
      }],
      layout,
      CONFIG_PLOTLY,
    );
    return;
  }

  const primeiroAno = anos[0];
  const ultimoAno = anos[anos.length - 1];
  const spanAnos = ultimoAno - primeiroAno;
  const duracao = 520;
  let inicio = 0;
  let emVoo = false;

  executarPlotSeguro(id, () => {
    if (cancelado || elemento.closest("[hidden]")) return;
    return Plotly.react(
      id,
      [{
        x: [primeiroAno],
        y: [valores[0]],
        text: [textos[0]],
        name: nome,
        type: "scatter",
        mode: "lines+markers",
        line: { color: cor, width: 3 },
        marker: { size: [8], color: cor, line: { color: "#ffffff", width: 2 } },
        hovertemplate: `%{x:.0f}<br><b>%{text}</b><extra>${nome}</extra>`,
      }],
      layout,
      CONFIG_PLOTLY,
    );
  }).then(() => {
    if (cancelado || elemento.closest("[hidden]")) return;
    inicio = performance.now();
    animacoesSerie.set(id, requestAnimationFrame(passo));
  });

  function passo(agora) {
    if (cancelado || elemento.closest("[hidden]")) return;
    const progresso = Math.min(1, (agora - inicio) / duracao);
    if (emVoo && progresso < 1) {
      animacoesSerie.set(id, requestAnimationFrame(passo));
      return;
    }

    const suavizado = 1 - Math.pow(1 - progresso, 3);
    const xAtual = primeiroAno + suavizado * spanAnos;

    const xs = [];
    const ys = [];
    const ts = [];
    const sizes = [];

    for (let i = 0; i < anos.length; i += 1) {
      if (anos[i] <= xAtual + 1e-6) {
        xs.push(anos[i]);
        ys.push(valores[i]);
        ts.push(textos[i]);
        sizes.push(8);
      } else {
        const prevX = anos[i - 1];
        const prevY = valores[i - 1];
        const frac = (xAtual - prevX) / (anos[i] - prevX);
        const yInterp = prevY + (valores[i] - prevY) * frac;
        xs.push(xAtual);
        ys.push(yInterp);
        ts.push(percentual(yInterp, 2));
        sizes.push(6);
        break;
      }
    }

    emVoo = true;
    executarPlotSeguro(id, () => {
      if (cancelado || elemento.closest("[hidden]")) return;
      return Plotly.restyle(id, {
        x: [xs],
        y: [ys],
        text: [ts],
        "marker.size": [sizes],
      }, [0]);
    }).finally(() => {
      emVoo = false;
    });

    if (progresso < 1) {
      animacoesSerie.set(id, requestAnimationFrame(passo));
    } else {
      animacoesSerie.delete(id);
    }
  }
}

function desenharBarrasAnimadas(id, traces, layout, horizontal = false) {
  const elemento = document.getElementById(id);
  if (!elemento) return;

  cancelarAnimacaoGrafico(id);
  let cancelado = false;
  canceladoresGraficos.set(id, () => { cancelado = true; });

  executarPlotSeguro(id, () => {
    if (cancelado || elemento.closest("[hidden]")) return;
    return Plotly.react(id, traces, { ...layout, transition: { duration: 0 } }, CONFIG_PLOTLY);
  }).then(() => {
    if (cancelado || elemento.closest("[hidden]")) return;
    const barras = elemento.querySelectorAll(".bars .point path");
    barras.forEach((bar) => {
      bar.style.transformBox = "fill-box";
      bar.style.transformOrigin = horizontal ? "left center" : "bottom center";
      const from = horizontal ? "scaleX(0.08)" : "scaleY(0.08)";
      const to = horizontal ? "scaleX(1)" : "scaleY(1)";
      if (typeof bar.animate === "function") {
        bar.animate([{ transform: from }, { transform: to }], {
          duration: 420,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        });
      }
    });
  });
}

function desenharLinhasMultiAnimadas(id, seriesConfig, layoutBaseConfig, anos) {
  const elemento = document.getElementById(id);
  if (!elemento) return;

  cancelarAnimacaoGrafico(id);
  let cancelado = false;
  canceladoresGraficos.set(id, () => { cancelado = true; });

  const primeiroAno = anos[0];
  const ultimoAno = anos[anos.length - 1];
  const spanAnos = ultimoAno - primeiroAno;

  const layout = {
    ...layoutBaseConfig,
    transition: { duration: 0 },
    xaxis: {
      ...layoutBaseConfig.xaxis,
      type: "linear",
      range: [primeiroAno - 0.18, ultimoAno + 0.18],
      tickvals: anos,
      ticktext: anos.map(String),
    },
  };

  const tracesIniciais = seriesConfig.map((s) => ({
    ...s,
    x: [primeiroAno],
    y: [s.y[0]],
    customdata: s.customdata ? [s.customdata[0]] : undefined,
    marker: { ...s.marker, size: [s.marker?.size ?? 8] },
  }));

  const duracao = 540;
  let inicio = 0;
  let emVoo = false;
  const indices = seriesConfig.map((_, idx) => idx);

  executarPlotSeguro(id, () => {
    if (cancelado || elemento.closest("[hidden]")) return;
    return Plotly.react(id, tracesIniciais, layout, CONFIG_PLOTLY);
  }).then(() => {
    if (cancelado || elemento.closest("[hidden]")) return;
    inicio = performance.now();
    animacoesSerie.set(id, requestAnimationFrame(passo));
  });

  function passo(agora) {
    if (cancelado || elemento.closest("[hidden]")) return;
    const progresso = Math.min(1, (agora - inicio) / duracao);
    if (emVoo && progresso < 1) {
      animacoesSerie.set(id, requestAnimationFrame(passo));
      return;
    }

    const suavizado = 1 - Math.pow(1 - progresso, 3);
    const xAtual = primeiroAno + suavizado * spanAnos;

    const xsTodos = [];
    const ysTodos = [];
    const customTodos = [];
    const sizesTodos = [];

    for (let sIdx = 0; sIdx < seriesConfig.length; sIdx += 1) {
      const s = seriesConfig[sIdx];
      const baseSize = s.marker?.size ?? 8;
      const xs = [];
      const ys = [];
      const cs = [];
      const sizes = [];

      for (let i = 0; i < anos.length; i += 1) {
        if (anos[i] <= xAtual + 1e-6) {
          xs.push(anos[i]);
          ys.push(s.y[i]);
          if (s.customdata) cs.push(s.customdata[i]);
          sizes.push(baseSize);
        } else {
          const prevX = anos[i - 1];
          const prevY = s.y[i - 1];
          const frac = (xAtual - prevX) / (anos[i] - prevX);
          const yInterp = prevY + (s.y[i] - prevY) * frac;
          xs.push(xAtual);
          ys.push(yInterp);
          if (s.customdata) cs.push(s.customdata[i]);
          sizes.push(Math.max(5, baseSize - 2));
          break;
        }
      }

      xsTodos.push(xs);
      ysTodos.push(ys);
      customTodos.push(cs);
      sizesTodos.push(sizes);
    }

    emVoo = true;
    executarPlotSeguro(id, () => {
      if (cancelado || elemento.closest("[hidden]")) return;
      return Plotly.restyle(id, {
        x: xsTodos,
        y: ysTodos,
        customdata: customTodos,
        "marker.size": sizesTodos,
      }, indices);
    }).finally(() => {
      emVoo = false;
    });

    if (progresso < 1) {
      animacoesSerie.set(id, requestAnimationFrame(passo));
    } else {
      animacoesSerie.delete(id);
    }
  }
}

function desenharRadarAnimado(id, tracesRadar, layoutRadar) {
  const elemento = document.getElementById(id);
  if (!elemento) return;

  cancelarAnimacaoGrafico(id);
  let cancelado = false;
  canceladoresGraficos.set(id, () => { cancelado = true; });

  const alvos = tracesRadar.slice(1).map((t) => [...t.r]);
  const iniciais = alvos.map((alvo, idx) => {
    const prev = elemento._valoresRadarAtuais?.[idx];
    return prev && prev.length === alvo.length ? [...prev] : alvo.map(() => 0);
  });
  elemento._valoresRadarAtuais = iniciais.map((arr) => [...arr]);

  const tracesIniciais = [
    tracesRadar[0],
    ...tracesRadar.slice(1).map((trace, idx) => ({
      ...trace,
      r: iniciais[idx],
      text: iniciais[idx].map((v) => numero(v, 2)),
    })),
  ];

  const indices = tracesRadar.slice(1).map((_, idx) => idx + 1);
  const duracao = 480;
  let inicio = 0;
  let emVoo = false;

  executarPlotSeguro(id, () => {
    if (cancelado || elemento.closest("[hidden]")) return;
    return Plotly.react(id, tracesIniciais, layoutRadar, CONFIG_PLOTLY);
  }).then(() => {
    if (!indices.length || cancelado || elemento.closest("[hidden]")) return;
    inicio = performance.now();
    animacoesSerie.set(id, requestAnimationFrame(passo));
  });

  function passo(agora) {
    if (cancelado || elemento.closest("[hidden]")) return;
    const progresso = Math.min(1, (agora - inicio) / duracao);
    if (emVoo && progresso < 1) {
      animacoesSerie.set(id, requestAnimationFrame(passo));
      return;
    }

    const suavizado = 1 - Math.pow(1 - progresso, 3);

    const rFrames = [];
    const textFrames = [];

    for (let i = 0; i < alvos.length; i += 1) {
      const rAtual = alvos[i].map((fim, k) => {
        const ini = iniciais[i][k];
        return ini + (fim - ini) * suavizado;
      });
      elemento._valoresRadarAtuais[i] = rAtual;
      rFrames.push(rAtual);
      textFrames.push(rAtual.map((v) => numero(v, 2)));
    }

    emVoo = true;
    executarPlotSeguro(id, () => {
      if (cancelado || elemento.closest("[hidden]")) return;
      return Plotly.restyle(id, { r: rFrames, text: textFrames }, indices);
    }).finally(() => {
      emVoo = false;
    });

    if (progresso < 1) {
      animacoesSerie.set(id, requestAnimationFrame(passo));
    } else {
      animacoesSerie.delete(id);
    }
  }
}

function desenharBarrasAnimadas(id, traces, layout, horizontal = false) {
  const elemento = document.getElementById(id);
  if (!elemento) return;

  const anterior = animacoesSerie.get(id);
  if (anterior) {
    cancelAnimationFrame(anterior);
    animacoesSerie.delete(id);
  }
  if (elemento._cancelarAnimacaoBarras) {
    elemento._cancelarAnimacaoBarras();
  }

  let cancelado = false;
  elemento._cancelarAnimacaoBarras = () => { cancelado = true; };

  const eixo = horizontal ? "x" : "y";
  const alvos = traces.map((t) => [...t[eixo]]);

  const tracesIniciais = traces.map((t, idx) => {
    if (t.type === "bar") {
      return { ...t, [eixo]: alvos[idx].map((v) => Math.max(v * 0.15, 0.01)) };
    }
    return { ...t, [eixo]: alvos[idx].map((v) => Math.max(v * 0.15, horizontal ? 0.08 : 6)) };
  });

  const duracao = 380;
  let inicio = 0;
  let emVoo = false;
  const todosIndices = traces.map((_, idx) => idx);

  Plotly.react(id, tracesIniciais, { ...layout, transition: { duration: 0 } }, CONFIG_PLOTLY).then(() => {
    if (cancelado) return;
    inicio = performance.now();
    animacoesSerie.set(id, requestAnimationFrame(passo));
  });

  function passo(agora) {
    if (cancelado) return;
    const progresso = Math.min(1, (agora - inicio) / duracao);
    if (emVoo && progresso < 1) {
      animacoesSerie.set(id, requestAnimationFrame(passo));
      return;
    }

    const suavizado = 1 - Math.pow(1 - progresso, 3);
    const fator = 0.15 + 0.85 * suavizado;

    const frameValores = traces.map((t, idx) =>
      progresso < 1 ? alvos[idx].map((v) => v * fator) : [...alvos[idx]],
    );

    emVoo = true;
    Plotly.restyle(id, { [eixo]: frameValores }, todosIndices).finally(() => {
      emVoo = false;
    });

    if (progresso < 1) {
      animacoesSerie.set(id, requestAnimationFrame(passo));
    } else {
      animacoesSerie.delete(id);
    }
  }
}

function desenharLinhasMultiAnimadas(id, seriesConfig, layoutBaseConfig, anos) {
  const elemento = document.getElementById(id);
  if (!elemento) return;

  const anterior = animacoesSerie.get(id);
  if (anterior) {
    cancelAnimationFrame(anterior);
    animacoesSerie.delete(id);
  }

  const primeiroAno = anos[0];
  const ultimoAno = anos[anos.length - 1];
  const spanAnos = ultimoAno - primeiroAno;

  const layout = {
    ...layoutBaseConfig,
    transition: { duration: 0 },
    xaxis: {
      ...layoutBaseConfig.xaxis,
      type: "linear",
      range: [primeiroAno - 0.18, ultimoAno + 0.18],
      tickvals: anos,
      ticktext: anos.map(String),
    },
  };

  const tracesIniciais = seriesConfig.map((s) => ({
    ...s,
    x: [primeiroAno],
    y: [s.y[0]],
    customdata: s.customdata ? [s.customdata[0]] : undefined,
    marker: { ...s.marker, size: [s.marker?.size ?? 8] },
  }));

  const duracao = 540;
  let inicio = 0;
  const indices = seriesConfig.map((_, idx) => idx);

  Plotly.react(id, tracesIniciais, layout, CONFIG_PLOTLY).then(() => {
    inicio = performance.now();
    animacoesSerie.set(id, requestAnimationFrame(passo));
  });

  function passo(agora) {
    const progresso = Math.min(1, (agora - inicio) / duracao);
    const suavizado = 1 - Math.pow(1 - progresso, 3);
    const xAtual = primeiroAno + suavizado * spanAnos;

    const xsTodos = [];
    const ysTodos = [];
    const customTodos = [];
    const sizesTodos = [];

    for (let sIdx = 0; sIdx < seriesConfig.length; sIdx += 1) {
      const s = seriesConfig[sIdx];
      const baseSize = s.marker?.size ?? 8;
      const xs = [];
      const ys = [];
      const cs = [];
      const sizes = [];

      for (let i = 0; i < anos.length; i += 1) {
        if (anos[i] <= xAtual + 1e-6) {
          xs.push(anos[i]);
          ys.push(s.y[i]);
          if (s.customdata) cs.push(s.customdata[i]);
          sizes.push(baseSize);
        } else {
          const prevX = anos[i - 1];
          const prevY = s.y[i - 1];
          const frac = (xAtual - prevX) / (anos[i] - prevX);
          const yInterp = prevY + (s.y[i] - prevY) * frac;
          xs.push(xAtual);
          ys.push(yInterp);
          if (s.customdata) cs.push(s.customdata[i]);
          sizes.push(Math.max(5, baseSize - 2));
          break;
        }
      }

      xsTodos.push(xs);
      ysTodos.push(ys);
      customTodos.push(cs);
      sizesTodos.push(sizes);
    }

    Plotly.restyle(id, {
      x: xsTodos,
      y: ysTodos,
      customdata: customTodos,
      "marker.size": sizesTodos,
    }, indices);

    if (progresso < 1) {
      animacoesSerie.set(id, requestAnimationFrame(passo));
    } else {
      animacoesSerie.delete(id);
    }
  }
}

function layoutBase(extra = {}) {
  return {
    paper_bgcolor: "rgba(0,0,0,0)",
    plot_bgcolor: "rgba(0,0,0,0)",
    font: { family: "Inter, Arial, Helvetica, sans-serif", color: CORES.texto, size: 12 },
    margin: { l: 50, r: 20, t: 22, b: 48 },
    hoverlabel: {
      bgcolor: "#062b5f",
      bordercolor: "#0b4ea2",
      font: { family: "Inter, Arial, Helvetica, sans-serif", color: "#ffffff", size: 12.5 },
      align: "left",
      namelength: -1,
    },
    transition: { duration: 420, easing: "cubic-in-out" },
    dragmode: false,
    ...extra,
  };
}

function eixoBasico(titulo = "", comGrade = false) {
  return {
    title: { text: titulo, font: { size: 11, color: "#4a5a70" } },
    showgrid: comGrade,
    gridcolor: "#edf2f7",
    gridwidth: 1,
    zeroline: false,
    fixedrange: true,
    tickfont: { size: 11, color: "#4a5a70" },
    automargin: true,
  };
}

function renderizarGeral() {
  const populacao = dados.gerais.populacao_2022.find((item) =>
    normalizarBusca(item.categoria).includes("total"),
  );
  const unidadesAno = dados.gerais.unidades_consumidoras.find((item) => item.ano === estado.ano)
    ?? dados.gerais.unidades_consumidoras.at(-1);
  const acessoPiaui = dados.gerais.acesso_energia.find(
    (item) => normalizarBusca(item.recorte) === "piaui" && item.ano === estado.ano,
  );

  animarValor("geral-populacao", populacao.quantidade, (v) => numero(Math.round(v)));
  animarValor("geral-unidades", unidadesAno.unidades_residenciais, (v) => numero(Math.round(v)));
  document.getElementById("geral-unidades-ano").textContent = String(unidadesAno.ano);
  animarValor("geral-acesso", acessoPiaui.percentual, (v) => percentual(v, 1));
  document.getElementById("geral-acesso-absoluto").textContent =
    `(${numero(acessoPiaui.estimativa_moradores)})`;
  document.getElementById("geral-acesso-ano").textContent = String(estado.ano);
  animarValor("geral-baixa-renda", unidadesAno.unidades_baixa_renda, (v) => numero(Math.round(v)));
  document.getElementById("geral-baixa-renda-ano").textContent = String(unidadesAno.ano);

  if (estado.geralGraficosRenderizados) return;
  estado.geralGraficosRenderizados = true;

  const maxUnidades = Math.max(
    ...dados.gerais.unidades_consumidoras.map((i) => Math.max(i.unidades_residenciais, i.unidades_baixa_renda)),
    1,
  );
  desenharBarrasAnimadas(
    "grafico-unidades",
    [
      {
        x: dados.gerais.unidades_consumidoras.map((item) => Number(item.ano)),
        y: dados.gerais.unidades_consumidoras.map((item) => item.unidades_residenciais),
        text: dados.gerais.unidades_consumidoras.map((item) => numero(item.unidades_residenciais)),
        name: "Residenciais totais",
        type: "bar",
        marker: { color: CORES.azul, cornerradius: 6 },
        textfont: { color: "#ffffff", size: 11.5 },
        hovertemplate: "%{x:.0f}<br><b>%{text}</b><extra>Residenciais totais</extra>",
      },
      {
        x: dados.gerais.unidades_consumidoras.map((item) => Number(item.ano)),
        y: dados.gerais.unidades_consumidoras.map((item) => item.unidades_baixa_renda),
        text: dados.gerais.unidades_consumidoras.map((item) => numero(item.unidades_baixa_renda)),
        name: "Baixa renda",
        type: "bar",
        marker: { color: CORES.amarelo, cornerradius: 6 },
        textfont: { color: CORES.texto, size: 11.5 },
        hovertemplate: "%{x:.0f}<br><b>%{text}</b><extra>Baixa renda</extra>",
      },
    ],
    layoutBase({
      barmode: "group",
      bargap: 0.24,
      bargroupgap: 0.12,
      legend: { orientation: "h", y: 1.15, x: 0 },
      xaxis: {
        ...eixoBasico(),
        type: "linear",
        tickvals: [2023, 2024, 2025],
        ticktext: ["2023", "2024", "2025"],
      },
      yaxis: { ...eixoBasico("", true), tickformat: ".2s", range: [0, maxUnidades * 1.12] },
    }),
  );

  const recortes = ["Brasil", "Nordeste", "Piauí"];
  const seriePiaui = dados.gerais.acesso_energia.filter(
    (item) => normalizarBusca(item.recorte) === "piaui",
  );
  const anosAcesso = [2023, 2024, 2025];
  desenharLinhasMultiAnimadas(
    "grafico-acesso",
    recortes.map((recorte, indice) => {
      const serie = dados.gerais.acesso_energia.filter(
        (item) => normalizarBusca(item.recorte) === normalizarBusca(recorte),
      );
      const cores = [CORES.verde, CORES.azulEscuro, CORES.vermelho];
      return {
        x: serie.map((item) => Number(item.ano)),
        y: serie.map((item) => item.percentual),
        customdata: serie.map((item) => numero(item.estimativa_moradores)),
        name: recorte,
        type: "scatter",
        mode: "lines+markers",
        line: { color: cores[indice], width: recorte === "Piauí" ? 3.5 : 2.2, shape: "spline", smoothing: 0.35 },
        marker: {
          size: recorte === "Piauí" ? 10 : 7.5,
          color: cores[indice],
          line: { color: "#ffffff", width: 2 },
        },
        hovertemplate: [
          "%{x:.0f}",
          "<br><b>%{y:.1f}%</b>",
          "<br>Estimativa: %{customdata} moradores",
          "<extra>%{fullData.name}</extra>",
        ].join(""),
      };
    }),
    layoutBase({
      legend: { orientation: "h", y: 1.15, x: 0 },
      xaxis: { ...eixoBasico() },
      yaxis: { ...eixoBasico("%", true), range: [99.2, 100] },
      annotations: seriePiaui.map((item) => ({
        x: Number(item.ano),
        y: item.percentual,
        text: `<b>${percentual(item.percentual, 1)}</b>`,
        showarrow: false,
        yshift: -23,
        bgcolor: "#fef2f2",
        bordercolor: "#fecaca",
        borderwidth: 1,
        borderpad: 4,
        font: { family: "Inter, Arial, Helvetica, sans-serif", color: "#b91c1c", size: 11 },
      })),
    }),
    anosAcesso,
  );

  const disponibilidade = dados.gerais.disponibilidade_2025
    .filter(
      (item) => normalizarBusca(item.indicador) === "disponibilidade parcial ou irregular",
    )
    .sort((a, b) => b.percentual - a.percentual);
  const corDisponibilidade = {
    piaui: CORES.vermelho,
    nordeste: CORES.azulEscuro,
    brasil: CORES.verde,
  };
  desenharBarrasAnimadas(
    "grafico-disponibilidade",
    [
      {
        x: disponibilidade.map((item) => item.percentual),
        y: disponibilidade.map((item) => item.recorte),
        text: disponibilidade.map((item) => numero(item.estimativa_domicilios)),
        customdata: disponibilidade.map((item) => numero(item.estimativa_domicilios)),
        type: "bar",
        orientation: "h",
        marker: {
          color: disponibilidade.map((item) => corDisponibilidade[normalizarBusca(item.recorte)]),
          cornerradius: 6,
        },
        textposition: "inside",
        insidetextanchor: "middle",
        textfont: { color: "#ffffff", size: 12 },
        cliponaxis: false,
        hovertemplate: "%{y}<br><b>%{x:.1f}%</b><br>Estimativa: %{customdata} domicílios<extra></extra>",
      },
      {
        x: disponibilidade.map((item) => item.percentual + 0.06),
        y: disponibilidade.map((item) => item.recorte),
        text: disponibilidade.map((item) => `<b>${percentual(item.percentual, 1)}</b>`),
        type: "scatter",
        mode: "text",
        textposition: "middle right",
        textfont: { color: CORES.texto, size: 12 },
        cliponaxis: false,
        hoverinfo: "skip",
        showlegend: false,
      },
    ],
    layoutBase({
      showlegend: false,
      bargap: 0.32,
      margin: { l: 85, r: 56, t: 18, b: 20 },
      xaxis: { ...eixoBasico(), range: [0, 2.7], visible: false },
      yaxis: {
        ...eixoBasico(),
        autorange: "reversed",
        categoryorder: "array",
        categoryarray: disponibilidade.map((item) => item.recorte),
        tickfont: { size: 12, color: CORES.texto },
      },
    }),
    true,
  );

  const fruicaoPiaui = dados.gerais.fruicao_2025.filter(
    (item) => normalizarBusca(item.recorte) === "piaui",
  );
  const equipamentos = [
    ["microcomputador", "Sem microcomputador"],
    ["maquina de lavar", "Sem máquina de lavar"],
    ["televisao", "Sem televisão"],
    ["geladeira", "Sem geladeira"],
  ];
  const fruicao = equipamentos.map(([chave, rotulo]) => {
    const registro = fruicaoPiaui.find((item) =>
      normalizarBusca(item.indicador).includes(chave),
    );
    return { ...registro, rotulo };
  });
  desenharBarrasAnimadas(
    "grafico-fruicao",
    [
      {
        x: fruicao.map((item) => item.rotulo),
        y: fruicao.map((item) => item.percentual),
        text: fruicao.map((item) =>
          normalizarBusca(item.rotulo).includes("geladeira")
            ? ""
            : numero(item.estimativa_domicilios)),
        customdata: fruicao.map((item) => [
          percentual(item.percentual, 1),
          numero(item.estimativa_domicilios),
        ]),
        type: "bar",
        marker: { color: CORES.azul, cornerradius: 6 },
        textposition: "inside",
        insidetextanchor: "middle",
        textfont: { color: "#ffffff", size: 12 },
        cliponaxis: false,
        hovertemplate: "%{x}<br><b>%{customdata[1]} domicílios</b><br>%{customdata[0]}<extra></extra>",
      },
      {
        x: fruicao.map((item) => item.rotulo),
        y: fruicao.map((item) => item.percentual + 2.2),
        text: fruicao.map((item) =>
          normalizarBusca(item.rotulo).includes("geladeira")
            ? `${numero(item.estimativa_domicilios)} (${percentual(item.percentual, 1)})`
            : percentual(item.percentual, 1)),
        type: "scatter",
        mode: "text",
        textposition: "top center",
        textfont: { color: CORES.texto, size: 12 },
        cliponaxis: false,
        hoverinfo: "skip",
        showlegend: false,
      },
    ],
    layoutBase({
      showlegend: false,
      uniformtext: { minsize: 10, mode: "show" },
      margin: { l: 50, r: 20, t: 18, b: 86 },
      xaxis: { ...eixoBasico(), type: "category", tickfont: { size: 12 } },
      yaxis: { ...eixoBasico("%", true), range: [0, 90] },
    }),
  );
}

function registroContinuidade(codigo, ano) {
  return dados.continuidade.find(
    (item) => item.codigo_ibge === codigo && Number(item.ano) === Number(ano),
  );
}

function registrosContinuidadeReferencia() {
  const unicos = new Map();
  dados.continuidade.forEach((item) => {
    if (!unicos.has(item.codigo_ibge)) unicos.set(item.codigo_ibge, item);
  });
  return [...unicos.values()];
}

function renderizarQualidade() {
  const registrosReferencia = registrosContinuidadeReferencia();
  const todos = !estado.codigoMunicipio;
  const registro = todos
    ? {
        continuidade_d2_referencia: media(
          registrosReferencia,
          "continuidade_d2_referencia",
        ),
        classificacao_continuidade_referencia: null,
      }
    : registrosReferencia.find((item) => item.codigo_ibge === estado.codigoMunicipio);
  const ranking = [...registrosReferencia].sort(
    (a, b) => a.continuidade_d2_referencia - b.continuidade_d2_referencia,
  );
  const posicao = todos
    ? null
    : ranking.findIndex((item) => item.codigo_ibge === estado.codigoMunicipio) + 1;

  document.getElementById("qualidade-referencia").textContent = "Referência: 2023–2025";
  const ordemCrescente = estado.ordemQualidade === "crescente";
  document.getElementById("qualidade-ranking-ano").textContent = ordemCrescente
    ? "Ordem crescente · mais favoráveis · 2023–2025"
    : "Ordem decrescente · mais desfavoráveis · 2023–2025";
  document.getElementById("ordem-ranking-qualidade").value = estado.ordemQualidade;
  animarValor("qualidade-d2", registro.continuidade_d2_referencia, (v) => numero(v, 2));
  document.getElementById("qualidade-classe").textContent = todos
    ? "média municipal"
    : registro.classificacao_continuidade_referencia;
  animarValor("qualidade-posicao", posicao, (v) => `${Math.round(v)}ª`);

  document.getElementById("qualidade-mapa-instrucao").textContent = !todos
    ? `${registro.municipio} selecionado`
    : "Selecione um município";
  document.getElementById("limpar-foco-qualidade").hidden = todos;

  criarMapaCoropletico({
    id: "mapa-qualidade",
    registros: registrosReferencia,
    campoValor: "continuidade_d2_referencia",
    tituloValor: "Indicador de qualidade do serviço elétrico",
    unidade: "pontos",
    escala: [[0, "#eff3ff"], [0.25, "#bdd7e7"], [0.5, "#6baed6"], [0.75, "#3182bd"], [1, "#08519c"]],
    reversa: false,
    campoClasse: "classificacao_continuidade_referencia",
    codigosDestacados: estado.codigoMunicipio ? new Set([estado.codigoMunicipio]) : null,
    codigoFoco: estado.codigoMunicipio || null,
    corDestaque: CORES.azulEscuro,
  });

  const graficoRanking = document.getElementById("grafico-ranking-qualidade");
  graficoRanking.style.height = `${Math.max(360, registrosReferencia.length * 28)}px`;
  criarRanking({
    id: "grafico-ranking-qualidade",
    registros: registrosReferencia,
    campoValor: "continuidade_d2_referencia",
    cor: CORES.azul,
    unidade: "pontos",
    menoresPrimeiro: ordemCrescente,
    fonteMunicipios: 12,
  });
}

function registroInclusao(codigo, ano) {
  return dados.inclusao.find(
    (item) => item.codigo_ibge === codigo && Number(item.ano) === Number(ano),
  );
}

function registroDependencia(codigo, ano) {
  return dados.dependencia.find(
    (item) => item.codigo_ibge === codigo && Number(item.ano) === Number(ano),
  );
}

function agregarInclusao(registros, ano) {
  const elegiveis = soma(registros, "familias_elegiveis");
  const beneficiarias = soma(registros, "unidades_beneficiarias");
  return {
    ano,
    familias_elegiveis: elegiveis,
    unidades_beneficiarias: beneficiarias,
    cobertura_tarifa_social_percentual: elegiveis ? (beneficiarias / elegiveis) * 100 : null,
  };
}

function agregarDependencia(registros, ano) {
  const residenciais = soma(registros, "unidades_residenciais");
  const beneficiarias = soma(registros, "unidades_beneficiarias");
  return {
    ano,
    unidades_residenciais: residenciais,
    unidades_beneficiarias: beneficiarias,
    dependencia_tarifaria_percentual: residenciais ? (beneficiarias / residenciais) * 100 : null,
  };
}

function renderizarTarifa() {
  const ano = estado.ano;
  const todos = !estado.codigoMunicipio;
  const municipio = dados.municipiosPorCodigo.get(estado.codigoMunicipio);
  const inclusoesAno = dados.inclusao.filter((item) => Number(item.ano) === ano);
  const dependenciasAno = dados.dependencia.filter((item) => Number(item.ano) === ano);
  const inclusao = todos
    ? agregarInclusao(inclusoesAno, ano)
    : registroInclusao(estado.codigoMunicipio, ano);
  const dependencia = todos
    ? agregarDependencia(dependenciasAno, ano)
    : registroDependencia(estado.codigoMunicipio, ano);
  document.getElementById("tarifa-referencia").textContent = `Ano: ${ano}`;
  const aptasNaoBeneficiadas = Math.max(
    0,
    Number(inclusao.familias_elegiveis) - Number(inclusao.unidades_beneficiarias),
  );
  animarValor("tarifa-elegiveis", aptasNaoBeneficiadas, (v) => numero(Math.round(v)));
  animarValor("tarifa-beneficiarias", inclusao.unidades_beneficiarias, (v) => numero(Math.round(v)));
  animarValor("tarifa-cobertura", inclusao.cobertura_tarifa_social_percentual, (v) => percentual(v, 2));
  animarValor("tarifa-dependencia", dependencia.dependencia_tarifaria_percentual, (v) => percentual(v, 2));
  document.getElementById("tarifa-elegiveis-ano").textContent = String(ano);
  document.getElementById("tarifa-beneficiarias-ano").textContent = String(ano);
  const rotuloMunicipio = todos ? "Todos os municípios" : municipio.municipio;
  document.getElementById("tarifa-municipio-cobertura").textContent = rotuloMunicipio;
  document.getElementById("tarifa-municipio-dependencia").textContent = rotuloMunicipio;
  const recorte = todos ? "total estadual" : "município selecionado";
  document.getElementById("tarifa-cobertura-recorte").textContent = recorte;
  document.getElementById("tarifa-dependencia-recorte").textContent = recorte;

  const coberturaAtiva = estado.indicadorTarifa === "cobertura";
  const registrosAno = coberturaAtiva ? inclusoesAno : dependenciasAno;
  const campo = coberturaAtiva
    ? "cobertura_tarifa_social_percentual"
    : "dependencia_tarifaria_percentual";
  const titulo = coberturaAtiva ? "Cobertura estimada da Tarifa Social" : "Dependência tarifária";
  const cor = coberturaAtiva ? CORES.verde : CORES.vermelho;
  const escala = coberturaAtiva
    ? [[0, "#edf8e9"], [0.35, "#bae4b3"], [0.7, "#74c476"], [1, "#238b45"]]
    : [[0, "#fff5f0"], [0.35, "#fcbba1"], [0.7, "#fb6a4a"], [1, "#cb181d"]];

  document.getElementById("tarifa-mapa-titulo").textContent = titulo;
  document.getElementById("tarifa-ranking-subtitulo").textContent = `${
    coberturaAtiva ? "Cobertura" : "Dependência"
  } · ${ano}`;

  document.getElementById("tarifa-mapa-instrucao").textContent = !todos
    ? `${rotuloMunicipio} selecionado`
    : "Selecione um município";
  document.getElementById("limpar-foco-tarifa").hidden = todos;

  criarMapaCoropletico({
    id: "mapa-tarifa",
    registros: registrosAno,
    campoValor: campo,
    tituloValor: titulo,
    unidade: "%",
    escala,
    reversa: false,
    codigosDestacados: estado.codigoMunicipio ? new Set([estado.codigoMunicipio]) : null,
    codigoFoco: estado.codigoMunicipio || null,
    corDestaque: coberturaAtiva ? CORES.verde : CORES.vermelho,
  });

  const serieInclusao = todos
    ? [2023, 2024, 2025].map((anoSerie) =>
        agregarInclusao(
          dados.inclusao.filter((item) => Number(item.ano) === anoSerie),
          anoSerie,
        ),
      )
    : dados.inclusao.filter((item) => item.codigo_ibge === estado.codigoMunicipio);
  const serieDependencia = todos
    ? [2023, 2024, 2025].map((anoSerie) =>
        agregarDependencia(
          dados.dependencia.filter((item) => Number(item.ano) === anoSerie),
          anoSerie,
        ),
      )
    : dados.dependencia.filter((item) => item.codigo_ibge === estado.codigoMunicipio);
  desenharSerieAnimada({
    id: "grafico-serie-cobertura",
    registros: serieInclusao,
    campoValor: "cobertura_tarifa_social_percentual",
    nome: "Cobertura",
    cor: CORES.verde,
  });

  desenharSerieAnimada({
    id: "grafico-serie-dependencia",
    registros: serieDependencia,
    campoValor: "dependencia_tarifaria_percentual",
    nome: "Dependência",
    cor: CORES.vermelho,
  });

  const ranking = [...registrosAno].sort((a, b) => b[campo] - a[campo]).slice(0, 15);
  criarRanking({
    id: "grafico-ranking-tarifa",
    registros: ranking,
    campoValor: campo,
    cor,
    unidade: "%",
    fonteMunicipios: 13,
    ocultarEixoX: true,
  });
}

function renderizarIvel() {
  atualizarControlesIvel();
  const todos = !estado.codigoMunicipio;
  const registro = todos
    ? {
        municipio: "Todos os municípios",
        ivel_2025: media(dados.ivel, "ivel_2025"),
        classificacao_ivel: "Média municipal",
        qualidade_servico: media(dados.ivel, "qualidade_servico"),
        insuficiencia_renda: media(dados.ivel, "insuficiencia_renda"),
        dependencia_tarifaria_ivel: media(dados.ivel, "dependencia_tarifaria_ivel"),
      }
    : dados.ivelPorCodigo.get(estado.codigoMunicipio);
  const municipio = dados.municipiosPorCodigo.get(estado.codigoMunicipio);
  const ranking = [...dados.ivel].sort((a, b) => b.ivel_2025 - a.ivel_2025);
  const posicao = todos
    ? null
    : ranking.findIndex((item) => item.codigo_ibge === estado.codigoMunicipio) + 1;
  const limite = dados.gerais.ivel_2025.limite_classe_muito_alta;

  document.getElementById("ivel-posicao").textContent = posicao
    ? `${posicao}ª posição estadual`
    : "Média dos 224 municípios";
  document.getElementById("ivel-municipio").textContent = registro.municipio;
  document.getElementById("ivel-territorio").textContent = todos
    ? "Piauí"
    : municipio.territorio_desenvolvimento;
  animarValor("ivel-valor", registro.ivel_2025, (v) => numero(v, 2));
  document.getElementById("ivel-classe").textContent = todos
    ? "Vulnerabilidade elétrica média municipal"
    : `Vulnerabilidade elétrica ${registro.classificacao_ivel.toLocaleLowerCase("pt-BR")}`;
  const classeIvel = todos ? "" : normalizarBusca(registro.classificacao_ivel);
  const destaqueMuitoBaixa = classeIvel === "muito baixa";
  const sinalIvel = document.getElementById("ivel-sinal");
  const sinal = todos
    ? { texto: "Média municipal", classe: "neutro" }
    : {
        texto: registro.classificacao_ivel,
        classe: classeIvel.replaceAll(" ", "-"),
      };
  sinalIvel.textContent = sinal.texto;
  sinalIvel.className = `sinal-ivel sinal-ivel--${sinal.classe}`;
  const perfilIvel = document.querySelector(".perfil-ivel");
  perfilIvel.classList.remove(
    "perfil-ivel--muito-baixa",
    "perfil-ivel--baixa",
    "perfil-ivel--media",
    "perfil-ivel--alta",
    "perfil-ivel--muito-alta",
  );
  if (!todos && sinal.classe) {
    perfilIvel.classList.add(`perfil-ivel--${sinal.classe}`);
  }
  animarValor("ivel-qualidade", registro.qualidade_servico, (v) => numero(v, 2));
  animarValor("ivel-renda", registro.insuficiencia_renda, (v) => numero(v, 2));
  animarValor("ivel-dependencia", registro.dependencia_tarifaria_ivel, (v) => numero(v, 2));
  document.getElementById("ivel-perfil").textContent = classificarPerfilIvel(registro, limite);
  atualizarDetalheRenda(registro);

  const eixos = ["Qualidade", "Renda", "Dependência", "Qualidade"];
  const referencia = [limite, limite, limite, limite];
  const coresComparacao = [CORES.azul, CORES.vermelho, CORES.verde];
  const registrosRadar = estado.comparacaoAtiva && estado.municipiosComparacao.length
    ? estado.municipiosComparacao
      .map((codigo) => dados.ivelPorCodigo.get(codigo))
      .filter(Boolean)
    : [registro];
  const tracesRadar = [
    {
      type: "scatterpolar",
      r: referencia,
      theta: eixos,
      mode: "lines",
      name: `Limite muito alta (${numero(limite, 2)})`,
      line: { color: CORES.cinza, width: 2, dash: "dot" },
      hoverinfo: "skip",
      showlegend: false,
    },
    ...registrosRadar.map((item, indice) => {
      const valores = [
        item.qualidade_servico,
        item.insuficiencia_renda,
        item.dependencia_tarifaria_ivel,
        item.qualidade_servico,
      ];
      const cor = coresComparacao[indice] ?? CORES.azul;
      return {
        type: "scatterpolar",
        r: valores,
        theta: eixos,
        mode: "lines+markers",
        fill: "toself",
        fillcolor: corComTransparencia(cor, 0.12),
        name: item.municipio,
        line: { color: cor, width: 3 },
        marker: { size: 8, color: cor },
        text: valores.map((valor) => numero(valor, 2)),
        hovertemplate: "%{theta}<br><b>%{text}</b><extra>%{fullData.name}</extra>",
      };
    }),
  ];

  const layoutRadar = layoutBase({
    transition: { duration: 0 },
    margin: { l: 45, r: 45, t: 28, b: registrosRadar.length > 1 ? 62 : 42 },
    showlegend: registrosRadar.length > 1,
    legend: { orientation: "h", x: 0, y: -0.12, font: { size: 10 } },
    polar: {
      bgcolor: "rgba(0,0,0,0)",
      radialaxis: {
        visible: true,
        range: [0, 100],
        tickvals: [0, 25, 50, 75, 100],
        tickfont: { size: 9, color: "#7c8a98" },
        showgrid: false,
        linecolor: "#cbd6df",
      },
      angularaxis: {
        showgrid: false,
        linecolor: "#cbd6df",
        tickfont: { size: 12, color: CORES.texto },
      },
    },
  });

  desenharRadarAnimado("grafico-radar-ivel", tracesRadar, layoutRadar);

  const codigosTerritorio = estado.territorioSelecionado
    ? new Set(dados.municipios
      .filter((item) => item.territorio_desenvolvimento === estado.territorioSelecionado)
      .map((item) => item.codigo_ibge))
    : null;
  const codigoFocoMapa = estado.comparacaoAtiva ? null : estado.codigoMunicipio;
  const codigosMapa = codigoFocoMapa ? new Set([codigoFocoMapa]) : codigosTerritorio;
  document.getElementById("ivel-mapa-instrucao").textContent = codigoFocoMapa
    ? `${municipio.municipio} selecionado`
    : estado.comparacaoAtiva
      ? `${estado.municipiosComparacao.length}/3 municípios selecionados · clique no mapa para incluir`
      : "Selecione um município";
  document.getElementById("limpar-foco-ivel").hidden = !codigoFocoMapa;
  criarMapaCoropletico({
    id: "mapa-ivel",
    registros: dados.ivel,
    campoValor: "ivel_2025",
    tituloValor: "IVEL",
    unidade: "pontos",
    escala: [
      [0, "#fff7bc"],
      [0.25, "#fec44f"],
      [0.5, "#fe9929"],
      [0.75, "#e34a33"],
      [1, "#8c1d40"],
    ],
    reversa: false,
    campoClasse: "classificacao_ivel",
    rotuloClasse: "Vulnerabilidade elétrica",
    exibirTerritorios: estado.territoriosAtivos,
    codigosDestacados: codigosMapa,
    codigosSelecionados: estado.comparacaoAtiva ? estado.municipiosComparacao : [],
    codigoFoco: codigoFocoMapa,
    corDestaque: destaqueMuitoBaixa ? "#15803d" : CORES.azulEscuro,
    coresClasses: {
      "Muito baixa": "#fff7bc",
      Baixa: "#fec44f",
      Média: "#fe9929",
      Alta: "#e34a33",
      "Muito alta": "#8c1d40",
    },
  });

  const maiorVulnerabilidade = ranking.filter(
    (item) => normalizarBusca(item.classificacao_ivel) === "muito alta",
  );
  const graficoRanking = document.getElementById("grafico-ranking-ivel");
  graficoRanking.style.height = `${Math.max(360, maiorVulnerabilidade.length * 28)}px`;
  document.getElementById("ivel-ranking-faixa").textContent =
    `Faixa muito alta · ${maiorVulnerabilidade.length} municípios · 2025`;

  criarRanking({
    id: "grafico-ranking-ivel",
    registros: maiorVulnerabilidade,
    campoValor: "ivel_2025",
    cor: CORES.vermelho,
    unidade: "pontos",
    fonteMunicipios: 12,
  });

}

function renderizarAptidao() {
  const nivel = estado.nivelAptidao;
  const municipais = nivel === "municipios";
  const todosDoMapa = dados.aptidao[nivel].filter(
    (item) => item.mapa === estado.mapaAptidao,
  );
  const registros = municipais
    ? todosDoMapa.filter(
      (item) => item.territorio_desenvolvimento === estado.territorioAptidao,
    )
    : todosDoMapa;
  const corte = dados.aptidao.cortes[nivel].find(
    (item) => item.mapa === estado.mapaAptidao,
  );
  const ordemQuadrantes = Object.keys(CORES_QUADRANTES_APTIDAO);
  const traces = ordemQuadrantes.map((quadrante) => {
    const pontos = registros.filter((item) => item.quadrante_area_alta === quadrante);
    return {
      type: "scatter",
      mode: "markers",
      name: quadrante,
      x: pontos.map((item) => Number(item.d2_d3)),
      y: pontos.map((item) => Number(item.area_alta_pct)),
      customdata: pontos.map((item) => [
        municipais ? item.municipio : item.territorio_desenvolvimento,
        item.territorio_desenvolvimento,
        numero(item.d2_d3, 2),
        numero(item.area_alta_km2, 2),
        percentual(item.area_alta_pct, 2),
      ]),
      marker: {
        color: CORES_QUADRANTES_APTIDAO[quadrante],
        line: { color: "#ffffff", width: 0.8 },
        opacity: 0.84,
        size: municipais ? 9 : 12,
      },
      hovertemplate: [
        "<b>%{customdata[0]}</b>",
        "Território: %{customdata[1]}",
        "IVEL: %{customdata[2]}",
        "Área de alta aptidão: %{customdata[3]} km²",
        "Área de alta aptidão: %{customdata[4]}",
        "<extra>%{fullData.name}</extra>",
      ].join("<br>"),
    };
  }).filter((trace) => trace.x.length);

  const nomeMapa = NOMES_MAPAS_APTIDAO[estado.mapaAptidao];
  document.getElementById("aptidao-titulo-grafico").textContent = nomeMapa
    ? `${estado.mapaAptidao} | ${nomeMapa}`
    : estado.mapaAptidao;
  const rotuloUnidades = municipais ? "municípios" : "territórios";
  document.getElementById("aptidao-resumo").textContent = (
    municipais
      ? `${registros.length} ${rotuloUnidades} · ${estado.territorioAptidao}`
      : `${registros.length} ${rotuloUnidades}`
  );
  document.getElementById("aptidao-nota-cortes").textContent = municipais
    ? "Os cortes são os da visão municipal completa e permanecem fixos ao filtrar um território."
    : "Os cortes são os da visão territorial completa para o mapa selecionado.";

  const valoresX = todosDoMapa.map((item) => Number(item.d2_d3));
  const valoresY = todosDoMapa.map((item) => Number(item.area_alta_pct));
  const minimoX = Math.max(0, Math.floor((Math.min(...valoresX) - 4) / 4) * 4);
  const maximoX = Math.min(100, Math.ceil((Math.max(...valoresX) + 4) / 4) * 4);
  const maximoY = Math.max(6, Math.ceil(Math.max(...valoresY) / 6) * 6);
  const minimoY = -Math.max(3, maximoY * 0.16);
  const anotacoesTerritorios = municipais
    ? []
    : [...registros]
      .sort((a, b) => Number(a.d2_d3) - Number(b.d2_d3))
      .map(criarAnotacaoTerritorio);

  Plotly.react(
    "grafico-aptidao",
    traces,
    layoutBase({
      margin: { l: 82, r: 34, t: 54, b: 72 },
      showlegend: false,
      xaxis: {
        ...eixoBasico("IVEL"),
        title: { text: "IVEL", font: { size: 16 }, standoff: 12 },
        showgrid: true,
        gridcolor: "#e7edf2",
        range: [minimoX, maximoX],
        tickfont: { size: 12 },
      },
      yaxis: {
        ...eixoBasico("Aptidão (%)"),
        title: { text: "Aptidão (%)", font: { size: 16 }, standoff: 12 },
        showgrid: true,
        gridcolor: "#e7edf2",
        range: [minimoY, maximoY],
        ticksuffix: "%",
        tickfont: { size: 12 },
      },
      shapes: [
        {
          type: "rect",
          x0: minimoX,
          x1: Number(corte.corte_d2_d3),
          y0: Number(corte.corte_area_alta_pct),
          y1: maximoY,
          fillcolor: "#dfeee3",
          line: { width: 0 },
          layer: "below",
        },
        {
          type: "rect",
          x0: minimoX,
          x1: Number(corte.corte_d2_d3),
          y0: minimoY,
          y1: Number(corte.corte_area_alta_pct),
          fillcolor: "#dceaf7",
          line: { width: 0 },
          layer: "below",
        },
        {
          type: "rect",
          x0: Number(corte.corte_d2_d3),
          x1: maximoX,
          y0: Number(corte.corte_area_alta_pct),
          y1: maximoY,
          fillcolor: "#fff0cf",
          line: { width: 0 },
          layer: "below",
        },
        {
          type: "rect",
          x0: Number(corte.corte_d2_d3),
          x1: maximoX,
          y0: minimoY,
          y1: Number(corte.corte_area_alta_pct),
          fillcolor: "#f6dddd",
          line: { width: 0 },
          layer: "below",
        },
        {
          type: "line",
          x0: Number(corte.corte_d2_d3),
          x1: Number(corte.corte_d2_d3),
          y0: 0,
          y1: 1,
          yref: "paper",
          line: { color: CORES.azulEscuro, width: 2, dash: "dash" },
        },
        {
          type: "line",
          x0: 0,
          x1: 1,
          xref: "paper",
          y0: Number(corte.corte_area_alta_pct),
          y1: Number(corte.corte_area_alta_pct),
          line: { color: CORES.vermelho, width: 2, dash: "dash" },
        },
      ],
      annotations: [
        ...anotacoesTerritorios,
        {
          x: Number(corte.corte_d2_d3),
          y: 1.04,
          xref: "x",
          yref: "paper",
          text: `Corte IVEL: ${numero(corte.corte_d2_d3, 2)}`,
          showarrow: false,
          font: { color: CORES.azulEscuro, size: 10 },
        },
        {
          x: 1,
          y: Number(corte.corte_area_alta_pct),
          xref: "paper",
          yref: "y",
          text: `Corte de área: ${percentual(corte.corte_area_alta_pct, 2)}`,
          showarrow: false,
          xanchor: "right",
          yshift: 12,
          font: { color: CORES.vermelho, size: 10 },
        },
      ],
    }),
    CONFIG_PLOTLY,
  );
}

function atualizarDetalheRenda(registroAtual = null) {
  const painel = document.getElementById("detalhe-renda");
  const botao = document.getElementById("mostrar-renda");
  const registro = estado.codigoMunicipio
    ? (registroAtual || dados.ivelPorCodigo.get(estado.codigoMunicipio))
    : null;

  painel.hidden = !estado.detalheRendaAberto;
  botao.setAttribute("aria-expanded", String(estado.detalheRendaAberto));
  botao.classList.toggle("ativo", estado.detalheRendaAberto);
  document.getElementById("ivel-renda-media").textContent = registro
    ? moeda(registro.rendimento_domiciliar_medio)
    : "Selecione um município";
  document.getElementById("ivel-renda-fonte").textContent = registro
    ? "Rendimento domiciliar mensal · Censo 2022 (IBGE)"
    : "Selecione um município para consultar o rendimento domiciliar médio.";
}

function corComTransparencia(cor, alfa) {
  const hexadecimal = cor.replace("#", "");
  const vermelho = Number.parseInt(hexadecimal.slice(0, 2), 16);
  const verde = Number.parseInt(hexadecimal.slice(2, 4), 16);
  const azul = Number.parseInt(hexadecimal.slice(4, 6), 16);
  return `rgba(${vermelho}, ${verde}, ${azul}, ${alfa})`;
}

function classificarPerfilIvel(registro, limite) {
  const dimensoes = [
    ["técnico", registro.qualidade_servico],
    ["socioeconômico", registro.insuficiencia_renda],
    ["tarifário", registro.dependencia_tarifaria_ivel],
  ];
  const acima = dimensoes.filter(([, valor]) => valor > limite);
  if (acima.length >= 2) return "Multidimensional";
  const maior = [...dimensoes].sort((a, b) => b[1] - a[1])[0][0];
  return `Predominância ${maior}`;
}

function criarMapaCoropletico({
  id,
  registros,
  campoValor,
  tituloValor,
  unidade,
  escala,
  reversa,
  campoClasse = null,
  coresClasses = null,
  rotuloClasse = null,
  exibirTerritorios = false,
  codigosDestacados = null,
  codigosSelecionados = [],
  codigoFoco = null,
  corDestaque = CORES.azulEscuro,
}) {
  const classes = coresClasses ? Object.keys(coresClasses) : [];
  const valores = coresClasses
    ? registros.map((item) => classes.indexOf(item[campoClasse]))
    : registros.map((item) => item[campoValor]);
  const valoresValidos = valores.filter((v) => typeof v === "number" && !Number.isNaN(v));
  const zminContinuo = valoresValidos.length ? Math.min(...valoresValidos) : 0;
  const zmaxContinuo = valoresValidos.length ? Math.max(...valoresValidos) : 1;
  const escalaMapa = coresClasses
    ? criarEscalaDiscreta(classes.map((classe) => coresClasses[classe]))
    : escala;
  const textos = registros.map((item) => {
    const classe = campoClasse && item[campoClasse]
      ? `<br>${rotuloClasse ? `${rotuloClasse} ` : ""}${
        rotuloClasse
          ? item[campoClasse].toLocaleLowerCase("pt-BR")
          : item[campoClasse]
      }`
      : "";
    const sufixo = unidade === "%" ? "%" : ` ${unidade}`;
    return `<b>${item.municipio}</b><br>${tituloValor}: ${numero(item[campoValor], 2)}${sufixo}${classe}`;
  });

  const traces = [{
    type: "choropleth",
    geojson: dados.geografia,
    featureidkey: "properties.codigo_ibge",
    locations: registros.map((item) => item.codigo_ibge),
    z: valores,
    zmin: coresClasses ? 0 : zminContinuo,
    zmax: coresClasses ? classes.length - 1 : zmaxContinuo,
    text: textos,
    colorscale: escalaMapa,
    reversescale: reversa,
    showscale: !coresClasses,
    marker: {
      line: {
        color: codigoFoco ? corDestaque : "#ffffff",
        width: codigoFoco ? 2.8 : 0.55,
      },
    },
    colorbar: {
      title: { text: unidade, side: "top" },
      thickness: 12,
      len: 0.72,
      outlinewidth: 0,
      tickfont: { size: 10 },
    },
    hovertemplate: "%{text}<extra></extra>",
  }];

  if (codigosDestacados) {
    const indicesDestacados = registros
      .map((item, indice) => codigosDestacados.has(item.codigo_ibge) ? indice : -1)
      .filter((indice) => indice >= 0);
    traces[0].locations = indicesDestacados.map((indice) => registros[indice].codigo_ibge);
    traces[0].z = indicesDestacados.map((indice) => valores[indice]);
    traces[0].text = indicesDestacados.map((indice) => textos[indice]);
    traces.unshift({
      type: "choropleth",
      geojson: dados.geografia,
      featureidkey: "properties.codigo_ibge",
      locations: registros.map((item) => item.codigo_ibge),
      z: registros.map(() => 0),
      text: codigoFoco ? textos : undefined,
      colorscale: [[0, "#d6dee5"], [1, "#d6dee5"]],
      showscale: false,
      marker: { line: { color: "#ffffff", width: 0.45 } },
      opacity: codigoFoco ? 0.42 : 0.28,
      hoverinfo: codigoFoco ? undefined : "skip",
      hovertemplate: codigoFoco
        ? "%{text}<br><i>Clique para selecionar</i><extra></extra>"
        : undefined,
    });
  }

  const coresSelecao = [CORES.azul, CORES.vermelho, CORES.verde];
  codigosSelecionados.forEach((codigo, indiceSelecao) => {
    const indiceRegistro = registros.findIndex((item) => item.codigo_ibge === codigo);
    if (indiceRegistro < 0) return;
    traces.push({
      type: "choropleth",
      geojson: dados.geografia,
      featureidkey: "properties.codigo_ibge",
      locations: [codigo],
      z: [valores[indiceRegistro]],
      zmin: coresClasses ? 0 : undefined,
      zmax: coresClasses ? classes.length - 1 : undefined,
      text: [textos[indiceRegistro]],
      colorscale: escalaMapa,
      reversescale: reversa,
      showscale: false,
      marker: {
        line: { color: coresSelecao[indiceSelecao] ?? CORES.azulEscuro, width: 3.2 },
      },
      hovertemplate: "%{text}<extra></extra>",
    });
  });

  if (exibirTerritorios && dados.territorios) {
    const limites = extrairLinhasGeojson(dados.territorios);
    traces.push({
      type: "scattergeo",
      mode: "lines",
      lon: limites.longitude,
      lat: limites.latitude,
      line: { color: "#102f49", width: 1.0 },
      hoverinfo: "skip",
      showlegend: false,
    });
  }

  const elementoMapa = document.getElementById(id);
  const cfgExistente = elementoMapa?._zoomConfig;
  const geoAtual = elementoMapa?._fullLayout?.geo;
  const geoLayout = cfgExistente
    ? {
        fitbounds: false,
        visible: false,
        bgcolor: "rgba(0,0,0,0)",
        center: {
          lon: geoAtual?.center?.lon ?? cfgExistente.baseCenter.lon,
          lat: geoAtual?.center?.lat ?? cfgExistente.baseCenter.lat,
        },
        projection: {
          type: "mercator",
          scale: obterEscalaAtualMapa(elementoMapa) || cfgExistente.minScale,
          minscale: cfgExistente.minScale,
          maxscale: cfgExistente.maxScale,
        },
      }
    : {
        fitbounds: "locations",
        visible: false,
        bgcolor: "rgba(0,0,0,0)",
        projection: { type: "mercator" },
      };

  Plotly.react(
    id,
    traces,
    layoutBase({
      dragmode: "pan",
      margin: { l: 2, r: 2, t: 2, b: 2 },
      geo: geoLayout,
    }),
    CONFIG_MAPA,
  ).then(() => {
    if (!cfgExistente) {
      configurarZoomMapa(id);
    } else {
      atualizarEstadoBotoesZoom(elementoMapa);
    }
  });
  registrarClique(id, (ponto) => {
    if (ponto.location) selecionarMunicipio(ponto.location);
  });
}

function configurarZoomMapa(id) {
  const elemento = document.getElementById(id);
  const geo = elemento?._fullLayout?.geo;
  const subplot = geo?._subplot;
  if (!elemento || !subplot?.projection) return;

  const proj = subplot.projection;
  const fittedScale = proj.scale() / subplot.fitScale;
  const [centerLon, centerLat] = proj.invert(subplot.midPt);
  if (!Number.isFinite(fittedScale) || !Number.isFinite(centerLon) || !Number.isFinite(centerLat)) {
    return;
  }

  const minScale = fittedScale * 1.04;
  const maxScale = minScale * 4.5;
  const baseCenter = { lon: centerLon, lat: centerLat };

  elemento._zoomConfig = { minScale, maxScale, baseCenter };

  if (!elemento._controlesZoom) {
    const barra = document.createElement("div");
    barra.className = "mapa-controles-zoom";
    barra.setAttribute("aria-label", "Controles de zoom do mapa");
    barra.innerHTML = `
      <button type="button" class="mapa-zoom-btn" data-acao="mais" title="Aproximar" aria-label="Aproximar mapa">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
      </button>
      <button type="button" class="mapa-zoom-btn" data-acao="menos" title="Afastar" aria-label="Afastar mapa">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12h14"/></svg>
      </button>
      <button type="button" class="mapa-zoom-btn" data-acao="reset" title="Enquadramento inicial" aria-label="Restaurar enquadramento inicial">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
      </button>
    `;
    elemento.appendChild(barra);
    elemento._controlesZoom = barra;

    barra.addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-acao]");
      if (!btn || !elemento._zoomConfig) return;
      const cfg = elemento._zoomConfig;
      const atual = obterEscalaAtualMapa(elemento) || cfg.minScale;
      const acao = btn.dataset.acao;
      if (acao === "mais") {
        aplicarZoomMapa(elemento, Math.min(cfg.maxScale, atual * 1.35));
      } else if (acao === "menos") {
        aplicarZoomMapa(elemento, Math.max(cfg.minScale, atual / 1.35));
      } else if (acao === "reset") {
        aplicarZoomMapa(elemento, cfg.minScale, cfg.baseCenter);
      }
    });
  }

  if (!elemento._relayoutZoomRegistrado) {
    elemento._relayoutZoomRegistrado = true;
    elemento.on("plotly_relayout", () => {
      if (elemento._ajustandoZoom || !elemento._zoomConfig) return;
      const cfg = elemento._zoomConfig;
      const atual = obterEscalaAtualMapa(elemento);
      if (typeof atual !== "number") return;
      if (atual < cfg.minScale - 0.05) {
        aplicarZoomMapa(elemento, cfg.minScale, cfg.baseCenter);
      } else if (atual > cfg.maxScale + 0.05) {
        aplicarZoomMapa(elemento, cfg.maxScale);
      } else {
        atualizarEstadoBotoesZoom(elemento);
      }
    });
  }

  aplicarZoomMapa(elemento, minScale, baseCenter);
}

function obterEscalaAtualMapa(elemento) {
  const subplot = elemento?._fullLayout?.geo?._subplot;
  if (subplot?.projection && subplot.fitScale) {
    return subplot.projection.scale() / subplot.fitScale;
  }
  return elemento?._fullLayout?.geo?.projection?.scale;
}

function aplicarZoomMapa(elemento, scale, center = null) {
  const cfg = elemento._zoomConfig;
  if (!cfg) return;
  const clamped = Math.max(cfg.minScale, Math.min(cfg.maxScale, scale));
  const update = {
    "geo.fitbounds": false,
    "geo.projection.scale": clamped,
    "geo.projection.minscale": cfg.minScale,
    "geo.projection.maxscale": cfg.maxScale,
  };
  if (center || clamped <= cfg.minScale + 0.05) {
    const alvo = center || cfg.baseCenter;
    update["geo.center.lon"] = alvo.lon;
    update["geo.center.lat"] = alvo.lat;
  }
  elemento._ajustandoZoom = true;
  Plotly.relayout(elemento, update).finally(() => {
    elemento._ajustandoZoom = false;
    atualizarEstadoBotoesZoom(elemento);
  });
}

function atualizarEstadoBotoesZoom(elemento) {
  const barra = elemento._controlesZoom;
  const cfg = elemento._zoomConfig;
  if (!barra || !cfg) return;
  const atual = obterEscalaAtualMapa(elemento) || cfg.minScale;
  const btnMais = barra.querySelector('[data-acao="mais"]');
  const btnMenos = barra.querySelector('[data-acao="menos"]');
  if (btnMais) btnMais.disabled = atual >= cfg.maxScale - 0.1;
  if (btnMenos) btnMenos.disabled = atual <= cfg.minScale + 0.1;
}

function extrairLinhasGeojson(geojson) {
  const longitude = [];
  const latitude = [];
  const adicionarPoligono = (poligono) => {
    poligono.forEach((anel) => {
      anel.forEach(([lon, lat]) => {
        longitude.push(lon);
        latitude.push(lat);
      });
      longitude.push(null);
      latitude.push(null);
    });
  };

  geojson.features.forEach((feature) => {
    const geometria = feature.geometry;
    if (geometria.type === "Polygon") {
      adicionarPoligono(geometria.coordinates);
    } else if (geometria.type === "MultiPolygon") {
      geometria.coordinates.forEach(adicionarPoligono);
    }
  });
  return { longitude, latitude };
}

function criarEscalaDiscreta(cores) {
  const ultimoIndice = cores.length - 1;
  return cores.flatMap((cor, indice) => {
    const inicio = indice === 0 ? 0 : (indice - 0.5) / ultimoIndice;
    const fim = indice === ultimoIndice ? 1 : (indice + 0.5) / ultimoIndice;
    return [[inicio, cor], [fim, cor]];
  });
}

function criarRanking({
  id,
  registros,
  campoValor,
  cor,
  unidade,
  menoresPrimeiro = false,
  fonteMunicipios = 10,
  ocultarEixoX = false,
}) {
  const ordenados = [...registros].sort((a, b) =>
    menoresPrimeiro ? b[campoValor] - a[campoValor] : a[campoValor] - b[campoValor],
  );
  Plotly.react(
    id,
    [{
      x: ordenados.map((item) => item[campoValor]),
      y: ordenados.map((item) => item.municipio),
      text: ordenados.map((item) =>
        unidade === "%" ? percentual(item[campoValor], 2) : numero(item[campoValor], 2),
      ),
      customdata: ordenados.map((item) => item.codigo_ibge),
      type: "bar",
      orientation: "h",
      marker: {
        color: ordenados.map((item) =>
          item.codigo_ibge === estado.codigoMunicipio ? CORES.amarelo : cor,
        ),
      },
      textposition: "outside",
      cliponaxis: false,
      hovertemplate: "%{y}<br><b>%{text}</b><extra></extra>",
    }],
    layoutBase({
      showlegend: false,
      margin: {
        l: ocultarEixoX ? 205 : 155,
        r: ocultarEixoX ? 65 : 55,
        t: 16,
        b: ocultarEixoX ? 18 : 42,
      },
      xaxis: ocultarEixoX
        ? { ...eixoBasico(), visible: false, rangemode: "tozero" }
        : { ...eixoBasico(unidade), rangemode: "tozero" },
      yaxis: { ...eixoBasico(), tickfont: { size: fonteMunicipios } },
    }),
    CONFIG_PLOTLY,
  );
  registrarClique(id, (ponto) => selecionarMunicipio(String(ponto.customdata)));
}

function registrarClique(id, callback) {
  const elemento = document.getElementById(id);
  if (!elemento._controleArrasteRegistrado) {
    elemento._controleArrasteRegistrado = true;
    elemento.addEventListener("pointerdown", (ev) => {
      elemento._arrastou = false;
      elemento._inicioArraste = { x: ev.clientX, y: ev.clientY };
    }, true);
    elemento.addEventListener("pointermove", (ev) => {
      if (!elemento._inicioArraste || ev.buttons === 0) return;
      const dx = ev.clientX - elemento._inicioArraste.x;
      const dy = ev.clientY - elemento._inicioArraste.y;
      if (Math.hypot(dx, dy) > 5) {
        elemento._arrastou = true;
      }
    }, true);
  }
  if (typeof elemento.removeAllListeners === "function") {
    elemento.removeAllListeners("plotly_click");
  }
  elemento.on("plotly_click", (evento) => {
    if (elemento._arrastou) {
      elemento._arrastou = false;
      return;
    }
    const ponto = evento.points?.[0];
    if (ponto) callback(ponto);
  });
}
