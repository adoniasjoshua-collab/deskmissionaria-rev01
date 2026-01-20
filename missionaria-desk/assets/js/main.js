(function () {
  const ROLE_KEY = 'md_role';
  const USER_KEY = 'md_user';

  function ensureAuth() {
    let role = localStorage.getItem(ROLE_KEY);
    let user = localStorage.getItem(USER_KEY);
    if (!role || !user) {
      const pass = prompt('Digite a senha (admin123 ou op123):');
      if (pass === 'admin123') {
        role = 'admin'; user = 'Administrador';
      } else if (pass === 'op123') {
        role = 'operator'; user = 'Operador';
      } else {
        role = 'viewer'; user = 'Visualizador';
      }
      localStorage.setItem(ROLE_KEY, role);
      localStorage.setItem(USER_KEY, user);
    }
    const nav = document.querySelector('.site-nav');
    if (nav && !nav.querySelector('.role-badge')) {
      const badge = document.createElement('span');
      badge.className = 'pill role-badge';
      badge.style.marginLeft = '8px';
      badge.textContent = role === 'admin' ? 'Admin' : role === 'operator' ? 'Operador' : 'Visualizador';
      nav.appendChild(badge);
    }
  }

  ensureAuth();

  const current = window.location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".site-nav a").forEach((link) => {
    const href = link.getAttribute("href");
    if (href === current) {
      link.classList.add("active");
    }
  });

  document.querySelectorAll("[data-year]").forEach((el) => {
    el.textContent = new Date().getFullYear();
  });

  // toggle demo mode via query param: ?demo=1 or ?demo=0
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.has("demo")) {
      const useDemo = params.get("demo") !== "0";
      localStorage.setItem("md_data_folder", useDemo ? "data-demo" : "data");
      if (!useDemo) {
        localStorage.setItem("md_allow_empty_real", "1");
      } else {
        localStorage.removeItem("md_allow_empty_real");
      }
      const badge = document.querySelector("[data-demo-state]");
      if (badge) badge.textContent = useDemo ? "Ativo" : "Desativado";
    } else {
      let stored = localStorage.getItem("md_data_folder");
      if (!stored) {
        // first run: show demo for richer painel
        stored = "data-demo";
        localStorage.setItem("md_data_folder", stored);
      }
      const badge = document.querySelector("[data-demo-state]");
      if (badge) badge.textContent = stored === "data-demo" ? "Ativo" : "Desativado";
    }
  } catch (e) { /* ignore */ }

  const toggleDemoBtn = document.getElementById("toggle-demo");
  if (toggleDemoBtn) {
    toggleDemoBtn.addEventListener("click", () => {
      const current = localStorage.getItem("md_data_folder") === "data-demo";
      const next = current ? "data" : "data-demo";
      localStorage.setItem("md_data_folder", next);
      if (next === "data") {
        localStorage.setItem("md_allow_empty_real", "1");
      } else {
        localStorage.removeItem("md_allow_empty_real");
      }
      try {
        const badge = document.querySelector("[data-demo-state]");
        if (badge) badge.textContent = next === "data-demo" ? "Ativo" : "Desativado";
      } catch (e) { /* ignore */ }
      window.location.reload();
    });
  }

  const clearBtn = document.getElementById("clear-local");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      if (!confirm("Limpar dados locais (histórico)?")) return;
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith("md_history_") || k.startsWith("md_demo_") || k.startsWith("md_hidden_")) {
          localStorage.removeItem(k);
        }
      });
      window.location.reload();
    });
  }

  // range filter chips
  document.querySelectorAll("[data-range]").forEach((btn) => {
    const currentRange = localStorage.getItem("md_range") || "30d";
    if (btn.getAttribute("data-range") === currentRange) btn.classList.add("active");
    btn.addEventListener("click", () => {
      const value = btn.getAttribute("data-range");
      localStorage.setItem("md_range", value);
      document.querySelectorAll("[data-range]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      window.dispatchEvent(new Event("md:historyUpdated"));
    });
  });
})();
