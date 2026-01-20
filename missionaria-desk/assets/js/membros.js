import { loadJSON, formatDate } from './dataLoader.js';
import { showDrawer } from './drawer.js';

(() => {
  const statusEl = document.querySelector("[data-status]");
  const tbody = document.querySelector("#membros-table tbody");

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

  const renderRows = (membros) => {
    if (!tbody) {
      return;
    }
    if (!membros.length) {
      tbody.innerHTML = "<tr><td colspan=\"6\">Nenhum membro cadastrado.</td></tr>";
      return;
    }
    tbody.innerHTML = membros
      .map((membro) => {
        const isHistory = membro._historyIndex !== undefined && membro._historyIndex !== null;
        const historyAttr = isHistory ? `data-history-index="${membro._historyIndex}"` : '';
        return `
        <tr ${historyAttr}>
          <td>${membro.nome}</td>
          <td>${membro.cargo}</td>
          <td>${membro.ministerio}</td>
          <td>${membro.status}</td>
          <td>${formatDate(membro.batismo)}</td>
          <td class="table-actions">
            <button class="open-btn" data-action="view" title="Ver membro" aria-label="Ver membro">Ver</button>
            <button class="delete-btn" data-action="delete" ${isHistory ? `data-history-index="${membro._historyIndex}"` : ''} title="Excluir" aria-label="Excluir">Excluir</button>
            <button class="edit-btn" data-action="edit" ${isHistory ? `data-history-index="${membro._historyIndex}"` : ''} title="Editar" aria-label="Editar">Editar</button>
            <button class="more-btn" data-action="more" title="Mais ações" aria-label="Mais ações">⋯</button>
          </td>
        </tr>
      `;
      })
      .join("");
  };

  const init = async () => {
    try {
      const data = await loadJSON(new URL('../data/membros.json', import.meta.url).href);
      const membros = data.membros || [];
      const history = JSON.parse(localStorage.getItem('md_history_membros') || '[]');
      // filter out static entries that have been hidden (delegate check to forms module)
      const forms = await import('./forms.js');
      const visibleStatics = membros.filter(m => !forms.isStaticHidden('membros', m));
      // map history entries to the same shape expected by the table
      const mappedHistory = history.map((h, i) => ({
        nome: h.name || h.nome || '—',
        cargo: h.cargo || '',
        ministerio: h.ministerio || '',
        status: h.status || 'Ativo',
        batismo: h.batismo || null,
        _createdAt: h.createdAt,
        _historyIndex: i
      }));
      const merged = [...visibleStatics, ...mappedHistory];

      setText('[data-updated]', formatDate(data.updatedAt));
      setText("[data-count=\"total\"]", merged.length);
      const ativos = merged.filter((membro) => (membro.status || '').toLowerCase() === "ativo").length;
      setText("[data-count=\"ativos\"]", ativos);

      renderRows(merged);
    } catch (error) {
      if (statusEl) {
        statusEl.textContent = "Nao foi possivel carregar os membros.";
        statusEl.classList.add("status-error");
      }
      console.error(error);
    }
  };

  // refresh on history updates
  window.addEventListener('md:historyUpdated', init);
  window.addEventListener('storage', init);

  // Action handlers for per-row buttons (View / Edit / More)
  if (tbody) {
    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const tr = btn.closest('tr');
      const cells = tr.querySelectorAll('td');
      const rowData = {
        nome: (cells[0] && cells[0].textContent || '').trim(),
        cargo: (cells[1] && cells[1].textContent || '').trim(),
        ministerio: (cells[2] && cells[2].textContent || '').trim(),
        status: (cells[3] && cells[3].textContent || '').trim(),
        batismo: (cells[4] && cells[4].textContent || '').trim(),
      };
      const histIdxAttr = btn.dataset.historyIndex || tr.dataset.historyIndex;

      if (action === 'delete') {
        if (histIdxAttr !== undefined && histIdxAttr !== '') {
          const arr = JSON.parse(localStorage.getItem('md_history_membros') || '[]');
          const reverseIdx = arr.length - 1 - Number(histIdxAttr);
          if (confirm('Excluir este registro?')) {
            import('./forms.js').then(m => m.deleteEntryByReverseIndex('membros', reverseIdx));
          }
        } else {
          if (confirm('Excluir este membro (será ocultado da lista)?')) {
            import('./forms.js').then(m => {
              m.hideStaticEntry('membros', { nome: rowData.nome, cargo: rowData.cargo, ministerio: rowData.ministerio });
            });
          }
        }
      } else if (action === 'edit') {
        if (histIdxAttr !== undefined && histIdxAttr !== '') {
          const arr = JSON.parse(localStorage.getItem('md_history_membros') || '[]');
          const reverseIdx = arr.length - 1 - Number(histIdxAttr);
          import('./forms.js').then(m => m.openModalForEdit('membros', reverseIdx));
        } else {
          import('./forms.js').then(m => {
            m.openModal('membros');
            setTimeout(() => {
              const name = document.getElementById('name'); if (name) name.value = rowData.nome;
              const cargo = document.getElementById('cargo'); if (cargo) cargo.value = rowData.cargo;
              const ministerio = document.getElementById('ministerio'); if (ministerio) ministerio.value = rowData.ministerio;
              const status = document.getElementById('status'); if (status) status.value = rowData.status;
              const batismo = document.getElementById('batismo'); if (batismo && rowData.batismo) batismo.value = rowData.batismo;
            }, 40);
          });
        }
      } else if (action === 'view') {
        openDrawerForMember(rowData, histIdxAttr);
      } else if (action === 'more') {
        // placeholder for future kebab menu
        alert('Ações adicionais serão implementadas em breve.');
      }
    });
  }

  function openDrawerForMember(data, histIdx) {
    const isHistory = histIdx !== undefined && histIdx !== '';
    showDrawer({
      title: data.nome || 'Membro',
      rows: [
        { label: 'Cargo', value: data.cargo },
        { label: 'Ministerio', value: data.ministerio },
        { label: 'Status', value: data.status },
        { label: 'Batismo', value: data.batismo },
      ],
      onEdit: () => {
        if (isHistory) {
          const arr = JSON.parse(localStorage.getItem('md_history_membros') || '[]');
          const reverseIdx = arr.length - 1 - Number(histIdx);
          return import('./forms.js').then(m => m.openModalForEdit('membros', reverseIdx));
        }
        return import('./forms.js').then(m => {
          m.openModal('membros');
          setTimeout(() => {
            const name = document.getElementById('name'); if (name) name.value = data.nome || '';
            const cargo = document.getElementById('cargo'); if (cargo) cargo.value = data.cargo || '';
            const ministerio = document.getElementById('ministerio'); if (ministerio) ministerio.value = data.ministerio || '';
            const status = document.getElementById('status'); if (status) status.value = data.status || '';
            const batismo = document.getElementById('batismo'); if (batismo && data.batismo) batismo.value = data.batismo;
          }, 40);
        });
      }
    });
  }

  init();
})();
