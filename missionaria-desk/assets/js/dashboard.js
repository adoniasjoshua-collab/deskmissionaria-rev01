import { loadJSON, formatDate, formatCurrency } from './dataLoader.js';

(() => {
  const statusEl = document.querySelector('[data-status]');

  const setText = (selector, text) => {
    const el = document.querySelector(selector);
    if (el) el.textContent = text;
  };

  const setHtml = (selector, html) => {
    const el = document.querySelector(selector);
    if (el) el.innerHTML = html;
  };

  const toNumber = (value) => Number(value) || 0;
  const toDate = (value) => {
    if (!value) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  };
  const daysFromNow = (value) => {
    const d = toDate(value);
    if (!d) return Infinity;
    return (Date.now() - d.getTime()) / 86400000;
  };
  const normalizeStatus = (status = '') => String(status || '').toLowerCase();
  const isAtivo = (status = '') => normalizeStatus(status) === 'ativo';
  const isAfastado = (status = '') => {
    const s = normalizeStatus(status);
    return s.includes('afast') || s.includes('inativ');
  };

  const toneFromMeta = (value, meta, invert = false, prefix = 'kpi') => {
    const m = Number(meta) || 0;
    if (!m) return '';
    const ratio = (Number(value) || 0) / m;
    if (!invert) {
      if (ratio < 0.7) return `${prefix}-red`;
      if (ratio < 0.9) return `${prefix}-amber`;
      return `${prefix}-green`;
    }
    if (ratio > 1.1) return `${prefix}-red`;
    if (ratio > 0.8) return `${prefix}-amber`;
    return `${prefix}-green`;
  };

  const applyCardTone = (selector, value, meta, invert = false) => {
    const el = document.querySelector(selector);
    if (!el) return;
    const card = el.closest('.card');
    if (!card) return;
    card.classList.remove('kpi-red', 'kpi-amber', 'kpi-green');
    const tone = toneFromMeta(value, meta, invert, 'kpi');
    if (tone) card.classList.add(tone);
  };

  const renderBarSpark = (selector, points, ariaLabel = '', tone = '', meta, invert) => {
    const el = document.querySelector(selector);
    if (!el) return;
    if (!points.length) {
      el.innerHTML = '<div class="bar-spark" role="img" aria-label="Sem dados suficientes"><span style="color:var(--muted);font-size:12px;">Sem dados</span></div>';
      return;
    }
    const resolveMeta = (point) => {
      if (point && typeof point.meta !== 'undefined') return point.meta;
      if (typeof meta === 'function') return meta(point);
      return meta;
    };
    const resolveInvert = (point) => {
      if (point && typeof point.invert !== 'undefined') return point.invert;
      if (typeof invert === 'function') return invert(point);
      return invert;
    };
    const max = Math.max(
      ...points.map((p) => toNumber(p.value)),
      Number(typeof meta === 'number' ? meta : 0) || 0,
    );
    const bars = points
      .map((p) => {
        const value = toNumber(p.value);
        const pointMeta = resolveMeta(p);
        const pointInvert = resolveInvert(p);
        const h = max ? Math.max(10, Math.round((value / max) * 70)) : 10;
        const label = (p.label || '').slice(0, 6);
        const toneClass = toneFromMeta(value, pointMeta, pointInvert, 'bar');
        const barClasses = ['bar'];
        if (toneClass) barClasses.push(toneClass);
        return `<div class="${barClasses.join(' ')}" style="height:${h}px" data-label="${label}" title="${p.label}: ${p.value}"></div>`;
      })
      .join('');
    const cls = tone ? `bar-spark ${tone}` : 'bar-spark';
    el.innerHTML = `<div class="${cls}" role="img" aria-label="${ariaLabel}">${bars}</div>`;
  };

  const renderDonut = (selector, slices) => {
    const el = document.querySelector(selector);
    if (!el) return;
    const total = slices.reduce((acc, s) => acc + (s.value || 0), 0);
    if (!total) {
      el.innerHTML = '<p style="color:var(--muted);text-align:center;">Sem dados</p>';
      return;
    }
    let cumulative = 0;
    const radius = 70;
    const circumference = 2 * Math.PI * radius;
    const paths = slices.map((s) => {
      const proportion = (s.value || 0) / total;
      const dash = proportion * circumference;
      const gap = circumference - dash;
      const path = `<circle r="${radius}" cx="90" cy="90" fill="transparent" stroke="${s.color}" stroke-width="16" stroke-dasharray="${dash} ${gap}" stroke-dashoffset="${-cumulative}" />`;
      cumulative += dash;
      return path;
    }).join('');
    const svg = `
      <svg viewBox="0 0 180 180" role="img" aria-label="Pulso da igreja">
        ${paths}
        <circle r="${radius - 10}" cx="90" cy="90" fill="url(#donutGradient)" />
        <defs>
          <linearGradient id="donutGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="rgba(9,16,38,0.9)" />
            <stop offset="100%" stop-color="rgba(5,10,24,0.9)" />
          </linearGradient>
        </defs>
      </svg>
    `;
    el.innerHTML = svg;
    const legend = document.querySelector('[data-pulse-legend]');
    if (legend) {
      legend.innerHTML = slices.map((s) => `<li class="pill"><span class="dot" style="background:${s.color}"></span>${s.label}: ${s.value}</li>`).join('');
      legend.classList.add('donut-legend');
    }
  };

  const renderSparkMini = (selector, points, ariaLabel = '', meta, invert = false) => {
    renderBarSpark(selector, points, ariaLabel, '', meta, invert);
  };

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

  const withinRange = (dateStr, range) => {
    if (!dateStr) return false;
    if (range === 'all') return true;
    const d = toDate(dateStr);
    if (!d) return false;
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

  const groupByMonth = (items, dateGetter) => {
    const map = new Map();
    items.forEach((it) => {
      const rawDate = dateGetter(it);
      if (!rawDate) return;
      const d = toDate(rawDate);
      if (!d) return;
      const month = rawDate.slice(0, 7); // YYYY-MM
      map.set(month, (map.get(month) || 0) + 1);
    });
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  };

  const listItems = (items) => {
    if (!items.length) return '<li>Nenhuma informação disponível.</li>';
    return items.map((item) => `<li>${item}</li>`).join('');
  };

  const updateCard = (key, value, updatedAt) => {
    setText(`[data-card="${key}"]`, value);
    if (updatedAt) setText(`[data-card="${key}-date"]`, formatDate(updatedAt));
  };

  function purgeAllDemoEntries() {
    try {
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith('md_history_')) {
          const arr = JSON.parse(localStorage.getItem(k) || '[]');
          if (arr && arr.length) localStorage.removeItem(k);
        }
      });
      window.dispatchEvent(new Event('md:historyUpdated'));
    } catch (e) {
      console.error(e);
    }
  }

  function renderModeBadge(folder) {
    const badge = document.querySelector('[data-demo-state]');
    if (badge) badge.textContent = folder === 'data-demo' ? 'Demo' : 'Real';
  }

  const render = async () => {
    try {
      const dataFolder = localStorage.getItem('md_data_folder') || 'data-demo';
      renderModeBadge(dataFolder);
      const allowEmptyReal = localStorage.getItem('md_allow_empty_real') === '1';
      const membrosUrl = new URL(`../${dataFolder}/membros.json`, import.meta.url).href;
      const jovensUrl = new URL(`../${dataFolder}/jovens.json`, import.meta.url).href;
      const visitantesUrl = new URL(`../${dataFolder}/visitantes.json`, import.meta.url).href;
      const ebdUrl = new URL(`../${dataFolder}/ebd.json`, import.meta.url).href;
      const cultosUrl = new URL(`../${dataFolder}/cultos.json`, import.meta.url).href;
      const dizimosUrl = new URL(`../${dataFolder}/dizimos.json`, import.meta.url).href;
      const saidasUrl = new URL(`../${dataFolder}/saidas.json`, import.meta.url).href;

      const [
        membrosData, jovensData, visitantesData,
        ebdData, cultosData, dizimosData, saidasData,
      ] = await Promise.all([
        loadJSON(membrosUrl), loadJSON(jovensUrl), loadJSON(visitantesUrl),
        loadJSON(ebdUrl), loadJSON(cultosUrl), loadJSON(dizimosUrl), loadJSON(saidasUrl),
      ]);

      const historyMembros = JSON.parse(localStorage.getItem('md_history_membros') || '[]');
      const historyJovens = JSON.parse(localStorage.getItem('md_history_jovens') || '[]');
      const historyVisitantes = JSON.parse(localStorage.getItem('md_history_visitantes') || '[]');
      const historyCultos = JSON.parse(localStorage.getItem('md_history_cultos') || '[]');
      const historyDizimos = JSON.parse(localStorage.getItem('md_history_dizimos') || '[]');
      const historySaidas = JSON.parse(localStorage.getItem('md_history_saidas') || '[]');

      const membros = [...(membrosData.membros || []), ...historyMembros];
      const jovens = [...(jovensData.jovens || []), ...historyJovens];
      const visitantes = [...(visitantesData.visitas || []), ...historyVisitantes];
      const ebd = [...(ebdData.turmas || []), ...JSON.parse(localStorage.getItem('md_history_ebd') || '[]')];
      const cultos = [
        ...(cultosData.cultos || []),
        ...historyCultos.map((c) => ({
          titulo: c.title || c.titulo || 'Culto',
          data: c.date || c.data,
          totalPresentes: c.totalPresentes || c.presentes || c.total || 0,
        })),
      ];
      const dizimos = [
        ...(dizimosData.lancamentos || []),
        ...historyDizimos.map((d) => ({
          mes: d.mes || (d.date || '').slice(0, 7),
          valor: toNumber(d.amount || d.valor || 0),
          metodo: d.metodo || d.notes || '',
          responsavel: d.responsavel || '',
        })),
      ];
      const saidas = [
        ...(saidasData.saidas || []),
        ...historySaidas.map((s) => ({
          data: s.data || s.date || '',
          categoria: s.categoria || s.tipo || '',
          descricao: s.descricao || s.notes || '',
          valor: toNumber(s.valor || s.amount || 0),
          responsavel: s.responsavel || '',
        })),
      ];

      const allEmpty = !membros.length && !jovens.length && !visitantes.length && !ebd.length && !cultos.length && !dizimos.length && !saidas.length;
      if (dataFolder === 'data' && allEmpty && !allowEmptyReal) {
        localStorage.setItem('md_data_folder', 'data-demo');
        window.location.reload();
        return;
      }

      const range = selectedRange();
      const dentroRange = (date) => withinRange(date, range);

      const membrosAtivos = membros.filter(isAtivo).length;
      const afastados = membros.filter(isAfastado).length;
      const visitantes30 = visitantes.filter((v) => dentroRange(v.primeiraVisita || v.data || v.date)).length;

      const cultosRecentes = [...cultos]
        .filter((c) => c.data && dentroRange(c.data))
        .sort((a, b) => new Date(b.data) - new Date(a.data))
        .slice(0, 6);

      const mediaCultos = cultosRecentes.length
        ? Math.round(cultosRecentes.reduce((acc, c) => acc + toNumber(c.totalPresentes), 0) / cultosRecentes.length)
        : 0;
      const metaCultos = 120;
      setText('#mediaCultos', mediaCultos);
      applyCardTone('#mediaCultos', mediaCultos, metaCultos);

      const dizTrend = groupByMonth(dizimos, (d) => d.mes || d.date || d.data)
        .map(([mes, valor]) => ({ label: mes, value: toNumber(valor) }));
      const cultosSerie = cultosRecentes.map((c) => ({ label: formatDate(c.data), value: toNumber(c.totalPresentes) }));
      const visitTrend = groupByMonth(visitantes, (v) => v.primeiraVisita || v.data || v.date)
        .map(([mes, count]) => ({ label: mes, value: count }));
      const jovensTrend = groupByMonth(jovens, (j) => j.ultimaPresenca || j.date)
        .map(([mes, count]) => ({ label: mes, value: count }));

      renderSparkMini('[data-spark="membros"]', cultosSerie.slice(-4), 'Evolução de presença (últimos cultos)');
      renderSparkMini('[data-spark="afastados"]', cultosSerie.slice(-4), 'Evolução de presença (últimos cultos)');
      renderSparkMini('[data-spark="visitantes"]', visitTrend.slice(-4), 'Visitantes recentes');
      renderSparkMini('[data-spark="cultos"]', cultosSerie.slice(-4), 'Presença em cultos');
      renderSparkMini('[data-spark="dizimos"]', dizTrend.slice(-4), 'Dízimos recentes');

      renderBarSpark('[data-chart="dizimos-trend"]', dizTrend, 'Tendência de dízimos (últimos meses)', 'dizimos', metaCultos);
      renderBarSpark('[data-chart="cultos-trend"]', cultosSerie, 'Tendência de presença em cultos', 'cultos', metaCultos);
      renderBarSpark('[data-chart="visitantes-trend"]', visitTrend, 'Visitantes por mês', 'visitantes', metaCultos);
      renderBarSpark('[data-chart="jovens-trend"]', jovensTrend, 'Participação de jovens (últimos meses)', 'jovens', metaCultos);

      const dizimoMes = [...dizimos].sort((a, b) => (a.mes || '').localeCompare(b.mes || '')).pop();
      setText('#dizimoMes', formatCurrency(dizimoMes ? dizimoMes.valor : 0));

      renderDonut('[data-chart="pulse-donut"]', [
        { label: 'Ativos', value: membrosAtivos, color: '#22c55e' },
        { label: 'Afastados', value: afastados || 0, color: '#ef4444' },
        { label: 'Visitantes 30d', value: visitantes30, color: '#3bc7c4' },
        { label: 'Cultos (média)', value: Math.max(0, mediaCultos), color: '#7b9bff' },
      ]);

      const visitantesRecentes = [...visitantes].filter((v) => dentroRange(v.primeiraVisita || v.data || v.date)).slice(-5).reverse();
      setHtml('[data-visitantes-list]', listItems(
        visitantesRecentes.map((v) => `${v.nome || v.name || 'Visitante'} - ${formatDate(v.primeiraVisita || v.data || v.date || '')}`),
      ));

      const cultosLista = cultosRecentes.slice(0, 4)
        .map((c) => `${formatDate(c.data)} - ${c.titulo || c.nome || 'Culto'} - ${c.totalPresentes || 0} presentes`);
      setHtml('[data-cultos-list]', listItems(cultosLista));

      const dizimosLista = [...dizimos].slice(-4).reverse()
        .map((d) => `${d.mes || formatDate(d.date)} - ${formatCurrency(d.valor)}${d.metodo ? ' - ' + d.metodo : ''}${d.responsavel ? ' - ' + d.responsavel : ''}`);
      setHtml('[data-dizimos-list]', listItems(dizimosLista));
      setText('[data-dizimos-total]', formatCurrency(dizimos.reduce((acc, d) => acc + toNumber(d.valor), 0)));

      const jovensLista = [...jovens].slice(-4).reverse()
        .map((j) => `${j.nome || j.name || 'Jovem'} - ${j.status || ''}${j.ultimaPresenca ? ' - ' + formatDate(j.ultimaPresenca) : ''}`);
      setHtml('[data-jovens-list]', listItems(jovensLista));

      updateCard('membros', membros.length, membrosData.updatedAt || membrosData.updated_at);
      updateCard('visitantes', visitantes.length, visitantesData.updatedAt || visitantesData.updated_at);
      updateCard('ebd', ebd.length, ebdData.updatedAt || ebdData.updated_at);
      updateCard('jovens', jovens.length, jovensData.updatedAt || jovensData.updated_at);
      updateCard('cultos', cultos.length, cultosData.updatedAt || cultosData.updated_at);
      updateCard('dizimos', dizimos.length, dizimosData.updatedAt || dizimosData.updated_at);
      updateCard('saidas', saidas.length, saidasData.updatedAt || saidasData.updated_at);

      const totalDiz = dizimos.reduce((acc, d) => acc + toNumber(d.valor), 0);
      const totalSai = saidas.reduce((acc, s) => acc + toNumber(s.valor), 0);
      const saldo = totalDiz - totalSai;
      setText('[data-card="saldo"]', formatCurrency(saldo));
      setText('[data-card="saldo-date"]', formatDate(saidasData.updatedAt || saidasData.updated_at || dizimosData.updatedAt || dizimosData.updated_at));
      applyCardTone('[data-card="saldo"]', saldo, 0, true);

      const label = document.querySelector('[data-range-label]');
      if (label) {
        label.textContent = `Aplicando ${rangeLabelText(range)}`;
      }

      if (statusEl) statusEl.textContent = '';
    } catch (e) {
      if (statusEl) statusEl.textContent = 'Não foi possível carregar o painel agora.';
      console.error(e);
    }
  };

  window.addEventListener('DOMContentLoaded', render);
  window.addEventListener('md:historyUpdated', render);
})();
