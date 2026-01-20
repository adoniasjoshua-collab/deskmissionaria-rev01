export function showDrawer({ title = 'Detalhes', rows = [], onEdit } = {}) {
  const existing = document.querySelector('.drawer-panel');
  if (existing) existing.remove();

  const drawer = document.createElement('div');
  drawer.className = 'drawer-panel';

  const header = document.createElement('div');
  header.className = 'drawer-header';
  const heading = document.createElement('h3');
  heading.textContent = title || 'Detalhes';
  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'close-drawer';
  closeButton.textContent = 'Fechar';
  header.append(heading, closeButton);
  drawer.append(header);

  const body = document.createElement('div');
  body.className = 'drawer-body';
  (rows || []).forEach((row) => {
    if (!row) return;
    const rowEl = document.createElement('div');
    rowEl.className = 'drawer-row';

    const label = document.createElement('span');
    label.className = 'drawer-label';
    label.textContent = row.label || '';

    const value = document.createElement('span');
    value.className = 'drawer-value';
    const safeValue = row.value === undefined || row.value === null || row.value === '' ? '-' : row.value;
    value.textContent = String(safeValue);

    rowEl.append(label, value);
    body.append(rowEl);
  });
  drawer.append(body);

  const footer = document.createElement('div');
  footer.className = 'drawer-footer';
  if (typeof onEdit === 'function') {
    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-primary';
    editBtn.textContent = 'Editar';
    editBtn.addEventListener('click', async () => {
      try {
        await onEdit();
      } finally {
        drawer.remove();
      }
    });
    footer.append(editBtn);
  }

  const closeFooter = document.createElement('button');
  closeFooter.type = 'button';
  closeFooter.className = 'btn btn-secondary';
  closeFooter.textContent = 'Fechar';
  closeFooter.addEventListener('click', () => drawer.remove());
  footer.append(closeFooter);
  drawer.append(footer);

  const closeDrawer = () => drawer.remove();
  closeButton.addEventListener('click', closeDrawer);

  document.body.appendChild(drawer);
  return drawer;
}
