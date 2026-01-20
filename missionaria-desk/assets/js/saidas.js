import { loadJSON, formatDate, formatCurrency } from './dataLoader.js';
import { showDrawer } from './drawer.js';

(() => {
  const statusEl = document.querySelector('[data-status]');
  const tbody = document.querySelector('#saidas-table tbody');

  const setText = (sel, val) => { const el = document.querySelector(sel); if (el) el.textContent = val; };

  const normalizeSaida = (s, histIndex) => ({
    data: s.data || s.date || '',
    categoria: s.categoria || s.tipo || '',
    descricao: s.descricao || s.notes || '',
    valor: Number(s.valor ?? s.amount ?? 0),
    responsavel: s.responsavel || '',
    _historyIndex: typeof histIndex === 'number' ? histIndex : undefined,
  });

  const mapHistory = (arr) => arr.map((s, i) => normalizeSaida(s, i));

  const encodeEntry = (entry) => encodeURIComponent(JSON.stringify(entry));

  const renderRows = (saidas) => {
    if (!tbody) return;
    if (!saidas.length) {
      tbody.innerHTML = '<tr><td colspan="6">Nenhuma saída registrada.</td></tr>';
      return;
    }
    tbody.innerHTML = saidas.map((s) => {
      const histAttr = s._historyIndex !== undefined ? `data-history-index="${s._historyIndex}"` : '';
      const entryAttr = `data-entry="${encodeEntry(s)}"`;
      return `
        <tr ${histAttr} ${entryAttr}>
          <td>${formatDate(s.data)}</td>
          <td>${s.categoria || '-'}</td>
          <td>${s.descricao || '-'}</td>
          <td>${formatCurrency(s.valor)}</td>
          <td>${s.responsavel || '-'}</td>
          <td class="table-actions">
            <button class="open-btn" data-action="view" ${entryAttr} title="Ver">Ver</button>
            <button class="delete-btn" data-action="delete" ${histAttr} title="Excluir">Excluir</button>
            <button class="edit-btn" data-action="edit" ${histAttr} ${entryAttr} title="Editar">Editar</button>
          </td>
        </tr>
      `;
    }).join('');
  };

  const openDrawer = (s, histIdx) => {
    const isHistory = histIdx !== undefined && histIdx !== null;
    showDrawer({
      title: s.categoria || 'Saída',
      rows: [
        { label: 'Data', value: formatDate(s.data) },
        { label: 'Categoria', value: s.categoria || '-' },
        { label: 'Descrição', value: s.descricao || '-' },
        { label: 'Valor', value: formatCurrency(s.valor) },
        { label: 'Responsável', value: s.responsavel || '-' },
      ],
      onEdit: () => {
        if (isHistory) {
          return import('./forms.js').then((m) => m.openModalForEdit('saidas', Number(histIdx)));
        }
        return import('./forms.js').then((m) => m.openModalPrefill('saidas', s));
      }
    });
  };

  const init = async () => {
    try {
      const data = await loadJSON(new URL('../data/saidas.json', import.meta.url).href);
      const statics = (data.saidas || []).map((s) => normalizeSaida(s));
      const history = mapHistory(JSON.parse(localStorage.getItem('md_history_saidas') || '[]'));
      const merged = [...statics, ...history].sort((a, b) => (new Date(b.data || 0)) - (new Date(a.data || 0)));
      setText('[data-updated]', formatDate(data.updatedAt));
      setText('[data-count="total"]', merged.length);
      renderRows(merged);
    } catch (e) {
      if (statusEl) { statusEl.textContent = 'Não foi possível carregar saídas.'; statusEl.classList.add('status-error'); }
      console.error(e);
    }
  };

  if (tbody) {
    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const tr = btn.closest('tr');
      let row = null;
      try {
        row = JSON.parse(decodeURIComponent(btn.dataset.entry || tr.dataset.entry || '{}'));
      } catch (err) { row = null; }
      if (!row) {
        const cells = tr.querySelectorAll('td');
        row = {
          data: cells[0]?.textContent?.trim() || '',
          categoria: cells[1]?.textContent?.trim() || '',
          descricao: cells[2]?.textContent?.trim() || '',
          valor: cells[3]?.textContent?.trim() || '',
          responsavel: cells[4]?.textContent?.trim() || '',
        };
      }
      const histIdxRaw = btn.dataset.historyIndex || tr.dataset.historyIndex;
      const histIdx = histIdxRaw === undefined ? undefined : Number(histIdxRaw);
      if (typeof row.valor === 'string') {
        const cleaned = row.valor.replace(/[^\d,-]/g, '').replace(',', '.');
        row.valor = Number(cleaned) || 0;
      }
      const action = btn.dataset.action;
      if (action === 'view') {
        openDrawer(row, histIdx);
      } else if (action === 'edit') {
        if (histIdx !== undefined && !Number.isNaN(histIdx)) {
          import('./forms.js').then((m) => m.openModalForEdit('saidas', histIdx));
        } else {
          import('./forms.js').then((m) => m.openModalPrefill('saidas', row));
        }
      } else if (action === 'delete') {
        if (histIdx !== undefined && !Number.isNaN(histIdx)) {
          const arr = JSON.parse(localStorage.getItem('md_history_saidas') || '[]');
          const reverseIdx = arr.length - 1 - Number(histIdx);
          if (confirm('Excluir este registro?')) {
            import('./forms.js').then((m) => m.deleteEntryByReverseIndex('saidas', reverseIdx));
          }
        }
      }
    });
  }

  window.addEventListener('md:historyUpdated', init);
  window.addEventListener('storage', init);
  init();
})();
