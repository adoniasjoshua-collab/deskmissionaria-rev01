function detectDataFolder() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.has('demo')) {
      const useDemo = params.get('demo') !== '0';
      localStorage.setItem('md_data_folder', useDemo ? 'data-demo' : 'data');
      return useDemo ? 'data-demo' : 'data';
    }
    const stored = localStorage.getItem('md_data_folder');
    if (stored) return stored;
    // default first-run: keep demo visible so painel has dados ficticios
    localStorage.setItem('md_data_folder', 'data-demo');
    return 'data-demo';
  } catch (e) { /* ignore */ }
  return 'data-demo';
}

const DATA_FOLDER = detectDataFolder();

function rewriteDataPath(path) {
  try {
    return path.replace(/\/assets\/data\//, `/assets/${DATA_FOLDER}/`);
  } catch (e) { return path; }
}

const loadJSON = async (path) => {
  const res = await fetch(rewriteDataPath(path), { cache: "no-store" });
  if (!res.ok) throw new Error(`Falha ao carregar ${path}: ${res.status}`);
  return res.json();
};

const formatCurrency = (value) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value || 0);

const formatDate = (value) => {
  if (!value) {
    return "";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const DataLoader = {
  loadJSON,
  formatCurrency,
  formatDate,
};

window.DataLoader = DataLoader;

export { loadJSON, formatCurrency, formatDate };
