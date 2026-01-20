// forms.js — handles add-entry modal, localStorage history, and updates dashboard

const STORAGE_PREFIX = 'md_history_';
let __formsInitialized = false;
const ROLE_KEY = 'md_role';
const USER_KEY = 'md_user';

function getCurrentRole() {
  return localStorage.getItem(ROLE_KEY) || 'viewer';
}
function getCurrentUser() {
  return localStorage.getItem(USER_KEY) || 'Usuário';
}

function $(sel, root = document) { return root.querySelector(sel); }
function $all(sel, root = document) { return Array.from(root.querySelectorAll(sel)); }

// Accessibility: simple focus trap helpers
const FOCUSABLE_SELECTORS = 'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';
let _activeTrap = null;
let _previousFocused = null;

function trapFocus(container) {
  if (!container) return;
  _previousFocused = document.activeElement;
  _activeTrap = container;
  // ensure container is focusable
  container.setAttribute('tabindex', '-1');
  container.focus();
  function handleKey(e) {
    if (e.key === 'Escape') {
      // try to close modal/drawer if they provide a data-close or close button
      const close = container.querySelector('[data-close], .close-drawer');
      if (close) close.click();
      return;
    }
    if (e.key === 'Tab') {
      const focusables = Array.from(container.querySelectorAll(FOCUSABLE_SELECTORS)).filter(el => el.offsetParent !== null);
      if (!focusables.length) {
        e.preventDefault();
        return;
      }
      const idx = focusables.indexOf(document.activeElement);
      if (e.shiftKey) {
        if (idx === 0) { focusables[focusables.length - 1].focus(); e.preventDefault(); }
      } else {
        if (idx === focusables.length - 1) { focusables[0].focus(); e.preventDefault(); }
      }
    }
  }
  container.__focusHandler = handleKey;
  document.addEventListener('keydown', handleKey);
}

function releaseFocusTrap() {
  if (!_activeTrap) return;
  const handler = _activeTrap.__focusHandler;
  if (handler) document.removeEventListener('keydown', handler);
  try { _activeTrap.removeAttribute('tabindex'); } catch (e) {}
  if (_previousFocused && _previousFocused.focus) _previousFocused.focus();
  _activeTrap = null; _previousFocused = null;
}

function openModal(sectorParam) {
  const modal = $('#modal-add');
  if (sectorParam) {
    const sel = $('#sector');
    if (sel) sel.value = sectorParam;
  }
  modal.setAttribute('aria-hidden', 'false');
  populateFields($('#sector').value);
  // remove any edit state when opening normally
  const form = $('#add-form');
  if (form) {
    delete form.dataset.editIndex;
    const delBtn = form.querySelector('[data-delete]');
    if (delBtn) delBtn.style.display = 'none';
  }
  const title = document.getElementById('modal-add-title'); if (title) title.textContent = 'Adicionar item';

  // accessibility: trap focus inside modal and focus first input
  setTimeout(() => {
    const dialog = modal.querySelector('.modal-dialog') || modal;
    trapFocus(dialog);
    const first = dialog.querySelector(FOCUSABLE_SELECTORS);
    if (first) first.focus();
  }, 30);
}

// Open modal pre-filled for editing an existing history entry (reverseIdx = index in reverse-order list)
function openModalForEdit(sector, reverseIdx) {
  const key = STORAGE_PREFIX + sector;
  const arr = JSON.parse(localStorage.getItem(key) || '[]');
  const idx = arr.length - 1 - reverseIdx; // absolute index
  if (idx < 0 || idx >= arr.length) { showToast('Registro não encontrado para edição.', 'error'); return; }
  const entry = arr[idx];
  // set sector and open
  const sel = $('#sector'); if (sel) sel.value = sector;
  const modal = $('#modal-add');
  modal.setAttribute('aria-hidden', 'false');
  populateFields(sector, entry);
  const form = $('#add-form');
  if (form) {
    form.dataset.editIndex = String(idx);
    const delBtn = form.querySelector('[data-delete]');
    if (delBtn) delBtn.style.display = '';
  }
  const title = document.getElementById('modal-add-title'); if (title) title.textContent = 'Editar item';
}

function closeModal() {
  const modal = $('#modal-add');
  modal.setAttribute('aria-hidden', 'true');
  $('#add-form').reset();
  // clear edit state and hide delete button
  const form = $('#add-form');
  if (form) {
    delete form.dataset.editIndex;
    const delBtn = form.querySelector('[data-delete]');
    if (delBtn) delBtn.style.display = 'none';
  }
  // accessibility: release focus trap
  releaseFocusTrap();
}

function populateFields(sector) {
  const container = $('#fields-container');
  container.innerHTML = '';
  const data = arguments[1] || null;
  if (sector === 'dizimos') {
    container.innerHTML = `
      <label for="mes">Mês</label>
      <input id="mes" name="mes" type="month" required />
      <div class="form-grid">
        <div>
          <label for="amount">Valor (R$)</label>
          <input id="amount" name="amount" type="number" step="0.01" min="0" required />
        </div>
        <div>
          <label for="metodo">Método</label>
          <select id="metodo" name="metodo"><option>Pix</option><option>Dinheiro</option><option>Transferência</option><option>Cartão</option></select>
        </div>
      </div>
      <label for="responsavel">Responsável</label>
      <input id="responsavel" name="responsavel" placeholder="Ex: Tesouraria" />
      <label for="notes">Observações</label>
      <textarea id="notes" name="notes" rows="2" class="full"></textarea>
    `;
    // prefill with provided data (edit / prefill flows)
    if (data) {
      const mes = data.mes || (data.date ? data.date.slice(0,7) : '');
      $('#mes').value = mes || '';
      const amountEl = $('#amount'); if (amountEl) { amountEl.value = data.amount || data.valor || ''; attachCurrencyMask(amountEl); }
      $('#metodo').value = data.metodo || data.method || '';
      $('#responsavel').value = data.responsavel || '';
      $('#notes').value = data.notes || data.notes || '';
    }
  } else if (sector === 'saidas') {
    container.innerHTML = `
      <label for="date">Data</label>
      <input id="date" name="date" type="date" required />
      <label for="categoria">Categoria</label>
      <input id="categoria" name="categoria" placeholder="Ex: Manutencao, Ajuda Social" />
      <label for="descricao">Descricao</label>
      <textarea id="descricao" name="descricao" rows="2" class="full" placeholder="Detalhes da saida"></textarea>
      <label for="valor">Valor (R$)</label>
      <input id="valor" name="valor" type="number" step="0.01" min="0" required />
      <label for="responsavel">Responsavel</label>
      <input id="responsavel" name="responsavel" placeholder="Ex: Tesouraria" />
    `;
    if (data) {
      $('#date').value = data.data || data.date || '';
      $('#categoria').value = data.categoria || data.tipo || '';
      $('#descricao').value = data.descricao || data.notes || '';
      const valEl = $('#valor'); if (valEl) { valEl.value = data.valor || data.amount || ''; attachCurrencyMask(valEl); }
      $('#responsavel').value = data.responsavel || '';
    }

  } else if (sector === 'cultos') {
    container.innerHTML = `
      <label for="title">Título do culto</label>
      <input id="title" name="title" required placeholder="Ex: Culto de Celebração" />
      <div class="form-grid">
        <div>
          <label for="date">Data</label>
          <input id="date" name="date" type="date" required />
        </div>
        <div>
          <label for="time">Horário</label>
          <input id="time" name="time" type="time" />
        </div>
      </div>
      <label for="preacher">Pregador</label>
      <input id="preacher" name="preacher" placeholder="Nome do pregador" />
      <label for="notes">Observações</label>
      <textarea id="notes" name="notes" rows="2" class="full"></textarea>
    `;
    if (data) {
      $('#title').value = data.title || '';
      $('#date').value = data.date || '';
      $('#time').value = data.time || '';
      $('#preacher').value = data.preacher || data.pregador || '';
      $('#notes').value = data.notes || '';
    }
  } else if (sector === 'membros') {
    container.innerHTML = `
      <label for="name">Nome</label>
      <input id="name" name="name" required placeholder="Nome do membro" />
      <div class="form-grid">
        <div>
          <label for="birthdate">Data de nascimento</label>
          <input id="birthdate" name="birthdate" type="date" />
        </div>
        <div>
          <label for="cargo">Cargo</label>
          <input id="cargo" name="cargo" placeholder="Ex: Membro, Diácono, Presbítero" />
        </div>
      </div>
      <div class="form-grid">
        <div>
          <label for="ministerio">Ministério</label>
          <input id="ministerio" name="ministerio" placeholder="Ex: Louvor, Recepção" />
        </div>
        <div>
          <label for="status">Status</label>
          <select id="status" name="status"><option>Ativo</option><option>Afastado</option></select>
        </div>
      </div>
      <label for="batismo">Data de batismo</label>
      <input id="batismo" name="batismo" type="date" />
      <label for="telefone">Telefone</label>
      <input id="telefone" name="telefone" type="tel" placeholder="(xx) xxxxx-xxxx" />
      <label for="notes">Observações</label>
      <textarea id="notes" name="notes" rows="2" class="full"></textarea>
    `;
    if (data) {
      $('#name').value = data.name || '';
      $('#birthdate').value = data.birthdate || data.dataNasc || '';
      $('#cargo').value = data.cargo || '';
      $('#ministerio').value = data.ministerio || '';
      $('#status').value = data.status || '';
      $('#batismo').value = data.batismo || '';
      const tel = $('#telefone'); if (tel) { tel.value = data.telefone || data.contato || ''; attachPhoneMask(tel); }
      $('#notes').value = data.notes || '';
    }
  } else if (sector === 'jovens') {
    container.innerHTML = `
      <label for="name">Nome</label>
      <input id="name" name="name" required placeholder="Nome do jovem" />
      <div class="form-grid">
        <div>
          <label for="idade">Idade</label>
          <input id="idade" name="idade" type="number" min="0" placeholder="Idade" />
        </div>
        <div>
          <label for="status">Status</label>
          <select id="status" name="status"><option>Ativo</option><option>Acompanhamento</option><option>Afastado</option></select>
        </div>
      </div>
      <label for="ministerio">Ministério</label>
      <input id="ministerio" name="ministerio" placeholder="Ex: Louvor, Recepção" />
      <label for="ultimaPresenca">Última presença</label>
      <input id="ultimaPresenca" name="ultimaPresenca" type="date" />
    `;
    if (data) {
      $('#name').value = data.nome || data.name || '';
      $('#idade').value = data.idade || data.age || '';
      $('#status').value = data.status || 'Ativo';
      $('#ministerio').value = data.ministerio || '';
      $('#ultimaPresenca').value = data.ultimaPresenca || data.date || '';
    }
  } else if (sector === 'visitantes') {
    // Use keys that match visitantes.json: nome, data, origem, contato, interesse
    container.innerHTML = `
      <label for="nome">Nome</label>
      <input id="nome" name="nome" required placeholder="Nome do visitante" />
      <div class="form-grid">
        <div>
          <label for="data">Data da primeira visita</label>
          <input id="data" name="data" type="date" required />
        </div>
        <div>
          <label for="contato">Contato (telefone)</label>
          <input id="contato" name="contato" type="tel" inputmode="tel" pattern="\(?\d{2}\)?\s?\d{4,5}-\d{4}" placeholder="(11) 99900-1234" />
        </div>
      </div>
      <div class="form-grid">
        <div>
          <label for="origem">Origem</label>
          <select id="origem" name="origem"><option>Convite</option><option>Redes sociais</option><option>Família</option><option>Outro</option></select>
        </div>
        <div>
          <label for="interesse">Interesse</label>
          <input id="interesse" name="interesse" placeholder="Ex: Conhecer a igreja, EBD, Participar de culto" />
        </div>
      </div>
      <label for="notes">Observações</label>
      <textarea id="notes" name="notes" rows="2" class="full"></textarea>
    `;
    if (data) {
      $('#nome').value = data.nome || data.name || '';
      $('#data').value = data.data || data.date || '';
      $('#contato').value = data.contato || data.telefone || '';
      $('#origem').value = data.origem || '';
      $('#interesse').value = data.interesse || data.interested || '';
      $('#notes').value = data.notes || '';
    }
  } else if (sector === 'ebd') {
    container.innerHTML = `
      <label for="title">Turma / Título</label>
      <input id="title" name="title" required placeholder="Ex: Turma A - EBD" />
      <div class="form-grid">
        <div>
          <label for="date">Data</label>
          <input id="date" name="date" type="date" />
        </div>
        <div>
          <label for="teacher">Professor / Responsável</label>
          <input id="teacher" name="teacher" placeholder="Nome do professor" />
        </div>
      </div>
      <div class="form-grid">
        <div>
          <label for="studentsCount">Quantidade de alunos</label>
          <input id="studentsCount" name="studentsCount" type="number" min="0" />
        </div>
      </div>
      <label for="notes">Observações</label>
      <textarea id="notes" name="notes" rows="2" class="full"></textarea>
    `;
    if (data) {
      $('#title').value = data.title || '';
      $('#date').value = data.date || '';
      $('#teacher').value = data.teacher || '';
      $('#studentsCount').value = data.studentsCount || '';
      $('#notes').value = data.notes || '';
    }
  }
  // render history panel always under the form fields
  renderHistoryPanel(sector);
}

function saveEntry(sector, entry) {
  const key = STORAGE_PREFIX + sector;
  const arr = JSON.parse(localStorage.getItem(key) || '[]');
  // assign stable id and createdAt if missing
  if (!entry.id) entry.id = generateId();
  if (!entry.createdAt) entry.createdAt = new Date().toISOString();
  const actor = getCurrentUser();
  const enriched = { ...entry, _meta: { user: actor, savedAt: new Date().toISOString() } };
  arr.push(enriched);
  localStorage.setItem(key, JSON.stringify(arr));
  // dispatch an event so other modules can update
  window.dispatchEvent(new CustomEvent('md:historyUpdated', { detail: { sector, entry } }));
}

// Helpers for adopting/hiding static entries
function _hiddenKeyForSector(sector) { return STORAGE_PREFIX + 'hidden_' + sector; }
function _makeStaticKey(sector, obj) {
  // Use important identifying fields depending on sector
  let base = '';
  switch (sector) {
    case 'membros': base = `${(obj.nome||obj.name||'').trim()}|${(obj.cargo||'').trim()}|${(obj.ministerio||'').trim()}`; break;
    case 'visitantes': base = `${(obj.nome||obj.name||'').trim()}|${(obj.data||obj.date||'').trim()}|${(obj.contato||obj.telefone||'').trim()}`; break;
    case 'cultos': base = `${(obj.titulo||obj.title||'').trim()}|${(obj.data||obj.date||'').trim()}`; break;
    case 'dizimos': base = `${(obj.mes||obj.date||'').trim()}|${(obj.valor||obj.amount||'').toString()}|${(obj.responsavel||'').trim()}`; break;
    case 'ebd': base = `${(obj.classe||obj.title||'').trim()}|${(obj.professor||obj.teacher||'').trim()}`; break;
    default: base = JSON.stringify(obj); break;
  }
  try { return btoa(unescape(encodeURIComponent(base))).slice(0,32); } catch (e) { return base.slice(0,64); }
}

function isStaticHidden(sector, obj) {
  try {
    const key = _hiddenKeyForSector(sector);
    const arr = JSON.parse(localStorage.getItem(key) || '[]');
    const h = _makeStaticKey(sector, obj);
    return arr.indexOf(h) !== -1;
  } catch (e) { return false; }
}

function hideStaticEntry(sector, obj) {
  const key = _hiddenKeyForSector(sector);
  const arr = JSON.parse(localStorage.getItem(key) || '[]');
  const h = _makeStaticKey(sector, obj);
  if (arr.indexOf(h) === -1) {
    arr.push(h);
    localStorage.setItem(key, JSON.stringify(arr));
    window.dispatchEvent(new CustomEvent('md:historyUpdated', { detail: { sector } }));
  }
}

const _pendingAdoptions = {};

function adoptStaticEntry(sector, obj, hideAfter = true) {
  // Normalize and save into history
  const normalized = normalizeEntryForSector(sector, obj);
  saveEntry(sector, normalized);
  if (hideAfter) hideStaticEntry(sector, obj);

  // register pending adoption so it can be undone within a timeout
  const key = STORAGE_PREFIX + sector;
  const arr = JSON.parse(localStorage.getItem(key) || '[]');
  const saved = arr[arr.length - 1];
  _pendingAdoptions[sector] = _pendingAdoptions[sector] || [];
  const timer = setTimeout(() => {
    _pendingAdoptions[sector] = _pendingAdoptions[sector].filter(p => p.timer !== timer);
  }, 6000);
  _pendingAdoptions[sector].push({ item: saved, timer, hiddenKey: hideAfter ? _makeStaticKey(sector, obj) : null, hideAfter });

  window.dispatchEvent(new CustomEvent('md:historyUpdated', { detail: { sector, entry: saved } }));
  renderHistoryPanel(sector);

  showToast('Registro adotado no histórico.', 'success', 6000, 'Desfazer', () => {
    // undo adoption: remove saved entry by id
    const current = JSON.parse(localStorage.getItem(key) || '[]');
    const idx = current.findIndex(it => it.id === saved.id);
    if (idx !== -1) {
      current.splice(idx, 1);
      localStorage.setItem(key, JSON.stringify(current));
      window.dispatchEvent(new CustomEvent('md:historyUpdated', { detail: { sector } }));
      renderHistoryPanel(sector);

      // unhide static if we hid it
      if (hideAfter && saved) {
        const hk = _makeStaticKey(sector, obj);
        const hkey = _hiddenKeyForSector(sector);
        const harr = JSON.parse(localStorage.getItem(hkey) || '[]');
        const p = harr.indexOf(hk);
        if (p !== -1) { harr.splice(p, 1); localStorage.setItem(hkey, JSON.stringify(harr)); }
      }

      showToast('Adoção desfeita.', 'success');
    } else {
      showToast('Não foi possível desfazer a adoção.', 'error');
    }

    // clear pending entry
    _pendingAdoptions[sector] = (_pendingAdoptions[sector] || []).filter(p => p.timer !== timer);
    clearTimeout(timer);
  });
}


function loadEntries(sector) {
  const key = STORAGE_PREFIX + sector;
  return JSON.parse(localStorage.getItem(key) || '[]');
}

function renderDizimos() {
  const list = document.querySelector('[data-dizimos-list]');
  if (!list) return;
  const arr = loadEntries('dizimos');
  // Clear and render the last 5 (newest first)
  list.innerHTML = '';
  const recent = arr.slice(-5).reverse();
  if (!recent.length) { list.innerHTML = '<li>Nenhum registro</li>'; return; }
  recent.forEach(d => {
    const li = document.createElement('li');
    const month = d.mes || (d.date ? d.date.slice(0,7) : '');
    const amount = formatCurrencyLocal(d.amount || d.valor || 0);
    const method = d.metodo || d.method || d.notes || '';
    const resp = d.responsavel ? ' — ' + d.responsavel : '';
    // compute reverse index so actions work with the history functions
    const idxAbs = arr.indexOf(d);
    const reverseIdx = idxAbs === -1 ? '' : String(arr.length - 1 - idxAbs);
    li.innerHTML = `
      <span class="item-label">${month} — ${amount} — ${method}${resp}</span>
      <span class="item-actions" style="float:right">
        <button class="btn-link" data-action="view" data-history-index="${reverseIdx}" aria-label="Ver">Ver</button>
        <button class="btn-link" data-action="edit" data-history-index="${reverseIdx}" aria-label="Editar">Editar</button>
        <button class="btn-link" data-action="delete" data-history-index="${reverseIdx}" aria-label="Excluir">Excluir</button>
      </span>
    `;
    list.appendChild(li);
  });

  // Attach a single delegated click handler (avoids duplicate handlers on re-render)
  if (!list.dataset.hasListener) {
    list.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const histIdx = btn.dataset.historyIndex;
      if (action === 'delete') {
        if (histIdx !== undefined && histIdx !== '' && confirm('Excluir este registro?')) {
          deleteEntryByReverseIndex('dizimos', Number(histIdx));
        }
      } else if (action === 'edit') {
        if (histIdx !== undefined && histIdx !== '') {
          openModalForEdit('dizimos', Number(histIdx));
        }
      } else if (action === 'view') {
        const arrNow = loadEntries('dizimos');
        const idx = (arrNow.length - 1 - Number(histIdx));
        const entry = (arrNow[idx] || null);
        if (entry) openModalPrefill('dizimos', entry);
      }
    });
    list.dataset.hasListener = '1';
  }
}

function renderCultos() {
  const list = document.querySelector('[data-cultos-list]');
  if (!list) return;
  const cultos = loadEntries('cultos');
  list.innerHTML = '';
  cultos.slice(-5).reverse().forEach(c => {
    const li = document.createElement('li');
    li.textContent = `${formatDateLocal(c.date || c.createdAt)} — ${c.title || 'Culto'}${c.preacher ? ' — ' + c.preacher : ''}`;
    list.appendChild(li);
  });
}

// Helpers for display
function formatDateLocal(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch (e) { return iso; }
}

function timeAgo(iso) {
  if (!iso) return '';
  const sec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (sec < 60) return 'agora';
  const min = Math.floor(sec / 60);
  if (min < 60) return `há ${min} min`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `há ${hrs} h`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `há ${days} dias`;
  const months = Math.floor(days / 30);
  if (months < 12) return `há ${months} meses`;
  const years = Math.floor(months / 12);
  return `há ${years} anos`;
}

function generateId() {
  // simple short id
  return 'id_' + Math.random().toString(36).slice(2, 9);
}

function formatPhoneDigits(v) {
  const d = String(v || '').replace(/\D/g,'');
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 7) return `(${d.slice(0,2)}) ${d.slice(2)}`;
  return `(${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7,11)}`;
}

function attachPhoneMask(input) {
  if (!input) return;
  input.addEventListener('input', () => {
    const pos = input.selectionStart;
    const before = input.value;
    input.value = formatPhoneDigits(input.value);
    // attempt to keep cursor near end
    if (pos && input.value.length > before.length) input.selectionStart = input.selectionEnd = input.value.length;
  });
}

function attachCurrencyMask(input) {
  if (!input) return;
  input.addEventListener('input', () => {
    // allow numbers and separators only
    input.value = input.value.replace(/[^\d,\.]/g, '');
  });
  input.addEventListener('blur', () => {
    const n = Number((input.value || '').replace(/[^\d\.]/g,'')) || 0;
    input.value = n ? n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '';
  });
}

function formatCurrencyLocal(v) {
  const n = Number(v || 0);
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function getEntrySummary(sector, e) {
  if (!e) return '';
  switch (sector) {
    case 'dizimos': return `${e.mes || e.title || 'Dízimo'} — ${formatCurrencyLocal(e.amount || e.valor)}`;
    case 'cultos': return `${e.title || 'Culto'}${e.preacher ? ' — ' + e.preacher : ''}`;
    case 'membros': return `${e.name || 'Membro'} — ${e.cargo || ''}`;
    case 'visitantes': return `${e.nome || e.name || 'Visitante'}${e.interesse ? ' — ' + e.interesse : (e.contato ? ' — ' + e.contato : '')}`;
    case 'ebd': return `${e.title || 'EBD'}${e.teacher ? ' — ' + e.teacher : ''}`;
    case 'saidas': return `${e.categoria || 'Saída'} — ${formatCurrencyLocal(e.valor || e.amount)}`;
    default: return e.title || e.name || 'Registro';
  }
}

function normalizeEntryForSector(sector, obj) {
  const copy = Object.assign({}, obj);
  if (sector === 'dizimos') {
    copy.amount = Number(copy.amount || 0);
    // support both 'mes' (YYYY-MM) and 'date' fields; ensure mes exists
    if (!copy.mes && copy.date) {
      try {
        copy.mes = (new Date(copy.date)).toISOString().slice(0,7);
      } catch (e) { /* ignore */ }
    }
    // also set valor for compatibility with static dizimos.json
    copy.valor = copy.amount;
  }
  if (sector === 'ebd') {
    copy.studentsCount = copy.studentsCount ? Number(copy.studentsCount) : 0;
  }
  if (sector === 'jovens') {
    if (copy.name && !copy.nome) copy.nome = copy.name;
    if (copy.age && !copy.idade) copy.idade = Number(copy.age);
    if (copy.ultimaPresenca && copy.ultimaPresenca instanceof Date) {
      copy.ultimaPresenca = copy.ultimaPresenca.toISOString().slice(0, 10);
    }
  }
  if (sector === 'visitantes') {
    if (copy.name && !copy.nome) copy.nome = copy.name;
    if (copy.date && !copy.data) copy.data = copy.date;
    if (copy.telefone && !copy.contato) copy.contato = copy.telefone;
    if (copy.interested && !copy.interesse) copy.interesse = copy.interested;
  }
  if (sector === 'saidas') {
    if (copy.valor === undefined && copy.amount !== undefined) copy.valor = copy.amount;
    copy.valor = Number(copy.valor || 0);
    if (copy.date && !copy.data) copy.data = copy.date;
  }
  return copy;
}

function startEditEntry(sector, reverseIdx) {
  const key = STORAGE_PREFIX + sector;
  const arr = JSON.parse(localStorage.getItem(key) || '[]');
  const idx = arr.length - 1 - reverseIdx;
  if (idx < 0 || idx >= arr.length) return showToast('Registro não encontrado para edição.', 'error');
  const entry = arr[idx];
  // find DOM item
  const panel = document.querySelector('.history-panel');
  if (!panel) return;
  const items = panel.querySelectorAll('.history-item');
  let itemEl = null;
  items.forEach(it => { if (it.dataset.ridx == reverseIdx) itemEl = it; });
  if (!itemEl) return;
  // build editor
  itemEl.classList.add('editing');
  itemEl.innerHTML = buildEditorHTML(sector, entry) + `<div class="edit-actions"><button class="save-btn">Salvar</button> <button class="cancel-btn">Cancelar</button></div>`;
  // wire events
  const saveBtn = itemEl.querySelector('.save-btn');
  const cancelBtn = itemEl.querySelector('.cancel-btn');
  saveBtn.addEventListener('click', () => {
    const form = itemEl.querySelector('form');
    const data = new FormData(form);
    const obj = {};
    for (const [k, v] of data.entries()) obj[k] = v;
    const normalized = normalizeEntryForSector(sector, obj);
    updateEntryByIndex(sector, idx, normalized);
  });
  cancelBtn.addEventListener('click', () => renderHistoryPanel(sector));
}

function buildEditorHTML(sector, entry) {
  // returns HTML string for small editor form depending on sector
  const e = entry || {};
  if (sector === 'visitantes') {
    return `
      <form class="history-edit-form">
        <div><label>Nome <input name="nome" value="${escapeHtml(e.nome||e.name||'')}"></label></div>
        <div class="form-grid"><div><label>Data <input type="date" name="data" value="${escapeHtml(e.data||e.date||'')}"></label></div><div><label>Contato <input name="contato" value="${escapeHtml(e.contato||e.telefone||'')}"></label></div></div>
        <div class="form-grid"><div><label>Origem <input name="origem" value="${escapeHtml(e.origem||'')}"></label></div><div><label>Interesse <input name="interesse" value="${escapeHtml(e.interesse||'')}"></label></div></div>
        <div class="meta-small">${formatDateLocal(e.createdAt||e.date||e.data||'')}</div>
      </form>
    `;
  }
  if (sector === 'dizimos') {
    return `
      <form class="history-edit-form">
        <div><label>Mês <input type="month" name="mes" value="${escapeHtml(e.mes|| (e.date ? e.date.slice(0,7) : ''))}"></label></div>
        <div class="form-grid"><div><label>Valor <input type="number" step="0.01" name="amount" value="${escapeHtml(e.amount||e.valor||'')}"></label></div><div><label>Método <input name="metodo" value="${escapeHtml(e.metodo||'')}"></label></div></div>
        <div><label>Responsável <input name="responsavel" value="${escapeHtml(e.responsavel||'')}"></label></div>
        <div class="meta-small">${formatDateLocal(e.createdAt||e.date||e.mes||'')}</div>
      </form>
    `;
  }
  if (sector === 'saidas') {
    return `
      <form class="history-edit-form">
        <div><label>Data <input type="date" name="data" value="${escapeHtml(e.data||e.date||'')}"></label></div>
        <div><label>Categoria <input name="categoria" value="${escapeHtml(e.categoria||'')}"></label></div>
        <div><label>Descrição <input name="descricao" value="${escapeHtml(e.descricao||e.notes||'')}"></label></div>
        <div><label>Valor <input type="number" step="0.01" name="valor" value="${escapeHtml(e.valor||e.amount||'')}"></label></div>
        <div><label>Responsável <input name="responsavel" value="${escapeHtml(e.responsavel||'')}"></label></div>
        <div class="meta-small">${formatDateLocal(e.createdAt||e.data||'')}</div>
      </form>
    `;
  }
  if (sector === 'membros') {
    return `
      <form class="history-edit-form">
        <div><label>Nome <input name="name" value="${escapeHtml(e.name||'')}"></label></div>
        <div class="form-grid"><div><label>Cargo <input name="cargo" value="${escapeHtml(e.cargo||'')}"></label></div><div><label>Status <input name="status" value="${escapeHtml(e.status||'')}"></label></div></div>
        <div class="meta-small">${formatDateLocal(e.createdAt||'')}</div>
      </form>
    `;
  }
  // default small editor
  return `
    <form class="history-edit-form">
      <div><label>Título <input name="title" value="${escapeHtml(e.title||e.name||'')}"></label></div>
      <div><label>Data <input type="date" name="date" value="${escapeHtml(e.date||'')}"></label></div>
      <div class="meta-small">${formatDateLocal(e.createdAt||e.date||'')}</div>
    </form>
  `;
}

function updateEntryByIndex(sector, idx, newEntry) {
  const key = STORAGE_PREFIX + sector;
  const arr = JSON.parse(localStorage.getItem(key) || '[]');
  if (idx < 0 || idx >= arr.length) return showToast('Registro não encontrado.', 'error');
  arr[idx] = Object.assign({}, arr[idx], newEntry);
  localStorage.setItem(key, JSON.stringify(arr));
  window.dispatchEvent(new CustomEvent('md:historyUpdated', { detail: { sector } }));
  showToast('Registro atualizado.', 'success');
  // re-render panel
  renderHistoryPanel(sector);
}

function deleteCurrentEdit() {
  const form = $('#add-form');
  if (!form || !form.dataset.editIndex) return showToast('Nenhuma edição ativa para excluir.', 'error');
  const idx = Number(form.dataset.editIndex);
  if (!Number.isFinite(idx)) return showToast('Índice inválido.', 'error');
  const sector = $('#sector').value;
  if (!confirm('Excluir este registro permanentemente?')) return;
  const key = STORAGE_PREFIX + sector;
  const arr = JSON.parse(localStorage.getItem(key) || '[]');
  if (idx < 0 || idx >= arr.length) return showToast('Registro não encontrado.', 'error');
  const removed = arr.splice(idx, 1)[0];
  localStorage.setItem(key, JSON.stringify(arr));
  // stash for undo
  _pendingDeletes[sector] = _pendingDeletes[sector] || [];
  const timer = setTimeout(() => { _pendingDeletes[sector] = _pendingDeletes[sector].filter(p => p.timer !== timer); }, 6000);
  _pendingDeletes[sector].push({ item: removed, index: idx, timer });

  window.dispatchEvent(new CustomEvent('md:historyUpdated', { detail: { sector } }));
  showToast('Registro excluído.', 'success', 6000, 'Desfazer', () => {
    const pend = _pendingDeletes[sector].pop();
    if (pend) {
      const arr2 = JSON.parse(localStorage.getItem(key) || '[]');
      arr2.splice(pend.index, 0, pend.item);
      localStorage.setItem(key, JSON.stringify(arr2));
      window.dispatchEvent(new CustomEvent('md:historyUpdated', { detail: { sector } }));
      showToast('Exclusão desfeita.', 'success');
      clearTimeout(pend.timer);
    }
  });
  closeModal();
}

function escapeHtml(s) {
  if (!s) return '';
  return String(s).replace(/[&<>"']/g, function (c) { return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; });
}

/* Toast helper (creates container dynamically) */
function ensureToastContainer() {
  let c = document.querySelector('.toast-container');
  if (!c) {
    c = document.createElement('div');
    c.className = 'toast-container';
    // Accessibility: announce to screen readers
    c.setAttribute('role', 'status');
    c.setAttribute('aria-live', 'polite');
    c.setAttribute('aria-atomic', 'true');
    document.body.appendChild(c);
  }
  return c;
}

function showToast(message, type = 'info', timeout = 3500, actionLabel = null, actionCallback = null) {
  const c = ensureToastContainer();
  const t = document.createElement('div');
  t.className = `toast toast--${type}`;
  const txt = document.createElement('div'); txt.className = 'toast-text'; txt.textContent = message;
  t.appendChild(txt);
  if (actionLabel && actionCallback && typeof actionCallback === 'function') {
    const btn = document.createElement('button');
    btn.className = 'toast-action';
    btn.textContent = actionLabel;
    // Accessibility
    btn.setAttribute('aria-label', actionLabel);
    btn.addEventListener('click', () => {
      actionCallback();
      // remove toast immediately after action
      t.remove();
    });
    // allow dismissing the toast with Esc key for quick keyboard users
    t.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') t.remove(); });
    t.appendChild(btn);
  }
  c.appendChild(t);
  setTimeout(() => {
    t.style.opacity = '0';
    setTimeout(() => t.remove(), 300);
  }, timeout);
}

/* --- History management UI inside modal --- */
function renderHistoryPanel(sector) {
  const container = $('#fields-container');
  if (!container) return;
  const existing = container.querySelector('.history-panel');
  if (existing) existing.remove();

  const panel = document.createElement('div');
  panel.className = 'history-panel';
  panel.innerHTML = `
    <h4>Histórico — ${sector} <span class="history-badge">${loadEntries(sector).length}</span></h4>
    <div class="history-controls"><input class="history-search" placeholder="Pesquisar..." aria-label="Pesquisar no histórico" /> <button class="history-filter" data-filter="30">Últimos 30 dias</button></div>
    <div class="history-list" data-history-list></div>
    <div class="history-actions">
      <button class="history-export" data-export>Exportar</button>
      <button class="history-clear" data-clear>Limpar histórico</button>
    </div>
  `;
  container.appendChild(panel);

  const listEl = panel.querySelector('[data-history-list]');
  const entries = loadEntries(sector) || [];

  // filter helpers
  const searchInput = panel.querySelector('.history-search');
  const filterBtn = panel.querySelector('.history-filter');
  let filterDays = null; // null or number
  function doRender() {
    const term = (searchInput && searchInput.value || '').trim().toLowerCase();
    let items = entries.slice().reverse();
    if (term) {
      items = items.filter(it => JSON.stringify(it).toLowerCase().indexOf(term) !== -1);
    }
    if (filterDays) {
      const cutoff = Date.now() - (filterDays * 24 * 60 * 60 * 1000);
      items = items.filter(it => (new Date(it.createdAt || it.date || it.data || 0)).getTime() >= cutoff);
    }

    if (!items.length) {
      listEl.innerHTML = '<div class="history-item">Nenhum registro encontrado.</div>';
      return;
    }
    listEl.innerHTML = '';
    items.forEach((e, idx) => {
      const item = document.createElement('div');
      item.className = 'history-item';
      item.dataset.ridx = idx;
      const left = document.createElement('div');
      const summary = getEntrySummary(sector, e);
      const created = e.createdAt || e.date || e.data || '';
      const pretty = formatDateLocal(created);
      const rel = pretty ? ` — ${timeAgo(created)}` : '';
      let metaText = '';
      if (sector === 'dizimos') {
        metaText = `${e.metodo || ''}${e.responsavel ? ' — ' + e.responsavel : ''}`;
      } else {
        metaText = pretty + rel;
      }
      left.innerHTML = `<div><strong>${summary}</strong></div><div class="meta">${metaText}</div>`;
      const right = document.createElement('div');
      const useBtn = document.createElement('button');
      useBtn.className = 'use-btn';
      useBtn.textContent = 'Usar';
      useBtn.title = 'Usar como modelo';
      useBtn.addEventListener('click', () => openModalPrefill(sector, e));
      const edit = document.createElement('button');
      edit.className = 'edit-btn';
      edit.textContent = 'Editar';
      edit.addEventListener('click', () => startEditEntry(sector, idx));
      const openBtn = document.createElement('button');
      openBtn.className = 'open-btn';
      openBtn.textContent = 'Abrir';
      openBtn.addEventListener('click', () => openModalForEdit(sector, idx));
      const del = document.createElement('button');
      del.className = 'delete-btn';
      del.textContent = 'Excluir';
      del.addEventListener('click', () => {
        if (confirm('Excluir este registro?')) {
          deleteEntryByReverseIndex(sector, idx);
        }
      });
      right.appendChild(useBtn);
      right.appendChild(openBtn);
      right.appendChild(edit);
      right.appendChild(del);
      item.appendChild(left);
      item.appendChild(right);
      listEl.appendChild(item);
    });
  }
  // attach controls
  if (searchInput) searchInput.addEventListener('input', () => doRender());
  if (filterBtn) filterBtn.addEventListener('click', (ev) => { filterDays = filterDays ? null : Number(ev.target.dataset.filter); doRender(); });
  // initial render
  doRender();

  panel.querySelector('[data-clear]').addEventListener('click', () => {
    if (!entries.length) { showToast('Nenhum registro para limpar.', 'info'); return; }
    if (confirm('Limpar todo o histórico para ' + sector + '?')) {
      localStorage.removeItem(STORAGE_PREFIX + sector);
      window.dispatchEvent(new CustomEvent('md:historyUpdated', { detail: { sector } }));
      renderHistoryPanel(sector);
      showToast('Histórico limpo.', 'success');
    }
  });

  panel.querySelector('[data-export]').addEventListener('click', () => {
    // JSON
    const payload = JSON.stringify(entries, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sector}-history.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    // CSV
    if (entries.length) {
      const keys = Object.keys(entries[0]);
      const rows = entries.map(it => keys.map(k => { const v = it[k] === undefined || it[k] === null ? '' : String(it[k]); return `"${String(v).replace(/"/g,'""')}"`; }).join(','));
      const csv = [keys.join(','), ...rows].join('\n');
      const blob2 = new Blob([csv], { type: 'text/csv' });
      const url2 = URL.createObjectURL(blob2);
      const b = document.createElement('a'); b.href = url2; b.download = `${sector}-history.csv`; document.body.appendChild(b); b.click(); b.remove(); URL.revokeObjectURL(url2);
    }
    showToast('Exportação gerada (JSON + CSV).', 'success');
  });
}

const _pendingDeletes = {};

function deleteEntryByReverseIndex(sector, reverseIdx) {
  const key = STORAGE_PREFIX + sector;
  const arr = JSON.parse(localStorage.getItem(key) || '[]');
  const idx = arr.length - 1 - reverseIdx;
  if (idx >= 0 && idx < arr.length) {
    const removed = arr.splice(idx, 1)[0];
    localStorage.setItem(key, JSON.stringify(arr));
    // store pending delete for possible undo
    _pendingDeletes[sector] = _pendingDeletes[sector] || [];
    const timer = setTimeout(() => {
      // finalize delete after timeout
      _pendingDeletes[sector] = _pendingDeletes[sector].filter(p => p.timer !== timer);
    }, 6000);
    _pendingDeletes[sector].push({ item: removed, index: idx, timer });

    window.dispatchEvent(new CustomEvent('md:historyUpdated', { detail: { sector } }));
    renderHistoryPanel(sector);
    showToast('Registro excluído.', 'success', 6000, 'Desfazer', () => {
      // restore
      const pend = _pendingDeletes[sector].pop();
      if (pend) {
        const arr2 = JSON.parse(localStorage.getItem(key) || '[]');
        arr2.splice(pend.index, 0, pend.item);
        localStorage.setItem(key, JSON.stringify(arr2));
        window.dispatchEvent(new CustomEvent('md:historyUpdated', { detail: { sector } }));
        renderHistoryPanel(sector);
        showToast('Exclusão desfeita.', 'success');
        clearTimeout(pend.timer);
      }
    });
  } else {
    showToast('Não foi possível excluir o registro.', 'error');
  }
}

function recalcCounts() {
  // update members, visitors, other summary counts
  const membros = JSON.parse(localStorage.getItem(STORAGE_PREFIX + 'membros') || '[]');
  const visitantes = JSON.parse(localStorage.getItem(STORAGE_PREFIX + 'visitantes') || '[]');
  // Update DOM counters if present
  const elMembros = document.getElementById('membrosAtivos');
  if (elMembros) {
    const ativos = membros.filter(m => (m.status||'').toLowerCase() === 'ativo').length;
    if (ativos) elMembros.textContent = ativos;
  }
  const elVisitantes = document.getElementById('visitantes30');
  if (elVisitantes) {
    elVisitantes.textContent = visitantes.length || '--';
  }
}

function handleFormSubmit(e) {
  e.preventDefault();
  const form = e.target;
  // HTML5 validation
  if (!form.checkValidity()) {
    form.reportValidity();
    showToast('Preencha os campos obrigatórios.', 'error');
    return;
  }
  const sector = $('#sector').value;
  const data = new FormData(form);
  const obj = { createdAt: new Date().toISOString() };
  for (const [k, v] of data.entries()) { obj[k] = v; }
  // Cast types and normalize values depending on sector
  if (sector === 'dizimos') {
    obj.amount = Number(obj.amount || 0);
  }
  if (sector === 'ebd') {
    obj.studentsCount = obj.studentsCount ? Number(obj.studentsCount) : 0;
  }
  if (sector === 'membros') {
    // no-op; ensure dates are kept as ISO when provided
    // birthdate and batismo are dates already from input value (YYYY-MM-DD)
  }
  if (sector === 'visitantes') {
    // normalize keys for compatibility with visitantes.json
    if (obj.name && !obj.nome) obj.nome = obj.name;
    if (obj.date && !obj.data) obj.data = obj.date;
    if (obj.telefone && !obj.contato) obj.contato = obj.telefone;
    // prefer 'interesse' key
    if (obj.interested && !obj.interesse) obj.interesse = obj.interested;
  }
  // Normalize before saving so history consumers (dashboard/dizimos.js) read consistent keys
  const normalized = normalizeEntryForSector(sector, obj);
  try {
    const form = $('#add-form');
    if (form && form.dataset.editIndex) {
      // editing existing entry
      const idx = Number(form.dataset.editIndex);
      updateEntryByIndex(sector, idx, normalized);
    } else {
      saveEntry(sector, normalized);
    }
    // update UI after save/update
    if (sector === 'dizimos') renderDizimos();
    if (sector === 'cultos') renderCultos();
    recalcCounts();
    renderHistoryPanel(sector);
    const formEl = $('#add-form');
    if (formEl && formEl.dataset.editIndex) {
      // already showed 'Registro atualizado.' inside updateEntryByIndex
      closeModal();
    } else {
      showToast('Registro salvo com sucesso.', 'success');
      closeModal();
    }
  } catch (err) {
    console.error(err);
    showToast('Erro ao salvar registro.', 'error');
  }
}

function initModal() {
  if (__formsInitialized) return;
  __formsInitialized = true;

  const modal = document.getElementById('modal-add');
  if (modal && modal.parentNode !== document.body) {
    document.body.appendChild(modal);
  }
  if (!modal) return;

  const fab = document.getElementById('fab-add');
  if (fab) {
    fab.addEventListener('click', () => {
      const sector = fab.dataset.sector;
      openModal(sector);
    });
  }

  $all('[data-close]').forEach(btn => btn.addEventListener('click', closeModal));
  const addForm = $('#add-form');
  const delBtn = addForm ? addForm.querySelector('[data-delete]') : null;
  if (delBtn) delBtn.addEventListener('click', deleteCurrentEdit);
  const sectorSelect = $('#sector');
  if (sectorSelect) {
    sectorSelect.addEventListener('change', (e) => populateFields(e.target.value));
  }
  if (addForm) {
    addForm.addEventListener('submit', handleFormSubmit);
  }
  // render existing history into dashboard
  renderDizimos();
  renderCultos();
  recalcCounts();
  // re-render modal history panel when history updates
  window.addEventListener('md:historyUpdated', (e) => {
    const sectorEl = $('#sector');
    const s = sectorEl && sectorEl.value;
    if (s) renderHistoryPanel(s);
    // also update dashboard lists
    renderDizimos(); renderCultos(); recalcCounts();
  });

  // quick diagnostics to detect missing stylesheets or dashboard CSS not applied
  function runDiagnostics() {
    const expected = ['igreja.css', 'main.css', 'dashboard.css'];
    const links = Array.from(document.querySelectorAll('link[rel="stylesheet"]'));
    const hrefs = links.map(l => l.href || '');
    const missing = expected.filter(name => !hrefs.some(h => h.includes(name)));
    if (missing.length) {
      showToast('Atenção: arquivos de estilo faltando: ' + missing.join(', '), 'error', 8000);
      console.warn('Diagnóstico CSS: faltando', missing);
      return;
    }

    // attempt to fetch the dashboard.css to detect 404 or network/blocking
    const dashboardLink = links.find(l => (l.href || '').includes('dashboard.css'));
    if (!dashboardLink) {
      showToast('Atenção: `dashboard.css` não encontrado nas tags <link>.', 'error', 7000);
      console.warn('Diagnóstico CSS: link tag não encontrada');
      return;
    }

    fetch(dashboardLink.href, { method: 'GET', cache: 'no-store' }).then(res => {
      if (!res.ok) {
        showToast('Atenção: `dashboard.css` retornou status ' + res.status, 'error', 8000);
        console.warn('Diagnóstico CSS: dashboard.css fetch status', res.status, res.statusText);
        return;
      }

      // check whether the stylesheet is present in document.styleSheets and contains expected rules
      const sheets = Array.from(document.styleSheets || []);
      const ds = sheets.find(s => s.href && s.href.indexOf('dashboard.css') !== -1);
      if (!ds) {
        showToast('Atenção: `dashboard.css` carregado, mas não acessível via document.styleSheets (pode ser bloqueado).', 'error', 9000);
        console.warn('Diagnóstico CSS: stylesheet presente in DOM but not in document.styleSheets', hrefs, sheets.map(s => s.href));
        return;
      }

      // look for some important selectors to verify parsing
      let hasModalRule = false;
      let hasBrandRule = false;
      try {
        for (const r of ds.cssRules || []) {
          const sel = r.selectorText || '';
          if (sel.indexOf('.modal') !== -1) hasModalRule = true;
          if (sel.indexOf('.brand-mark') !== -1) hasBrandRule = true;
          if (hasModalRule && hasBrandRule) break;
        }
      } catch (err) {
        // accessing cssRules can throw if stylesheet is cross-origin or blocked
        showToast('Atenção: não foi possível inspecionar `dashboard.css` (restrição de acesso). Veja o console.', 'error', 9000);
        console.warn('Diagnóstico CSS: erro ao ler cssRules:', err);
        return;
      }

      if (!hasModalRule || !hasBrandRule) {
        showToast('Atenção: `dashboard.css` parece carregar, mas regras esperadas estão ausentes. Aplicando estilos de fallback.', 'error', 9000);
        console.warn('Diagnóstico CSS: regras ausentes (modal:', hasModalRule, ', brand-mark:', hasBrandRule, ')', ds.href, ds.cssRules && ds.cssRules.length);
        injectFallbackStyles();
        return;
      }

      // finally check computed styles to ensure they are applied
      const bm = document.querySelector('.brand-mark');
      if (bm) {
        const bg = getComputedStyle(bm).backgroundImage || '';
        if (!bg || bg === 'none' || bg.indexOf('gradient') === -1) {
          showToast('Atenção: `dashboard.css` carregado, mas algumas regras (cor/gradiente) não estão sendo aplicadas. Aplicando estilos de fallback.', 'error', 7000);
          console.warn('Diagnóstico CSS: dashboard.css pode não estar aplicado (backgroundImage:', bg, ')');
          injectFallbackStyles();
        }
      }

      const modalEl = document.querySelector('.modal');
      if (modalEl) {
        const disp = getComputedStyle(modalEl).display;
        if (disp !== 'none') {
          showToast('Atenção: elemento `.modal` está visível (display: ' + disp + ').', 'error', 9000);
          console.warn('Diagnóstico CSS: .modal computed display', disp, modalEl);
        }
        const md = document.querySelector('.modal-dialog');
        if (md) {
          const mdStyles = getComputedStyle(md);
          const mdWidth = parseInt(mdStyles.width, 10) || 0;
          if (mdWidth > (window.innerWidth - 40)) {
            showToast('Atenção: `.modal-dialog` largura maior que o esperado; pode haver regras conflitantes.', 'error', 8000);
            console.warn('Diagnóstico CSS: modal-dialog computed width', mdStyles.width, md);
          }
        }
      }
    }).catch(err => {
      showToast('Atenção: erro ao carregar `dashboard.css`. Aplicando estilos de fallback locais.', 'error', 9000);
      console.error('Diagnóstico CSS: fetch error', err);
      injectFallbackStyles();
    });
  }

  // Inject a compact fallback stylesheet when the main styles are missing/unavailable
  function injectFallbackStyles() {
    if (document.getElementById('md-fallback-styles')) return; // already injected
    const css = `
      /* Fallback styles applied when dashboard.css is missing or not parsed */
      .modal { position: fixed !important; inset: 0 !important; z-index: 9999 !important; }
      .modal[aria-hidden="true"] { display: none !important; }
      .modal[aria-hidden="false"] { display: flex !important; align-items: center !important; justify-content: center !important; }
      .modal-backdrop { position: absolute; inset: 0; background: rgba(0,0,0,0.35); }
      .modal-dialog { position: relative; width: 520px; max-width: calc(100% - 48px); background: #fff; border-radius: 8px; box-shadow: 0 12px 30px rgba(0,0,0,0.12); padding: 18px; }
      .modal-header { display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; }
      .modal-form label{ display:block; margin-top:8px; font-weight:600; color:#374151; font-size:0.95rem; }
      .modal-form input, .modal-form select, .modal-form textarea{ width:100%; padding:8px 10px; margin-top:6px; border:1px solid #e6e9ef; border-radius:6px; background: #fff; color:#111827; box-sizing:border-box; font-size:0.95rem; }
      .modal-form .form-grid{ display:grid; grid-template-columns: 1fr 1fr; gap:12px; }
      .modal-form .form-grid .full{ grid-column: 1 / -1; }
      .form-row{ display:flex; gap:12px; justify-content:flex-end; margin-top:16px; }
      .history-panel{ margin-top:12px; border-top:1px solid #f2f4f7; padding-top:12px; }
      .history-item{ display:flex; justify-content:space-between; align-items:center; padding:6px 0; border-bottom:1px dashed #eef2f6; }
      .history-item .meta{ color:#6b7280; font-size:0.85rem; }
      .delete-btn{ background:transparent; border:1px solid #f3d199; color:#b45309; padding:6px 8px; border-radius:6px; cursor:pointer; }
      .btn-primary{ background:#0b3350; color:#fff; border:0; padding:8px 14px; border-radius:6px; cursor:pointer; }
      .btn-secondary{ background:transparent; border:1px solid #e6e9ef; padding:8px 12px; border-radius:6px; cursor:pointer; }
      .fab{ position: fixed; right: 24px; bottom: 24px; width:52px; height:52px; border-radius:50%; background:#0b3350; color:#fff; font-size:28px; display:flex; align-items:center; justify-content:center; z-index:10000; }
      .history-item .edit-btn{ background:#fff; border:1px solid #cbd5e1; color:#0b3350; padding:6px 8px; border-radius:6px; margin-right:6px; cursor:pointer; }
      .history-item .open-btn{ background:#fff; border:1px solid #cbd5e1; color:#0b3350; padding:6px 8px; border-radius:6px; margin-right:6px; cursor:pointer; }
      .btn-danger{ background:#ef4444; color:#fff; border:0; padding:8px 12px; border-radius:6px; cursor:pointer; }
      .save-btn{ background:#0b3350; color:#fff; border:0; padding:6px 10px; border-radius:6px; cursor:pointer; }
      .cancel-btn{ background:transparent; border:1px solid #e6e9ef; padding:6px 10px; border-radius:6px; margin-left:8px; cursor:pointer; }
      .history-edit-form input, .history-edit-form select, .history-edit-form textarea{ width:100%; padding:6px 8px; margin-top:6px; border:1px solid #e6e9ef; border-radius:6px; box-sizing:border-box; }
      .history-edit-form .form-grid{ display:grid; grid-template-columns:1fr 1fr; gap:8px; }
      .history-item.editing{ background:#fffdfa; }
    `;
    const style = document.createElement('style');
    style.id = 'md-fallback-styles';
    style.textContent = css;
    document.head.appendChild(style);
    console.info('Diagnóstico CSS: estilos de fallback aplicados.');
  }

  // run diagnostics after small delay so stylesheets have time to load
  setTimeout(runDiagnostics, 300);

  // Observe for drawers inserted by page scripts and apply accessibility behaviors
  const mo = new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const n of m.addedNodes) {
        if (n.nodeType === 1 && n.classList && n.classList.contains('drawer-panel')) {
          try {
            n.setAttribute('role', 'dialog');
            n.setAttribute('aria-modal', 'true');
            const h = n.querySelector('h3');
            if (h) n.setAttribute('aria-label', h.textContent || 'Drawer');
            // focus and trap
            setTimeout(() => {
              trapFocus(n);
              const focusable = n.querySelector(FOCUSABLE_SELECTORS) || h || n;
              if (focusable) focusable.focus();
            }, 20);
          } catch (e) { /* ignore */ }
        }
      }
    }
  });
  mo.observe(document.body, { childList: true, subtree: true });

  // global key listener to close drawers on Escape (extra accessibility)
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      const d = document.querySelector('.drawer-panel');
      if (d) { d.remove(); releaseFocusTrap(); }
    }
  });

  // allow updates from other tabs
  window.addEventListener('storage', (ev) => {
    if (ev.key && ev.key.startsWith(STORAGE_PREFIX)) {
      // rerender
      renderDizimos(); renderCultos(); recalcCounts();
    }
  });
}

// export init to be called on page load
export function initForms() { initModal(); }

// Acceptance test runner — opt-in (call from the Console with `runAcceptanceTests()`)
async function runAcceptanceTests() {
  const sectors = ['membros','visitantes','cultos','ebd','dizimos'];
  const results = [];
  const ts = Date.now();

  function safeId(prefix) { return `test-${prefix}-${ts}-${Math.random().toString(36).slice(2,6)}`; }

  function note(ok, msg) { results.push({ ok: !!ok, msg }); console.info((ok ? '✅' : '❌'), msg); }

  // helpers to load and clean
  function load(sector){ return JSON.parse(localStorage.getItem(STORAGE_PREFIX + sector) || '[]'); }
  function saveArr(sector, arr){ localStorage.setItem(STORAGE_PREFIX + sector, JSON.stringify(arr)); window.dispatchEvent(new CustomEvent('md:historyUpdated',{ detail:{ sector } })); }

  try {
    // 1) Add entries
    // membros
    const mid = safeId('membros');
    const mObj = { id: mid, name: 'Test Membro', cargo: 'Test', ministerio: 'Test', status: 'Ativo', createdAt: new Date().toISOString() };
    saveEntry('membros', mObj);
    let arr = load('membros'); note(arr.some(i => i.id === mid), 'membros: add');

    // visitantes
    const vid = safeId('visitantes');
    const vObj = { id: vid, nome: 'Test Visitante', date: new Date().toISOString(), contato: '(11) 90000-0000', origem: 'Convite', createdAt: new Date().toISOString() };
    saveEntry('visitantes', vObj);
    arr = load('visitantes'); note(arr.some(i => i.id === vid), 'visitantes: add');

    // cultos
    const cid = safeId('cultos');
    const cObj = { id: cid, title: 'Test Culto', date: new Date().toISOString(), horario: '20:00', createdAt: new Date().toISOString() };
    saveEntry('cultos', cObj);
    arr = load('cultos'); note(arr.some(i => i.id === cid), 'cultos: add');

    // ebd
    const eid = safeId('ebd');
    const eObj = { id: eid, title: 'Test Turma', teacher: 'Test', studentsCount: 5, createdAt: new Date().toISOString() };
    saveEntry('ebd', eObj);
    arr = load('ebd'); note(arr.some(i => i.id === eid), 'ebd: add');

    // dizimos
    const did = safeId('dizimos');
    const dObj = { id: did, mes: new Date().toISOString().slice(0,7), amount: 123.45, metodo: 'Pix', responsavel: 'Test', createdAt: new Date().toISOString() };
    saveEntry('dizimos', dObj);
    arr = load('dizimos'); note(arr.some(i => i.id === did), 'dizimos: add');

    // 2) Edit latest entry for each sector (change a field)
    // We'll use updateEntryByIndex which expects absolute index
    function updateLatest(sector, change) {
      const a = load(sector);
      const idx = a.length - 1;
      if (idx < 0) return note(false, sector + ': no entries to edit');
      const before = Object.assign({}, a[idx]);
      const updated = Object.assign({}, before, change);
      updateEntryByIndex(sector, idx, updated);
      const after = load(sector)[idx];
      const ok = Object.keys(change).every(k => String(after[k]) === String(updated[k]));
      note(ok, sector + ': edit latest');
    }

    updateLatest('membros', { cargo: 'Test-Edit' });
    updateLatest('visitantes', { origem: 'Edit' });
    updateLatest('cultos', { titulo: 'Test Culto Edit' });
    updateLatest('ebd', { studentsCount: 10 });
    updateLatest('dizimos', { amount: 200 });

    // 3) Delete latest entry for each sector
    function deleteLatest(sector) {
      const a = load(sector);
      if (!a.length) return note(false, sector + ': no entries to delete');
      // reverseIdx for latest is 0
      deleteEntryByReverseIndex(sector, 0);
      const now = load(sector);
      note(!now.some(i => String(i.id).startsWith('test-')), sector + ': delete latest');
    }

    deleteLatest('membros');
    deleteLatest('visitantes');
    deleteLatest('cultos');
    deleteLatest('ebd');
    deleteLatest('dizimos');

    // 4) Hide a static entry and verify
    const sampleMember = { nome: 'Ana Souza', cargo: 'Diaconisa', ministerio: 'Intercessao' };
    hideStaticEntry('membros', sampleMember);
    const hiddenKey = _hiddenKeyForSector('membros');
    const hiddenArr = JSON.parse(localStorage.getItem(hiddenKey) || '[]');
    const h = _makeStaticKey('membros', sampleMember);
    note(hiddenArr.indexOf(h) !== -1, 'membros: hide static entry');

    // Undo hiding for cleanup
    const p = hiddenArr.indexOf(h); if (p !== -1) { hiddenArr.splice(p,1); localStorage.setItem(hiddenKey, JSON.stringify(hiddenArr)); }

    // 5) Cleanup any stray test entries (ensure clean state)
    sectors.forEach(s => {
      const a = load(s).filter(it => !String(it.id || '').startsWith('test-'));
      saveArr(s, a);
    });

    note(true, 'cleanup: removed test entries');

    // dispatch update
    window.dispatchEvent(new CustomEvent('md:historyUpdated', { detail: { } }));

    showToast('Acceptance tests completed. See console for details.', 'success', 8000);
    return results;
  } catch (err) {
    console.error('runAcceptanceTests error', err);
    showToast('Acceptance tests failed. Veja o console para detalhes.', 'error', 8000);
    return { error: String(err), results };
  }
}

// expose for convenience when debugging in the browser
window.runAcceptanceTests = runAcceptanceTests;

export { openModal, openModalForEdit, openModalPrefill, deleteEntryByReverseIndex, adoptStaticEntry, hideStaticEntry, isStaticHidden, runAcceptanceTests };

// open modal pre-filled with data (but *not* in edit mode)
function openModalPrefill(sector, entry) {
  const sel = $('#sector'); if (sel) sel.value = sector;
  const modal = $('#modal-add');
  modal.setAttribute('aria-hidden', 'false');
  populateFields(sector, entry);
  const form = $('#add-form'); if (form) { delete form.dataset.editIndex; const delBtn = form.querySelector('[data-delete]'); if (delBtn) delBtn.style.display = 'none'; }
  const title = document.getElementById('modal-add-title'); if (title) title.textContent = 'Adicionar (pré-preenchido)';
}

// Auto-init if module loaded directly (for older script includes)
if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', () => {
    if (window.initForms) window.initForms();
  });
}
