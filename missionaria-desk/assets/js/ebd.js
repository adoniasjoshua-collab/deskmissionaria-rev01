import { loadJSON, formatDate } from './dataLoader.js';
import { showDrawer } from './drawer.js';

(() => {
  const statusEl = document.querySelector("[data-status]");
  const tbody = document.querySelector("#ebd-table tbody");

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

  const renderRows = (turmas) => {
    if (!tbody) {
      return;
    }
    if (!turmas.length) {
      tbody.innerHTML = "<tr><td colspan=\"6\">Nenhuma turma cadastrada.</td></tr>";
      return;
    }
    tbody.innerHTML = turmas
      .map((turma) => {
        const isHistory = turma._historyIndex !== undefined && turma._historyIndex !== null;
        const histAttr = isHistory ? `data-history-index="${turma._historyIndex}"` : '';
        return `
        <tr ${histAttr}>
          <td>${escapeHtml(turma.classe)}</td>
          <td>${escapeHtml(turma.professor)}</td>
          <td>${escapeHtml(turma.horario)}</td>
          <td>${escapeHtml(turma.alunos)}</td>
          <td>${escapeHtml(turma.sala)}</td>
          <td class="table-actions">
            <button class="open-btn" data-action="view" title="Ver turma" aria-label="Ver turma">Ver</button>
            <button class="delete-btn" data-action="delete" ${isHistory ? `data-history-index="${turma._historyIndex}"` : ''} title="Excluir" aria-label="Excluir">Excluir</button>
            <button class="edit-btn" data-action="edit" ${isHistory ? `data-history-index="${turma._historyIndex}"` : ''} title="Editar" aria-label="Editar">Editar</button>
            <button class="more-btn" data-action="more" title="Mais ações" aria-label="Mais ações">⋯</button>
          </td>
        </tr>
      `;
      })
      .join("");
  }; 

  const init = async () => {
    try {
      const data = await loadJSON(new URL('../data/ebd.json', import.meta.url).href);
      const turmas = data.turmas || [];
      const history = JSON.parse(localStorage.getItem('md_history_ebd') || '[]');
      const forms = await import('./forms.js');
      const visibleStatics = turmas.filter(t => !forms.isStaticHidden('ebd', t));
      const mapped = history.map((h, i) => ({ classe: h.title || h.classe || '—', professor: h.teacher || h.professor || '', horario: h.date || h.horario || '', alunos: h.studentsCount || h.alunos || 0, sala: h.sala || '', _createdAt: h.createdAt, _historyIndex: i }));
      const merged = [...visibleStatics, ...mapped];

      setText('[data-updated]', formatDate(data.updatedAt));
      setText("[data-count=\"turmas\"]", merged.length);
      const totalAlunos = merged.reduce((acc, turma) => acc + Number(turma.alunos || 0), 0);
      setText("[data-count=\"alunos\"]", totalAlunos);

      renderRows(merged);
    } catch (error) {
      if (statusEl) {
        statusEl.textContent = "Nao foi possivel carregar as turmas.";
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
        classe: (cells[0] && cells[0].textContent || '').trim(),
        professor: (cells[1] && cells[1].textContent || '').trim(),
        horario: (cells[2] && cells[2].textContent || '').trim(),
        alunos: (cells[3] && cells[3].textContent || '').trim(),
        sala: (cells[4] && cells[4].textContent || '').trim()
      };
      const histIdxAttr = btn.dataset.historyIndex || tr.dataset.historyIndex;

      if (action === 'delete') {
        if (histIdxAttr !== undefined && histIdxAttr !== '') {
          const arr = JSON.parse(localStorage.getItem('md_history_ebd') || '[]');
          const reverseIdx = arr.length - 1 - Number(histIdxAttr);
          if (confirm('Excluir este registro?')) import('./forms.js').then(m => m.deleteEntryByReverseIndex('ebd', reverseIdx));
        } else {
          if (confirm('Excluir esta turma (será ocultada da lista)?')) {
            import('./forms.js').then(m => m.hideStaticEntry('ebd', { classe: rowData.classe, professor: rowData.professor, horario: rowData.horario, sala: rowData.sala }));
          }
        }
      } else if (action === 'edit') {
        if (histIdxAttr !== undefined && histIdxAttr !== '') {
          const arr = JSON.parse(localStorage.getItem('md_history_ebd') || '[]');
          const reverseIdx = arr.length - 1 - Number(histIdxAttr);
          import('./forms.js').then(m => m.openModalForEdit('ebd', reverseIdx));
        } else {
          import('./forms.js').then(m => {
            m.openModal('ebd');
            setTimeout(() => {
              const title = document.getElementById('title'); if (title) title.value = rowData.classe;
              const date = document.getElementById('date'); if (date) date.value = rowData.horario;
              const teacher = document.getElementById('teacher'); if (teacher) teacher.value = rowData.professor;
              const students = document.getElementById('studentsCount'); if (students) students.value = rowData.alunos;
            }, 40);
          });
        }
      } else if (action === 'view') {
        openDrawerForEbd(rowData, histIdxAttr);
      } else if (action === 'more') {
        alert('Ações adicionais serão implementadas em breve.');
      }
    });
  }

  function openDrawerForEbd(data, histIdx) {
    const isHistory = histIdx !== undefined && histIdx !== '';
    showDrawer({
      title: data.classe || 'EBD',
      rows: [
        { label: 'Professor', value: data.professor },
        { label: 'Horário', value: data.horario },
        { label: 'Alunos', value: data.alunos },
        { label: 'Sala', value: data.sala },
      ],
      onEdit: () => {
        if (isHistory) {
          const arr = JSON.parse(localStorage.getItem('md_history_ebd') || '[]');
          const reverseIdx = arr.length - 1 - Number(histIdx);
          return import('./forms.js').then(m => m.openModalForEdit('ebd', reverseIdx));
        }
        return import('./forms.js').then(m => {
          m.openModal('ebd');
          setTimeout(() => {
            const title = document.getElementById('title'); if (title) title.value = data.classe || '';
            const date = document.getElementById('date'); if (date) date.value = data.horario || '';
            const teacher = document.getElementById('teacher'); if (teacher) teacher.value = data.professor || '';
            const students = document.getElementById('studentsCount'); if (students) students.value = data.alunos || '';
          }, 40);
        });
      }
    });
  }

  init();
})();
