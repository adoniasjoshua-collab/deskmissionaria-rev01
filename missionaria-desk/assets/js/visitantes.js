import { loadJSON, formatDate } from './dataLoader.js';
import { showDrawer } from './drawer.js';

(() => {
  const statusEl = document.querySelector("[data-status]");
  const tbody = document.querySelector("#visitantes-table tbody");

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

  const renderRows = (visitas) => {
    if (!tbody) {
      return;
    }
    if (!visitas.length) {
      tbody.innerHTML = "<tr><td colspan=\"6\">Nenhum visitante cadastrado.</td></tr>";
      return;
    }
    tbody.innerHTML = visitas
      .map((visita) => {
        const isHistory = visita._historyIndex !== undefined && visita._historyIndex !== null;
        const histAttr = isHistory ? `data-history-index="${visita._historyIndex}"` : '';
        return `
        <tr ${histAttr}>
          <td>${escapeHtml(visita.nome)}</td>
          <td>${formatDate(visita.data)}</td>
          <td>${escapeHtml(visita.origem)}</td>
          <td>${escapeHtml(visita.contato)}</td>
          <td>${escapeHtml(visita.interesse)}</td>
          <td class="table-actions">
            <button class="open-btn" data-action="view" title="Ver visitante" aria-label="Ver visitante">Ver</button>
            <button class="delete-btn" data-action="delete" ${isHistory ? `data-history-index="${visita._historyIndex}"` : ''} title="Excluir" aria-label="Excluir">Excluir</button>
            <button class="edit-btn" data-action="edit" ${isHistory ? `data-history-index="${visita._historyIndex}"` : ''} title="Editar" aria-label="Editar">Editar</button>
            <button class="more-btn" data-action="more" title="Mais ações" aria-label="Mais ações">⋯</button>
          </td>
        </tr>
      `;
      })
      .join("");
  };

  const init = async () => {
    try {
      const data = await loadJSON(new URL('../data/visitantes.json', import.meta.url).href);
      const visitas = data.visitas || [];
      const history = JSON.parse(localStorage.getItem('md_history_visitantes') || '[]');
      // filter out static entries that were hidden by the user
      const forms = await import('./forms.js');
      const visibleStatics = visitas.filter(v => !forms.isStaticHidden('visitantes', v));
      const mapped = history.map((h, i) => ({ nome: h.name || h.nome || '—', data: h.date || h.data || null, origem: h.origem || '', contato: h.contato || '', interesse: h.interesse || '', _createdAt: h.createdAt, _historyIndex: i }));
      const merged = [...visibleStatics, ...mapped];

      setText('[data-updated]', formatDate(data.updatedAt));
      setText("[data-count=\"total\"]", merged.length);
      renderRows(merged);
    } catch (error) {
      if (statusEl) {
        statusEl.textContent = "Nao foi possivel carregar os visitantes.";
        statusEl.classList.add("status-error");
      }
      console.error(error);
    }
  };

  window.addEventListener('md:historyUpdated', init);
  window.addEventListener('storage', init);

  // per-row action handlers
  if (tbody) {
    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const tr = btn.closest('tr');
      const cells = tr.querySelectorAll('td');
      const rowData = {
        nome: (cells[0] && cells[0].textContent || '').trim(),
        data: (cells[1] && cells[1].textContent || '').trim(),
        origem: (cells[2] && cells[2].textContent || '').trim(),
        contato: (cells[3] && cells[3].textContent || '').trim(),
        interesse: (cells[4] && cells[4].textContent || '').trim()
      };
      const histIdxAttr = btn.dataset.historyIndex || tr.dataset.historyIndex;

      if (action === 'delete') {
        if (histIdxAttr !== undefined && histIdxAttr !== '') {
          const arr = JSON.parse(localStorage.getItem('md_history_visitantes') || '[]');
          const reverseIdx = arr.length - 1 - Number(histIdxAttr);
          if (confirm('Excluir este registro?')) {
            import('./forms.js').then(m => m.deleteEntryByReverseIndex('visitantes', reverseIdx));
          }
        } else {
          if (confirm('Excluir este visitante (será ocultado da lista)?')) {
            import('./forms.js').then(m => m.hideStaticEntry('visitantes', { nome: rowData.nome, data: rowData.data, contato: rowData.contato }));
          }
        }
      } else if (action === 'edit') {
        if (histIdxAttr !== undefined && histIdxAttr !== '') {
          const arr = JSON.parse(localStorage.getItem('md_history_visitantes') || '[]');
          const reverseIdx = arr.length - 1 - Number(histIdxAttr);
          import('./forms.js').then(m => m.openModalForEdit('visitantes', reverseIdx));
        } else {
          import('./forms.js').then(m => {
            m.openModal('visitantes');
            setTimeout(() => {
              const nome = document.getElementById('nome'); if (nome) nome.value = rowData.nome;
              const dataEl = document.getElementById('data'); if (dataEl) dataEl.value = rowData.data;
              const contato = document.getElementById('contato'); if (contato) contato.value = rowData.contato;
              const origem = document.getElementById('origem'); if (origem) origem.value = rowData.origem;
              const interesse = document.getElementById('interesse'); if (interesse) interesse.value = rowData.interesse;
            }, 40);
          });
        }
      } else if (action === 'view') {
        openDrawerForVisitante(rowData, histIdxAttr);
      } else if (action === 'more') {
        alert('Ações adicionais serão implementadas em breve.');
      }
    });
  }

  function openDrawerForVisitante(data, histIdx) {
    const isHistory = histIdx !== undefined && histIdx !== '';
    showDrawer({
      title: data.nome || 'Visitante',
      rows: [
        { label: 'Data', value: data.data },
        { label: 'Contato', value: data.contato },
        { label: 'Origem', value: data.origem },
        { label: 'Interesse', value: data.interesse },
      ],
      onEdit: () => {
        if (isHistory) {
          const arr = JSON.parse(localStorage.getItem('md_history_visitantes') || '[]');
          const reverseIdx = arr.length - 1 - Number(histIdx);
          return import('./forms.js').then(m => m.openModalForEdit('visitantes', reverseIdx));
        }
        return import('./forms.js').then(m => {
          m.openModal('visitantes');
          setTimeout(() => {
            const nome = document.getElementById('nome'); if (nome) nome.value = data.nome || '';
            const dataEl = document.getElementById('data'); if (dataEl) dataEl.value = data.data || '';
            const contato = document.getElementById('contato'); if (contato) contato.value = data.contato || '';
            const origem = document.getElementById('origem'); if (origem) origem.value = data.origem || '';
            const interesse = document.getElementById('interesse'); if (interesse) interesse.value = data.interesse || '';
          }, 40);
        });
      }
    });
  }

  init();
})();
