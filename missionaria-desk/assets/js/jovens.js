import { loadJSON, formatDate } from './dataLoader.js';

(() => {
  const statusEl = document.querySelector("[data-status]");
  const tbody = document.querySelector("#jovens-table tbody");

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

  const renderRows = (jovens) => {
    if (!tbody) return;
    if (!jovens.length) {
      tbody.innerHTML = "<tr><td colspan=\"6\">Nenhum jovem cadastrado.</td></tr>";
      return;
    }
    tbody.innerHTML = jovens
      .map((jovem) => {
        const isHistory = jovem._historyIndex !== undefined && jovem._historyIndex !== null;
        const histAttr = isHistory ? `data-history-index="${jovem._historyIndex}"` : '';
        return `
        <tr ${histAttr}>
          <td>${escapeHtml(jovem.nome)}</td>
          <td>${escapeHtml(jovem.idade)}</td>
          <td>${escapeHtml(jovem.status)}</td>
          <td>${escapeHtml(jovem.ministerio)}</td>
          <td>${formatDate(jovem.ultimaPresenca)}</td>
          <td class="table-actions">
            <button class="open-btn" data-action="view" title="Ver jovem" aria-label="Ver jovem">Ver</button>
            <button class="delete-btn" data-action="delete" ${isHistory ? `data-history-index="${jovem._historyIndex}"` : ''} title="Excluir" aria-label="Excluir">Excluir</button>
            <button class="edit-btn" data-action="edit" ${isHistory ? `data-history-index="${jovem._historyIndex}"` : ''} title="Editar" aria-label="Editar">Editar</button>
          </td>
        </tr>
      `;
      })
      .join("");
  };

  const init = async () => {
    try {
      const data = await loadJSON(new URL('../data/jovens.json', import.meta.url).href);
      const jovens = data.jovens || [];
      const history = JSON.parse(localStorage.getItem('md_history_jovens') || '[]');
      const forms = await import('./forms.js');
      const visibleStatics = jovens.filter(j => !forms.isStaticHidden('jovens', j));
      const mappedHistory = history.map((h, i) => ({
        nome: h.nome || h.name || '-',
        idade: h.idade || h.age || '',
        status: h.status || 'Ativo',
        ministerio: h.ministerio || '',
        ultimaPresenca: h.ultimaPresenca || h.ultima || h.date || null,
        _historyIndex: i
      }));
      const merged = [...visibleStatics, ...mappedHistory];

      setText('[data-updated]', formatDate(data.updatedAt));
      setText("[data-count=\"total\"]", merged.length);
      const ativos = merged.filter((j) => (j.status || '').toLowerCase() === "ativo").length;
      setText("[data-count=\"ativos\"]", ativos);

      renderRows(merged);
    } catch (error) {
      if (statusEl) {
        statusEl.textContent = "Nao foi possivel carregar os jovens.";
        statusEl.classList.add("status-error");
      }
      console.error(error);
    }
  };

  window.addEventListener('md:historyUpdated', init);
  window.addEventListener('storage', init);

  if (tbody) {
    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const tr = btn.closest('tr');
      const cells = tr.querySelectorAll('td');
      const rowData = {
        nome: (cells[0]?.textContent || '').trim(),
        idade: (cells[1]?.textContent || '').trim(),
        status: (cells[2]?.textContent || '').trim(),
        ministerio: (cells[3]?.textContent || '').trim(),
        ultimaPresenca: (cells[4]?.textContent || '').trim(),
      };
      const histIdxAttr = btn.dataset.historyIndex || tr.dataset.historyIndex;

      if (action === 'delete') {
        if (histIdxAttr !== undefined && histIdxAttr !== '') {
          const arr = JSON.parse(localStorage.getItem('md_history_jovens') || '[]');
          const reverseIdx = arr.length - 1 - Number(histIdxAttr);
          if (confirm('Excluir este registro?')) {
            import('./forms.js').then(m => m.deleteEntryByReverseIndex('jovens', reverseIdx));
          }
        } else {
          if (confirm('Ocultar este jovem da lista estática?')) {
            import('./forms.js').then(m => m.hideStaticEntry('jovens', { nome: rowData.nome, status: rowData.status, ministerio: rowData.ministerio }));
          }
        }
      } else if (action === 'edit') {
        if (histIdxAttr !== undefined && histIdxAttr !== '') {
          const arr = JSON.parse(localStorage.getItem('md_history_jovens') || '[]');
          const reverseIdx = arr.length - 1 - Number(histIdxAttr);
          import('./forms.js').then(m => m.openModalForEdit('jovens', reverseIdx));
        } else {
          import('./forms.js').then(m => {
            m.openModal('jovens');
            setTimeout(() => {
              const nome = document.getElementById('nome'); if (nome) nome.value = rowData.nome;
              const idade = document.getElementById('idade'); if (idade) idade.value = rowData.idade;
              const status = document.getElementById('status'); if (status) status.value = rowData.status;
              const ministerio = document.getElementById('ministerio'); if (ministerio) ministerio.value = rowData.ministerio;
              const ultima = document.getElementById('ultimaPresenca'); if (ultima) ultima.value = rowData.ultimaPresenca;
            }, 40);
          });
        }
      } else if (action === 'view') {
        // simple view handled by edit for now
      }
    });
  }

  init();
})();
