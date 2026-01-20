import { loadJSON, formatDate, formatCurrency } from './dataLoader.js';

const statusEl = document.querySelector('[data-status]');
let baseData = null;
let currentData = null;

const loadHistory = (sector) => JSON.parse(localStorage.getItem('md_history_' + sector) || '[]');
const toNumber = (v) => Number(v) || 0;

const selectedRange = () => localStorage.getItem('md_range') || '30d';
const rangeLabelText = (range) => {
  switch (range) {
    case '7d': return 'Últimos 7 dias';
    case '30d': return 'Últimos 30 dias';
    case '6m': return 'Últimos 6 meses';
    case '12m': return 'Últimos 12 meses';
    default: return 'Todo o período';
  }
};

function rangeDates(range) {
  const now = new Date();
  const end = now.toISOString().slice(0, 10);
  if (range === '7d') {
    const start = new Date(now.getTime() - 7 * 86400000).toISOString().slice(0, 10);
    return { start, end };
  }
  if (range === '30d') {
    const start = new Date(now.getTime() - 30 * 86400000).toISOString().slice(0, 10);
    return { start, end };
  }
  if (range === '6m') {
    const d = new Date(now); d.setMonth(d.getMonth() - 6);
    return { start: d.toISOString().slice(0, 10), end };
  }
  if (range === '12m') {
    const d = new Date(now); d.setMonth(d.getMonth() - 12);
    return { start: d.toISOString().slice(0, 10), end };
  }
  return { start: 'Início', end: 'Hoje' };
}

function formatPt(dateStr) {
  if (!dateStr || dateStr === 'Início' || dateStr === 'Hoje') return dateStr;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatRangeText(range) {
  if (range === 'all') return 'Todo o período';
  const { start, end } = rangeDates(range);
  return `${formatPt(start)} a ${formatPt(end)}`;
}

function updateRangeLabel(range) {
  const label = document.querySelector('[data-range-label]');
  if (label) {
    label.textContent = `Aplicando ${rangeLabelText(range)} (${formatRangeText(range)})`;
  }
}

const withinRange = (dateStr, range) => {
  if (!dateStr) return false;
  if (range === 'all') return true;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  if (range === '7d') return (now - d) / 86400000 <= 7;
  if (range === '30d') return (now - d) / 86400000 <= 30;
  if (range === '6m') {
    const past = new Date(now);
    past.setMonth(past.getMonth() - 6);
    return d >= past;
  }
  if (range === '12m') {
    const past = new Date(now);
    past.setMonth(past.getMonth() - 12);
    return d >= past;
  }
  return true;
};

function mapMembro(h, idx) {
  return {
    nome: h.nome || h.name || '',
    cargo: h.cargo || '',
    ministerio: h.ministerio || '',
    status: h.status || 'Ativo',
    batismo: h.batismo || '',
    _historyIndex: idx,
  };
}

function mapJovem(h, idx) {
  return {
    nome: h.nome || h.name || '',
    idade: h.idade || h.age || '',
    status: h.status || 'Ativo',
    ministerio: h.ministerio || '',
    ultimaPresenca: h.ultimaPresenca || h.lastPresence || h.data || h.date || '',
    _historyIndex: idx,
  };
}

function mapVisitante(h, idx) {
  return {
    nome: h.nome || h.name || '',
    data: h.data || h.date || '',
    primeiraVisita: h.primeiraVisita || h.firstVisit || h.data || h.date || '',
    origem: h.origem || h.source || '',
    contato: h.contato || h.phone || '',
    interesse: h.interesse || h.notes || '',
    _historyIndex: idx,
  };
}

function mapEbd(h, idx) {
  return {
    classe: h.classe || h.class || '',
    professor: h.professor || h.teacher || '',
    horario: h.horario || h.schedule || '',
    alunos: h.alunos || h.students || '',
    sala: h.sala || h.room || '',
    _historyIndex: idx,
  };
}

async function loadData() {
  const [membrosData, jovensData, visitantesData, ebdData, cultosData, dizimosData, saidasData] = await Promise.all([
    loadJSON(new URL('../data/membros.json', import.meta.url).href),
    loadJSON(new URL('../data/jovens.json', import.meta.url).href),
    loadJSON(new URL('../data/visitantes.json', import.meta.url).href),
    loadJSON(new URL('../data/ebd.json', import.meta.url).href),
    loadJSON(new URL('../data/cultos.json', import.meta.url).href),
    loadJSON(new URL('../data/dizimos.json', import.meta.url).href),
    loadJSON(new URL('../data/saidas.json', import.meta.url).href),
  ]);

  const membrosHistory = loadHistory('membros').map(mapMembro);
  const jovensHistory = loadHistory('jovens').map(mapJovem);
  const visitantesHistory = loadHistory('visitantes').map(mapVisitante);
  const ebdHistory = loadHistory('ebd').map(mapEbd);
  const saidasHistory = loadHistory('saidas').map((s, idx) => ({
    data: s.data || s.date || '',
    categoria: s.categoria || s.tipo || '',
    descricao: s.descricao || s.notes || '',
    valor: toNumber(s.valor || s.amount || 0),
    responsavel: s.responsavel || '',
    _historyIndex: idx,
  }));

  const membros = [...(membrosData.membros || []), ...membrosHistory];
  const jovens = [...(jovensData.jovens || []), ...jovensHistory];
  const visitantes = [...(visitantesData.visitas || []), ...visitantesHistory];
  const ebd = [...(ebdData.turmas || []), ...ebdHistory];
  const cultos = [
    ...(cultosData.cultos || []),
    ...loadHistory('cultos').map((c) => ({
      titulo: c.title || c.titulo || c.nome || 'Culto',
      data: c.date || c.data,
      totalPresentes: c.totalPresentes || c.presentes || c.total || 0,
    })),
  ];
  const dizimos = [
    ...(dizimosData.lancamentos || []),
    ...loadHistory('dizimos').map((d) => ({
      mes: d.mes || (d.date || '').slice(0, 7),
      valor: toNumber(d.amount || d.valor || 0),
      metodo: d.metodo || d.notes || '',
      responsavel: d.responsavel || '',
    })),
  ];
  const saidas = [
    ...((saidasData.saidas) || []),
    ...saidasHistory,
  ];

  return { membros, jovens, visitantes, ebd, cultos, dizimos, saidas };
}

function applyRange(data) {
  const range = selectedRange();
  const pickDate = (v) => v.primeiraVisita || v.data || v.date;
  const pickJovemDate = (j) => j.ultimaPresenca || j.date;
  const pickCultoDate = (c) => c.data;
  const pickDizDate = (d) => d.data || (d.mes ? `${d.mes}-01` : '');
  const pickSaidaDate = (s) => s.data;

  return {
    range,
    membros: data.membros, // sem data para filtrar
    jovens: data.jovens.filter((j) => withinRange(pickJovemDate(j), range)),
    visitantes: data.visitantes.filter((v) => withinRange(pickDate(v), range)),
    ebd: data.ebd, // sem data
    cultos: data.cultos.filter((c) => withinRange(pickCultoDate(c), range)),
    dizimos: data.dizimos.filter((d) => withinRange(pickDizDate(d), range)),
    saidas: data.saidas.filter((s) => withinRange(pickSaidaDate(s), range)),
  };
}

function refreshData() {
  if (!baseData) return;
  const filtered = applyRange(baseData);
  currentData = filtered;
  updateRangeLabel(filtered.range);
  renderSummary(filtered);
}

function renderSummary(data) {
  const el = document.getElementById('report-summary');
  if (!el) return;
  const afastados = data.membros.filter((m) => (m.status || '').toLowerCase().includes('afast')).length;
  const ativos = data.membros.filter((m) => (m.status || '').toLowerCase() === 'ativo').length;
  const visitantes30 = data.visitantes.filter((v) => {
    const d = v.primeiraVisita || v.data || v.date;
    if (!d) return false;
    const days = (Date.now() - new Date(d)) / 86400000;
    return days <= 30;
  }).length;
  const mediaCultos = (() => {
    const ultimos = [...data.cultos]
      .filter((c) => c.totalPresentes)
      .sort((a, b) => new Date(b.data) - new Date(a.data))
      .slice(0, 4);
    if (!ultimos.length) return 0;
    return Math.round(ultimos.reduce((acc, c) => acc + toNumber(c.totalPresentes), 0) / ultimos.length);
  })();
  const totalDizimos = data.dizimos.reduce((acc, d) => acc + toNumber(d.valor), 0);
  const totalSaidas = data.saidas.reduce((acc, s) => acc + toNumber(s.valor), 0);
  const saldo = totalDizimos - totalSaidas;

  el.innerHTML = `
    <li>Ativos: <strong>${ativos}</strong></li>
    <li>Afastados: <strong>${afastados}</strong></li>
    <li>Visitantes (30d): <strong>${visitantes30}</strong></li>
    <li>Média de cultos (últimos 4): <strong>${mediaCultos}</strong></li>
    <li>Total de dízimos (somatório): <strong>${formatCurrency(totalDizimos)}</strong></li>
    <li>Total de saídas: <strong>${formatCurrency(totalSaidas)}</strong></li>
    <li>Saldo líquido: <strong>${formatCurrency(saldo)}</strong></li>
  `;
}

function toCSV(rows) {
  if (!rows.length) return '';
  const keys = Object.keys(rows[0]);
  const header = keys.join(',');
  const body = rows.map((r) => keys.map((k) => `"${String(r[k] ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  return header + '\n' + body;
}

function downloadCSV(name, rows) {
  if (!rows.length) return;
  const csv = toCSV(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function bindExports() {
  document.querySelectorAll('[data-export]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!currentData) return;
      const key = btn.getAttribute('data-export');
      const rows = currentData[key] || [];
      if (!rows.length) {
        alert('Sem dados para exportar.');
        return;
      }
      downloadCSV(`missionariadesk_${key}`, rows);
    });
  });
}

const columns = {
  membros: [
    { key: 'nome', label: 'Nome' },
    { key: 'cargo', label: 'Cargo' },
    { key: 'ministerio', label: 'Ministério' },
    { key: 'status', label: 'Status' },
    { key: 'batismo', label: 'Batismo', format: formatDate },
  ],
  visitantes: [
    { key: 'nome', label: 'Nome' },
    { key: 'primeiraVisita', label: 'Primeira visita', format: formatDate },
    { key: 'origem', label: 'Origem' },
    { key: 'contato', label: 'Contato' },
    { key: 'interesse', label: 'Interesse' },
  ],
  jovens: [
    { key: 'nome', label: 'Nome' },
    { key: 'idade', label: 'Idade' },
    { key: 'status', label: 'Status' },
    { key: 'ministerio', label: 'Ministério' },
    { key: 'ultimaPresenca', label: 'Última presença', format: formatDate },
  ],
  cultos: [
    { key: 'titulo', label: 'Título' },
    { key: 'data', label: 'Data', format: formatDate },
    { key: 'totalPresentes', label: 'Presentes' },
  ],
  dizimos: [
    { key: 'mes', label: 'Mês' },
    { key: 'valor', label: 'Valor', format: formatCurrency },
    { key: 'metodo', label: 'Método' },
    { key: 'responsavel', label: 'Responsável' },
  ],
  ebd: [
    { key: 'classe', label: 'Classe' },
    { key: 'professor', label: 'Professor' },
    { key: 'horario', label: 'Horário' },
    { key: 'alunos', label: 'Alunos' },
    { key: 'sala', label: 'Sala' },
  ],
  saidas: [
    { key: 'data', label: 'Data', format: formatDate },
    { key: 'categoria', label: 'Categoria' },
    { key: 'descricao', label: 'Descrição' },
    { key: 'valor', label: 'Valor', format: formatCurrency },
    { key: 'responsavel', label: 'Responsável' },
  ],
};

function printDataset(key, data, rangeText = "") {
  const rows = data[key] || [];
  if (!rows.length) {
    alert('Sem dados para imprimir.');
    return;
  }
  const cols = columns[key] || Object.keys(rows[0]).map((k) => ({ key: k, label: k }));
  const tableHead = cols.map((c) => `<th>${c.label}</th>`).join('');
  const tableBody = rows
    .map((r) => {
      const tds = cols
        .map((c) => {
          const val = c.format ? c.format(r[c.key]) : (r[c.key] ?? '');
          return `<td>${val}</td>`;
        })
        .join('');
      return `<tr>${tds}</tr>`;
    })
    .join('');

  let totalsRow = '';
  if (key === 'dizimos') {
    const totalValor = rows.reduce((acc, r) => acc + toNumber(r.valor), 0);
    totalsRow = `<tr><td colspan="${cols.length - 1}" style="text-align:right;font-weight:600;">Total</td><td style="font-weight:600;">${formatCurrency(totalValor)}</td></tr>`;
  }
  if (key === 'ebd') {
    const totalAlunos = rows.reduce((acc, r) => acc + toNumber(r.alunos), 0);
    const lastColIndex = cols.findIndex((c) => c.key === 'alunos');
    const span = lastColIndex === -1 ? cols.length - 1 : lastColIndex;
    const afterSpan = Math.max(0, cols.length - span - 2);
    totalsRow = `<tr><td colspan="${span}" style="text-align:right;font-weight:600;">Total de alunos</td><td style="font-weight:600;">${totalAlunos}</td>${afterSpan ? `<td colspan=\"${afterSpan}\"></td>` : ''}</tr>`;
  }
  if (key === 'saidas') {
    const totalSaidas = rows.reduce((acc, r) => acc + toNumber(r.valor), 0);
    const lastColIndex = cols.findIndex((c) => c.key === 'valor');
    const span = lastColIndex === -1 ? cols.length - 1 : lastColIndex;
    const afterSpan = Math.max(0, cols.length - span - 2);
    totalsRow = `<tr><td colspan="${span}" style="text-align:right;font-weight:600;">Total de saídas</td><td style="font-weight:600;">${formatCurrency(totalSaidas)}</td>${afterSpan ? `<td colspan=\"${afterSpan}\"></td>` : ''}</tr>`;
  }

  const win = window.open('', '_blank', 'width=900,height=700');
  const css = `
    body { font-family: Arial, sans-serif; padding: 16px; color: #111; }
    h1 { margin: 0 0 12px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #ccc; padding: 8px; font-size: 13px; }
    th { background: #f5f5f5; text-align: left; }
    caption { text-align: left; margin-bottom: 6px; font-weight: 600; }
  `;
  win.document.write(`
    <html>
      <head><title>Relatório ${key}</title><style>${css}</style></head>
      <body>
        <h1>Relatório de ${key.charAt(0).toUpperCase() + key.slice(1)}</h1>
        <p>Intervalo: ${rangeText}</p><p>Gerado em ${new Date().toLocaleString('pt-BR')}</p>
        <table>
          <caption>Total: ${rows.length}</caption>
          <thead><tr>${tableHead}</tr></thead>
          <tbody>${tableBody}${totalsRow}</tbody>
        </table>
        <script>window.print();</script>
      </body>
    </html>
  `);
  win.document.close();
  win.focus();
}

function bindPrintPerDataset() {
  document.querySelectorAll('[data-print]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!currentData) return;
      const key = btn.getAttribute('data-print');
      if (key === 'resumo') {
        window.print();
      } else {
        printDataset(key, currentData, formatRangeText(selectedRange()));
      }
    });
  });
}

async function init() {
  try {
    baseData = await loadData();
    const stored = localStorage.getItem('md_data_folder') || 'data-demo';
    const allowEmptyReal = localStorage.getItem('md_allow_empty_real') === '1';
    const allEmpty = !baseData.membros.length && !baseData.jovens.length && !baseData.visitantes.length && !baseData.cultos.length && !baseData.dizimos.length && !baseData.saidas.length;
    if (stored === 'data' && allEmpty && !allowEmptyReal) {
      localStorage.setItem('md_data_folder', 'data-demo');
      window.location.reload();
      return;
    }
    refreshData();
    bindExports();
    bindPrintPerDataset();
  } catch (e) {
    if (statusEl) statusEl.textContent = 'Não foi possível carregar relatórios agora.';
    console.error(e);
  }
}

window.addEventListener('md:historyUpdated', refreshData);
window.addEventListener('DOMContentLoaded', init);
