import { loadJSON, formatDate } from './dataLoader.js';
import { showDrawer } from './drawer.js';

(() => {
  const statusEl = document.querySelector("[data-status]");
  const tbody = document.querySelector("#cultos-table tbody");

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

  const renderRows = (cultos) => {
    if (!tbody) {
      return;
    }
    if (!cultos.length) {
      tbody.innerHTML = "<tr><td colspan=\"6\">Nenhum culto cadastrado.</td></tr>";
      return;
    }
    tbody.innerHTML = cultos
      .map((culto) => {
        const isHistory = culto._historyIndex !== undefined && culto._historyIndex !== null;
        const histAttr = isHistory ? `data-history-index="${culto._historyIndex}"` : '';
        return `
        <tr ${histAttr}>
          <td>${formatDate(culto.data)}</td>
          <td>${escapeHtml(culto.horario)}</td>
          <td>${escapeHtml(culto.titulo)}</td>
          <td>${escapeHtml(culto.responsavel)}</td>
          <td>${escapeHtml(culto.local)}</td>
          <td class="table-actions">
            <button class="open-btn" data-action="view" title="Ver culto" aria-label="Ver culto">Ver</button>
            <button class="delete-btn" data-action="delete" ${isHistory ? `data-history-index="${culto._historyIndex}"` : ''} title="Excluir" aria-label="Excluir">Excluir</button>
            <button class="edit-btn" data-action="edit" ${isHistory ? `data-history-index="${culto._historyIndex}"` : ''} title="Editar" aria-label="Editar">Editar</button>
            <button class="more-btn" data-action="more" title="Mais ações" aria-label="Mais ações">⋯</button>
          </td>
        </tr>
      `;
      })
      .join("");
  };

  const init = async () => {
    try {
      const data = await loadJSON(new URL('../data/cultos.json', import.meta.url).href);
      const cultos = data.cultos || [];
      const history = JSON.parse(localStorage.getItem('md_history_cultos') || '[]');
      // filter out static entries hidden by the user
      const forms = await import('./forms.js');
      const visibleStatics = cultos.filter(c => !forms.isStaticHidden('cultos', c));
      const mapped = history.map((h, i) => ({ titulo: h.title || h.titulo || '—', data: h.date || h.data || null, horario: h.horario || '', responsavel: h.responsavel || '', local: h.local || '', _createdAt: h.createdAt, _historyIndex: i }));
      const merged = [...visibleStatics, ...mapped];
      const ordenados = [...merged].sort((a, b) => new Date(a.data) - new Date(b.data));

      setText('[data-updated]', formatDate(data.updatedAt));
      renderRows(ordenados);

      const proximo = ordenados[0];
      if (proximo) {
        setText("[data-next]", proximo.titulo);
        setText(
          "[data-next-meta]",
          `${formatDate(proximo.data)} - ${proximo.horario} - ${proximo.local}`
        );
      } else {
        setText("[data-next]", "Sem cultos cadastrados");
      }
    } catch (error) {
      if (statusEl) {
        statusEl.textContent = "Nao foi possivel carregar os cultos.";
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
        data: (cells[0] && cells[0].textContent || '').trim(),
        horario: (cells[1] && cells[1].textContent || '').trim(),
        titulo: (cells[2] && cells[2].textContent || '').trim(),
        responsavel: (cells[3] && cells[3].textContent || '').trim(),
        local: (cells[4] && cells[4].textContent || '').trim()
      };
      const histIdxAttr = btn.dataset.historyIndex || tr.dataset.historyIndex;

      if (action === 'delete') {
        if (histIdxAttr !== undefined && histIdxAttr !== '') {
          const arr = JSON.parse(localStorage.getItem('md_history_cultos') || '[]');
          const reverseIdx = arr.length - 1 - Number(histIdxAttr);
          if (confirm('Excluir este registro?')) {
            import('./forms.js').then(m => m.deleteEntryByReverseIndex('cultos', reverseIdx));
          }
        } else {
          if (confirm('Excluir este culto (será ocultado da lista)?')) {
            import('./forms.js').then(m => m.hideStaticEntry('cultos', { titulo: rowData.titulo, data: rowData.data, local: rowData.local }));
          }
        }
      } else if (action === 'edit') {
        if (histIdxAttr !== undefined && histIdxAttr !== '') {
          const arr = JSON.parse(localStorage.getItem('md_history_cultos') || '[]');
          const reverseIdx = arr.length - 1 - Number(histIdxAttr);
          import('./forms.js').then(m => m.openModalForEdit('cultos', reverseIdx));
        } else {
          import('./forms.js').then(m => {
            m.openModal('cultos');
            setTimeout(() => {
              const title = document.getElementById('title'); if (title) title.value = rowData.titulo;
              const date = document.getElementById('date'); if (date) date.value = rowData.data;
              const time = document.getElementById('time'); if (time) time.value = rowData.horario;
              const preacher = document.getElementById('preacher'); if (preacher) preacher.value = rowData.responsavel;
            }, 40);
          });
        }
      } else if (action === 'view') {
        openDrawerForCulto(rowData, histIdxAttr);
      } else if (action === 'more') {
        alert('Ações adicionais serão implementadas em breve.');
      }
    });
  }

  function openDrawerForCulto(data, histIdx) {
    const isHistory = histIdx !== undefined && histIdx !== '';
    showDrawer({
      title: data.titulo || 'Culto',
      rows: [
        { label: 'Data', value: data.data },
        { label: 'Horário', value: data.horario },
        { label: 'Responsável', value: data.responsavel },
        { label: 'Local', value: data.local },
      ],
      onEdit: () => {
        if (isHistory) {
          const arr = JSON.parse(localStorage.getItem('md_history_cultos') || '[]');
          const reverseIdx = arr.length - 1 - Number(histIdx);
          return import('./forms.js').then(m => m.openModalForEdit('cultos', reverseIdx));
        }
        return import('./forms.js').then(m => {
          m.openModal('cultos');
          setTimeout(() => {
            const title = document.getElementById('title'); if (title) title.value = data.titulo || '';
            const date = document.getElementById('date'); if (date) date.value = data.data || '';
            const time = document.getElementById('time'); if (time) time.value = data.horario || '';
            const preacher = document.getElementById('preacher'); if (preacher) preacher.value = data.responsavel || '';
          }, 40);
        });
      }
    });
  }

  window.addEventListener('md:historyUpdated', init);
  window.addEventListener('storage', init);

  init();
})();
