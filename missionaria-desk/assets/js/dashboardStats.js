import { loadJSON, formatCurrency } from "./dataLoader.js";

function parseISO(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function daysBetween(a, b) {
  const ms = 24 * 60 * 60 * 1000;
  return Math.floor((a.getTime() - b.getTime()) / ms);
}

function calcAfastados(membros, hoje, limiteDias = 30) {
  return membros.filter((membro) => {
    if (!membro.ultimaPresenca) return false;
    const d = parseISO(membro.ultimaPresenca);
    return daysBetween(hoje, d) >= limiteDias;
  }).length;
}

function calcVisitantesRecentes(visitantes, hoje, limiteDias = 30) {
  return visitantes.filter((visitante) => {
    if (!visitante.primeiraVisita) return false;
    const d = parseISO(visitante.primeiraVisita);
    return daysBetween(hoje, d) <= limiteDias;
  }).length;
}

function calcMediaCultos(cultos, ultimos = 4) {
  const sorted = [...cultos].sort((a, b) => (a.data > b.data ? -1 : 1));
  const slice = sorted.slice(0, ultimos);
  if (!slice.length) return 0;
  const soma = slice.reduce((acc, culto) => acc + (Number(culto.totalPresentes) || 0), 0);
  return soma / slice.length;
}

const setText = (id, value) => {
  const el = document.getElementById(id);
  if (el) {
    el.textContent = value;
  }
};

export async function initDashboard() {
  // resolve data files relative to this module (works regardless of page location)
  const dataPath = (name) => new URL(`../data/${name}`, import.meta.url).href;
  const config = await loadJSON(dataPath('config.json'));
  const membrosResponse = await loadJSON(dataPath('membros.json'));
  const visitantesResponse = await loadJSON(dataPath('visitantes.json'));
  const cultosResponse = await loadJSON(dataPath('cultos.json'));
  const dizimosResponse = await loadJSON(dataPath('dizimos.json'));

  const membros = membrosResponse.membros || [];
  const visitantes = visitantesResponse.visitas || [];
  const cultos = cultosResponse.cultos || [];
  const dizimos = dizimosResponse.lancamentos || [];

  setText("churchName", config.churchName);
  setText("pastorName", config.pastorName);
  setText("cityName", config.city);

  const hoje = new Date();
  const membrosAtivos = membros.filter((membro) => (membro.status || "").toLowerCase() === "ativo").length;
  const afastados = calcAfastados(membros, hoje, 30);
  const visitantes30 = calcVisitantesRecentes(visitantes, hoje, 30);
  const mediaCultos = calcMediaCultos(cultos, 4);

  const dizimoMesAtual = dizimos.length ? Number(dizimos[dizimos.length - 1].total || 0) : 0;

  setText("membrosAtivos", membrosAtivos);
  setText("afastados", afastados);
  setText("visitantes30", visitantes30);
  setText("mediaCultos", mediaCultos.toFixed(0));
  setText("dizimoMes", formatCurrency(dizimoMesAtual));
}

initDashboard().catch((error) => {
  console.error("Falha ao carregar indicadores do painel:", error);
});
