import { loadJSON, formatCurrency, formatDate } from './dataLoader.js';
import { showDrawer } from './drawer.js';

(() => {
  const statusEl = document.querySelector("[data-status]");
  const tbody = document.querySelector("#dizimos-table tbody");

  const setText = (selector, text) => {
    const el = document.querySelector(selector);
    if (el) {
      el.textContent = text;
    }
  };

  function escapeHtml(s) {
    if (!s) return '';
    return String(s).replace(/[&<>"']/g, function (c) { return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; });
  }

  const renderRows = (lancamentos) => {
    if (!tbody) {
      return;
    }
    if (!lancamentos.length) {
      tbody.innerHTML = "<tr><td colspan=\"5\">Nenhum lancamento cadastrado.</td></tr>";
      return;
    }
    tbody.innerHTML = lancamentos
      .map((item) => {
        const isHistory = item._historyIndex !== undefined && item._historyIndex !== null;
        const histAttr = isHistory ? `data-history-index="${item._historyIndex}"` : '';
        return `
        <tr ${histAttr}>
          <td>${escapeHtml(formatMonthLocal(item.mes) || item.mes)}</td>
          <td>${formatCurrency(item.valor)}</td>
          <td>${escapeHtml(item.metodo)}</td>
          <td>${escapeHtml(item.responsavel)}</td>
          <td class="table-actions">
            <button class="open-btn" data-action="view" title="Ver lançamento" aria-label="Ver lançamento">Ver</button>
            <button class="delete-btn" data-action="delete" ${isHistory ? `data-history-index="${item._historyIndex}"` : ''} aria-label="Excluir lançamento" title="Excluir">Excluir</button>
            <button class="edit-btn" data-action="edit" ${isHistory ? `data-history-index="${item._historyIndex}"` : ''} title="Editar" aria-label="Editar">Editar</button>
            <button class="more-btn" data-action="more" title="Mais ações" aria-label="Mais ações">⋯</button>
          </td>
        </tr>
      `;
      })
      .join("");
  }; 

  // Purge demo entries from history storage (id starting with 'demo') and clear demo flags
  function purgeDemoEntries() {
    try {
      const key = 'md_history_dizimos';
      const arr = JSON.parse(localStorage.getItem(key) || '[]');
      const filtered = Array.isArray(arr) ? arr.filter(it => { try { return !(String(it.id || '').startsWith('demo')); } catch (e) { return true; } }) : arr;
      if (filtered.length !== (arr && arr.length ? arr.length : 0)) {
        localStorage.setItem(key, JSON.stringify(filtered));
        console.info('MissionariaDesk: removed demo entries from md_history_dizimos');
      }
      // Remove demo helper flags
      localStorage.removeItem('md_demo_seeded_dizimos');
      localStorage.removeItem('md_demo_cleared_hidden_dizimos');
    } catch (e) { console.error('Error purging demo entries', e); }
  }

  const init = async () => {
    // purge any leftover demo entries (one-time clean)
    purgeDemoEntries();
    try {
      const data = await loadJSON(new URL('../data/dizimos.json', import.meta.url).href);
      const lancamentos = data.lancamentos || [];
      const history = JSON.parse(localStorage.getItem('md_history_dizimos') || '[]');
      const forms = await import('./forms.js');
      const visibleStatics = lancamentos.filter(l => !forms.isStaticHidden('dizimos', l));
      let mapped = history.map((h, i) => ({ mes: h.mes || h.title || '', valor: Number(h.amount || h.valor || 0), metodo: h.metodo || '', responsavel: h.responsavel || '', _createdAt: h.createdAt, _historyIndex: i }));
      let merged = [...visibleStatics, ...mapped];
      let total = merged.reduce((acc, item) => acc + Number(item.valor || 0), 0);

      // Diagnostics logging to help debugging missing rows
      console.info('Dizimos: static total=', lancamentos.length, 'hiddenFiltered=', visibleStatics.length, 'history=', history.length, 'mapped=', mapped.length, 'merged=', merged.length);

      // No auto-seeding in production: rely on static data and any existing history
      if (!merged.length) {
        console.info('Dizimos: no rows found');
      }

      setText('[data-updated]', formatDate(data.updatedAt));
      setText('[data-total]', formatCurrency(total));
      setText("[data-count=\"lancamentos\"]", merged.length);


      if (!merged.length && statusEl) {
        statusEl.textContent = 'Nenhum lançamento disponível (verifique data/dizimos.json e localStorage: md_history_dizimos / md_history_hidden_dizimos)';
        statusEl.classList.add('status-warning');
      }

      renderRows(merged);
    } catch (error) {
      if (statusEl) {
        statusEl.textContent = "Nao foi possivel carregar os dizimos.";
        statusEl.classList.add("status-error");
      }
      console.error(error);
    }
  };


  if (tbody) {
    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const tr = btn.closest('tr');
      const cells = tr.querySelectorAll('td');
      const rowData = {
        mes: (cells[0] && cells[0].textContent || '').trim(),
        valor: (cells[1] && cells[1].textContent || '').trim(),
        metodo: (cells[2] && cells[2].textContent || '').trim(),
        responsavel: (cells[3] && cells[3].textContent || '').trim()
      };
      const histIdxAttr = btn.dataset.historyIndex || tr.dataset.historyIndex;


      if (action === 'delete') {
        if (histIdxAttr !== undefined && histIdxAttr !== '') {
          const arr = JSON.parse(localStorage.getItem('md_history_dizimos') || '[]');
          const reverseIdx = arr.length - 1 - Number(histIdxAttr);
          if (confirm('Excluir este registro?')) import('./forms.js').then(m => m.deleteEntryByReverseIndex('dizimos', reverseIdx));
        } else {
          // normalize: remove any non-digit/comma/dot characters
          const parsed = Number((rowData.valor || '').replace(/[^\d,\.]/g, '').replace(',', '.')) || 0;
          if (confirm('Excluir este lançamento (será ocultado da lista)?')) {
            import('./forms.js').then(m => m.hideStaticEntry('dizimos', { mes: rowData.mes, valor: parsed, metodo: rowData.metodo, responsavel: rowData.responsavel }));
          }
        }
      } else if (action === 'adopt') {
        // adopt static row into history
        const parsedValor = Number((rowData.valor || '').replace(/[^\d\,\.]/g, '').replace(',', '.')) || 0;
        const obj = { mes: rowData.mes, amount: parsedValor, valor: parsedValor, metodo: rowData.metodo, responsavel: rowData.responsavel };
        if (confirm('Salvar este lançamento no histórico e ocultar da lista estática?')) {
          import('./forms.js').then(m => m.adoptStaticEntry('dizimos', obj, true));
        }
      } else if (action === 'edit') {
        if (histIdxAttr !== undefined && histIdxAttr !== '') {
          const arr = JSON.parse(localStorage.getItem('md_history_dizimos') || '[]');
          const reverseIdx = arr.length - 1 - Number(histIdxAttr);
          import('./forms.js').then(m => m.openModalForEdit('dizimos', reverseIdx));
        } else {
          import('./forms.js').then(m => {
            m.openModal('dizimos');
            setTimeout(() => {
              const mes = document.getElementById('mes'); if (mes) mes.value = rowData.mes;
              const amount = document.getElementById('amount'); if (amount) amount.value = rowData.valor ? rowData.valor.replace(/[^\d,\.]*/g,'') : '';
              const metodo = document.getElementById('metodo'); if (metodo) metodo.value = rowData.metodo;
              const responsavel = document.getElementById('responsavel'); if (responsavel) responsavel.value = rowData.responsavel;
            }, 40);
          });
        }
      } else if (action === 'view') {
        openDrawerForDizimo(rowData, histIdxAttr);
      } else if (action === 'more') {
        alert('Ações adicionais serão implementadas em breve.');
      }
    });
  }

  function formatMonthLocal(ym) {
    if (!ym) return '';
    try {
      // accept YYYY-MM or ISO date
      const d = ym.length === 7 ? new Date(ym + '-01') : new Date(ym);
      return d.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
    } catch (e) { return ym; }
  }

  function openDrawerForDizimo(data, histIdx) {
    const isHistory = histIdx !== undefined && histIdx !== '';
    showDrawer({
      title: formatMonthLocal(data.mes) || 'Dízimo',
      rows: [
        { label: 'Valor', value: data.valor },
        { label: 'Método', value: data.metodo },
        { label: 'Responsável', value: data.responsavel },
      ],
      onEdit: () => {
        if (isHistory) {
          const arr = JSON.parse(localStorage.getItem('md_history_dizimos') || '[]');
          const reverseIdx = arr.length - 1 - Number(histIdx);
          return import('./forms.js').then(m => m.openModalForEdit('dizimos', reverseIdx));
        }
        return import('./forms.js').then(m => {
          m.openModal('dizimos');
          setTimeout(() => {
            const mes = document.getElementById('mes'); if (mes) mes.value = data.mes || '';
            const amount = document.getElementById('amount'); if (amount) amount.value = data.valor || '';
            const metodo = document.getElementById('metodo'); if (metodo) metodo.value = data.metodo || '';
          }, 40);
        });
      }
    });
  }

  window.addEventListener('md:historyUpdated', init);
  window.addEventListener('storage', init);

  init();
})();
