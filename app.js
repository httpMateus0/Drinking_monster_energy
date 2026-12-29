(() => {
  "use strict";

  const $ = (sel) => document.querySelector(sel);
  const imgSrc = (p) => `img/${p.id}.png`;
  const porId = (id) => PRODUTOS.find((p) => p.id === id);
  const reais = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const formatPreco = (p) => (p.preco == null ? "Preço sob consulta" : reais(p.preco));
  const formatTam = (p) => (p.ml ? `${p.ml} ml` : "");
  const normalizar = (s) =>
    String(s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

  const STORAGE_CARRINHO = "pedido";
  const STORAGE_DADOS = "pedido_dados";

  let carrinho = {};
  let dadosPedido = { nome: "", entrega: "", obs: "" };
  let atualIdx = 0;
  let filtroLinha = "Todos";
  let termoBusca = "";
  let ordenacao = "destaque";
  let modalProdutoId = null;
  let modalQtd = 1;
  let toastTimer = null;
  let confirmarLimparTimer = null;
  let heroAddTimer = null;
  const cardTimers = new Map();

  // Safe localStorage load
  try {
    carrinho = JSON.parse(localStorage.getItem(STORAGE_CARRINHO)) || {};
    const savedDados = JSON.parse(localStorage.getItem(STORAGE_DADOS));
    if (savedDados && typeof savedDados === "object") {
      dadosPedido = {
        nome: String(savedDados.nome || ""),
        entrega: String(savedDados.entrega || ""),
        obs: String(savedDados.obs || ""),
      };
    }
  } catch {
    carrinho = {};
  }

  function salvarEstado() {
    try {
      localStorage.setItem(STORAGE_CARRINHO, JSON.stringify(carrinho));
      localStorage.setItem(STORAGE_DADOS, JSON.stringify(dadosPedido));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  function tagsDe(p) {
    const tags = [];
    if (p.ml) tags.push(`Lata ${p.ml} ml`);
    if (p.linha === "Zero açúcar") tags.push("Zero açúcar");
    if (p.linha === "Juice") tags.push("Com suco");
    if (p.origem) tags.push(`Importado · ${p.origem}`);
    else if (p.linha === "Importados") tags.push("Importado");
    if (p.badge) tags.push(p.badge);
    if (p.esgotado) tags.push("Esgotado");
    return tags;
  }

  // Fill store metadata
  function initLoja() {
    const nomeLoja = LOJA.nome || "Vitrine";
    document.title = `${nomeLoja} — Vitrine de energéticos`;
    document.querySelectorAll("[data-loja]").forEach((el) => {
      el.textContent = nomeLoja;
    });

    const meta = [];
    if (LOJA.horario) meta.push(`<span>${escapeHtml(LOJA.horario)}</span>`);
    if (LOJA.endereco) meta.push(`<span>${escapeHtml(LOJA.endereco)}</span>`);
    if (LOJA.instagram) {
      const ig = LOJA.instagram.replace(/^@/, "");
      meta.push(`<a href="https://instagram.com/${encodeURIComponent(ig)}" target="_blank" rel="noopener">@${escapeHtml(ig)}</a>`);
    }
    $("#rodape-meta").innerHTML = meta.join("");

    if (!LOJA.whatsapp) {
      $("#passo-final").textContent =
        "Copie a mensagem pronta com todos os itens e envie para a loja confirmar preço, estoque e entrega.";
    }

    // Reveal price sort options only when at least one product has a price
    const temPreco = PRODUTOS.some((p) => p.preco != null);
    if (temPreco) {
      $('#campo-ordem option[value="preco-asc"]').hidden = false;
      $('#campo-ordem option[value="preco-desc"]').hidden = false;
    }

    // Sync saved order details inputs
    $("#ped-nome").value = dadosPedido.nome;
    $("#ped-obs").value = dadosPedido.obs;
    document.querySelectorAll(".opt-entrega").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.entrega === dadosPedido.entrega));
    });
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  // Toast feedback
  function mostrarToast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.hidden = false;
    // Restart animation cleanly
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2200);
  }

  function pulsarBadge() {
    const b = $("[data-qtd]");
    b.classList.remove("pop");
    void b.offsetWidth;
    b.classList.add("pop");
  }

  // =========================
  // HERO SHOWCASE
  // =========================
  function renderDock() {
    $("#sabores").innerHTML = PRODUTOS.map(
      (p, i) => `
      <button type="button" data-idx="${i}" aria-label="${escapeHtml(p.nome)}" aria-pressed="${i === atualIdx}">
        <img src="${imgSrc(p)}" alt="">
        <span class="sabor-dock-nome">${escapeHtml(p.nome.replace(/^Ultra Fantasy /, "").replace(/^Energy /, ""))}</span>
      </button>`
    ).join("");
  }

  function destacar(idx, scrollDock = true) {
    atualIdx = (idx + PRODUTOS.length) % PRODUTOS.length;
    const p = PRODUTOS[atualIdx];
    const root = document.documentElement.style;
    root.setProperty("--cor", p.cor);
    root.setProperty("--tinta", p.tinta);

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute("content", p.cor);

    $("#h-linha").textContent = p.linha;
    $("#h-index").textContent = `${String(atualIdx + 1).padStart(2, "0")} / ${String(PRODUTOS.length).padStart(2, "0")}`;

    const nomeEl = $("#h-nome");
    nomeEl.textContent = p.nome;
    nomeEl.style.animation = "none";
    void nomeEl.offsetWidth;
    nomeEl.style.animation = "";

    const wm = $("#h-watermark");
    wm.textContent = p.nome.length > 16 ? p.nome.split(" ").slice(-2).join(" ") : p.nome;

    $("#h-desc").textContent = p.sabor;
    $("#h-preco").textContent = formatPreco(p);

    const tags = tagsDe(p);
    $("#h-tags").innerHTML = tags.map((t) => `<li>${escapeHtml(t)}</li>`).join("");

    const addBtn = $("#h-add");
    addBtn.disabled = Boolean(p.esgotado);
    $("#h-add-label").textContent = p.esgotado ? "Indisponível" : "Adicionar ao pedido";

    $("#h-lata").innerHTML = `<img src="${imgSrc(p)}" alt="Lata ${escapeHtml(p.nome)}">`;

    document.querySelectorAll("#sabores button").forEach((btn, i) => {
      const ativo = i === atualIdx;
      btn.setAttribute("aria-pressed", String(ativo));
      if (ativo && scrollDock) {
        btn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    });
  }

  // Swipe support on hero stage
  let touchStartX = null;
  const heroEl = $("#topo");
  heroEl.addEventListener(
    "touchstart",
    (e) => {
      if (e.target.closest("#sabores")) return;
      touchStartX = e.changedTouches[0].clientX;
    },
    { passive: true }
  );
  heroEl.addEventListener(
    "touchend",
    (e) => {
      if (touchStartX == null) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      touchStartX = null;
      if (Math.abs(dx) > 48) {
        destacar(dx < 0 ? atualIdx + 1 : atualIdx - 1);
      }
    },
    { passive: true }
  );

  // =========================
  // CATALOG
  // =========================
  function renderFiltros() {
    const linhas = ["Todos", ...new Set(PRODUTOS.map((p) => p.linha))];
    $("#filtros").innerHTML = linhas
      .map((l) => {
        const count = l === "Todos" ? PRODUTOS.length : PRODUTOS.filter((p) => p.linha === l).length;
        return `<button type="button" data-linha="${escapeHtml(l)}" aria-pressed="${l === filtroLinha}">
          <span>${escapeHtml(l)}</span>
          <span class="filtro-qtd">${count}</span>
        </button>`;
      })
      .join("");
  }

  function produtosFiltrados() {
    const q = normalizar(termoBusca.trim());
    let lista = PRODUTOS.filter((p) => {
      const okLinha = filtroLinha === "Todos" || p.linha === filtroLinha;
      if (!okLinha) return false;
      if (!q) return true;
      const alvo = normalizar(`${p.nome} ${p.linha} ${p.sabor} ${p.origem || ""} ${p.ml || ""}`);
      return alvo.includes(q);
    });

    if (ordenacao === "nome") {
      lista = [...lista].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    } else if (ordenacao === "preco-asc") {
      lista = [...lista].sort((a, b) => (a.preco ?? Infinity) - (b.preco ?? Infinity));
    } else if (ordenacao === "preco-desc") {
      lista = [...lista].sort((a, b) => (b.preco ?? -1) - (a.preco ?? -1));
    } else {
      lista = [...lista].sort((a, b) => Number(Boolean(b.destaque)) - Number(Boolean(a.destaque)));
    }
    return lista;
  }

  function renderGrade() {
    const lista = produtosFiltrados();
    const total = lista.length;
    $("#resultado-count").textContent = `${total} ${total === 1 ? "sabor" : "sabores"}`;

    document.querySelectorAll("#filtros button").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.linha === filtroLinha));
    });

    if (!total) {
      $("#grade").innerHTML = "";
      $("#estado-vazio").hidden = false;
      return;
    }

    $("#estado-vazio").hidden = true;
    $("#grade").innerHTML = lista
      .map((p) => {
        const noCarrinho = carrinho[p.id] || 0;
        const selo = p.esgotado ? "Esgotado" : p.badge || (p.origem ? p.origem : "");
        return `
        <article class="item${p.esgotado ? " esgotado" : ""}" style="--c:${p.cor};--t:${p.tinta}">
          <div class="card-badges">
            ${selo ? `<span class="tag-selo">${escapeHtml(selo)}</span>` : "<span></span>"}
            ${noCarrinho ? `<span class="tag-no-pedido" data-card-badge="${p.id}">${noCarrinho} no pedido</span>` : ""}
          </div>
          <button type="button" class="foto" data-detalhes="${p.id}" aria-label="Ver detalhes de ${escapeHtml(p.nome)}">
            <div class="foto-shadow" aria-hidden="true"></div>
            <img src="${imgSrc(p)}" alt="Lata ${escapeHtml(p.nome)}" loading="lazy">
          </button>
          <div class="info">
            <div class="info-meta">
              <span>${escapeHtml(p.linha)}</span>
              ${p.ml ? `<span>${p.ml} ml</span>` : ""}
            </div>
            <h3>
              <button type="button" class="info-title-btn" data-detalhes="${p.id}">${escapeHtml(p.nome)}</button>
            </h3>
            <p>${escapeHtml(p.sabor)}</p>
            <div class="info-foot">
              <strong class="item-preco${p.preco == null ? " consulta" : ""}">${formatPreco(p)}</strong>
              <button type="button" class="btn-card-add" data-add="${p.id}" ${p.esgotado ? "disabled" : ""}>
                ${p.esgotado ? "Indisponível" : "Adicionar"}
              </button>
            </div>
          </div>
        </article>`;
      })
      .join("");
  }

  function atualizarBadgesNoCatalogo() {
    document.querySelectorAll(".item").forEach((card) => {
      const btn = card.querySelector("[data-add]");
      if (!btn) return;
      const id = btn.dataset.add;
      const q = carrinho[id] || 0;
      const badges = card.querySelector(".card-badges");
      let el = badges.querySelector(`[data-card-badge="${id}"]`);
      if (q > 0) {
        if (!el) {
          el = document.createElement("span");
          el.className = "tag-no-pedido";
          el.dataset.cardBadge = id;
          badges.appendChild(el);
        }
        el.textContent = `${q} no pedido`;
      } else if (el) {
        el.remove();
      }
    });
  }

  // =========================
  // QUICK VIEW MODAL
  // =========================
  function abrirModalProduto(id) {
    const p = porId(id);
    if (!p) return;
    modalProdutoId = id;
    modalQtd = 1;

    const modal = $("#modal-produto");
    modal.style.setProperty("--mc", p.cor);
    modal.style.setProperty("--mt", p.tinta);

    $("#mp-img").src = imgSrc(p);
    $("#mp-img").alt = `Lata ${p.nome}`;
    $("#mp-linha").textContent = p.linha;
    $("#mp-nome").textContent = p.nome;
    $("#mp-desc").textContent = p.sabor;
    $("#mp-tags").innerHTML = tagsDe(p).map((t) => `<li>${escapeHtml(t)}</li>`).join("");
    $("#mp-preco").textContent = formatPreco(p);
    $("#mp-qtd").textContent = String(modalQtd);

    const addBtn = $("#mp-add");
    addBtn.disabled = Boolean(p.esgotado);
    addBtn.textContent = p.esgotado ? "Indisponível" : "Adicionar ao pedido";

    if (!modal.open) modal.showModal();
  }

  // =========================
  // CART / ORDER
  // =========================
  function limparCarrinhoInvalido() {
    for (const id in carrinho) {
      const p = porId(id);
      if (!p || p.esgotado || !(carrinho[id] > 0)) {
        delete carrinho[id];
      }
    }
  }

  function resumoCarrinho() {
    limparCarrinhoInvalido();
    const entries = Object.entries(carrinho);
    const totalQtd = entries.reduce((sum, [, q]) => sum + q, 0);
    const faltaPreco = entries.some(([id]) => porId(id).preco == null);
    const totalValor = faltaPreco
      ? null
      : entries.reduce((sum, [id, q]) => sum + q * porId(id).preco, 0);
    return { entries, totalQtd, faltaPreco, totalValor };
  }

  function textoPedido() {
    const { entries, totalValor } = resumoCarrinho();
    const linhas = entries.map(([id, q]) => {
      const p = porId(id);
      const t = formatTam(p) ? ` (${formatTam(p)})` : "";
      const sub = p.preco != null ? ` — ${reais(p.preco * q)}` : "";
      return `• ${q}x ${p.nome}${t}${sub}`;
    });

    const partes = ["Olá! Quero fazer um pedido:", ...linhas];
    if (totalValor != null) {
      partes.push("", `Total estimado: ${reais(totalValor)}`);
    }
    const extras = [];
    if (dadosPedido.nome.trim()) extras.push(`Nome: ${dadosPedido.nome.trim()}`);
    if (dadosPedido.entrega) extras.push(`Recebimento: ${dadosPedido.entrega}`);
    if (dadosPedido.obs.trim()) extras.push(`Obs.: ${dadosPedido.obs.trim()}`);
    if (extras.length) partes.push("", ...extras);

    return partes.join("\n");
  }

  function renderCarrinho() {
    const { entries, totalQtd, totalValor } = resumoCarrinho();
    const unitTxt = totalQtd === 1 ? "lata" : "latas";

    $("[data-qtd]").textContent = String(totalQtd);
    $("#drawer-sub").textContent = `${totalQtd} ${unitTxt} ${totalQtd === 1 ? "selecionada" : "selecionadas"}`;

    const barra = $("#barra-flutuante");
    barra.hidden = totalQtd === 0 || window.scrollY < 160;
    if (totalQtd > 0) {
      $("#barra-qtd").textContent = `${totalQtd} ${unitTxt}`;
      $("#barra-sub").textContent = totalValor != null ? reais(totalValor) : "Total a confirmar";
    }

    if (!totalQtd) {
      $("#itens").innerHTML = `
        <div class="carrinho-vazio">
          <p>Seu pedido ainda está vazio. Escolha seus sabores favoritos no catálogo.</p>
          <button type="button" class="btn-sec" id="btn-explorar">Explorar sabores</button>
        </div>`;
      $("#dados-pedido").hidden = true;
      $("#drawer-foot").hidden = true;
    } else {
      $("#itens").innerHTML = entries
        .map(([id, q]) => {
          const p = porId(id);
          const metaPartes = [];
          if (p.ml) metaPartes.push(`${p.ml} ml`);
          metaPartes.push(p.preco != null ? reais(p.preco * q) : "Sob consulta");
          return `
          <div class="linha">
            <img src="${imgSrc(p)}" alt="">
            <div class="linha-info">
              <strong>${escapeHtml(p.nome)}</strong>
              <span class="linha-meta">${metaPartes.join(" · ")}</span>
            </div>
            <div class="linha-acoes">
              <button type="button" class="qty-btn" data-q="${id}" data-d="-1" aria-label="Tirar um ${escapeHtml(p.nome)}">−</button>
              <span class="linha-qtd">${q}</span>
              <button type="button" class="qty-btn" data-q="${id}" data-d="1" aria-label="Adicionar mais um ${escapeHtml(p.nome)}">+</button>
              <button type="button" class="btn-remover" data-remover="${id}" aria-label="Remover ${escapeHtml(p.nome)}">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>
                </svg>
              </button>
            </div>
          </div>`;
        })
        .join("");

      $("#dados-pedido").hidden = false;
      $("#drawer-foot").hidden = false;

      if (totalValor != null) {
        $("#total-label").textContent = "Total estimado";
        $("#total-valor").textContent = reais(totalValor);
      } else {
        $("#total-label").textContent = "Total";
        $("#total-valor").textContent = "A confirmar";
      }

      const msg = textoPedido();
      if (LOJA.whatsapp) {
        const wa = LOJA.whatsapp.replace(/\D/g, "");
        $("#acao").innerHTML = `
          <a class="btn btn-enviar" id="enviar" target="_blank" rel="noopener" href="https://wa.me/${wa}?text=${encodeURIComponent(msg)}">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15s-.77.97-.94 1.16c-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37s-1.04 1.02-1.04 2.48 1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35M12.05 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37A9.86 9.86 0 0 1 2.16 12C2.16 6.54 6.6 2.1 12.05 2.1a9.82 9.82 0 0 1 6.99 2.9 9.82 9.82 0 0 1 2.9 7c0 5.45-4.44 9.8-9.89 9.8M20.47 3.53A11.81 11.81 0 0 0 12.04 0C5.49 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.33 11.89-11.89 0-3.18-1.24-6.16-3.47-8.38"/>
            </svg>
            Enviar pelo WhatsApp
          </a>`;
      } else {
        $("#acao").innerHTML = `
          <button type="button" class="btn-enviar copiar" id="enviar">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
            </svg>
            Copiar pedido
          </button>`;
      }

      const btnLimpar = $("#btn-limpar-pedido");
      btnLimpar.hidden = false;
      btnLimpar.classList.remove("confirmando");
      btnLimpar.textContent = "Limpar pedido";
    }

    $("#aviso").textContent = "";
    salvarEstado();
    atualizarBadgesNoCatalogo();
  }

  function atualizarLinkWhatsApp() {
    if (!LOJA.whatsapp) return;
    const link = $("#enviar");
    if (!link || link.tagName !== "A") return;
    const wa = LOJA.whatsapp.replace(/\D/g, "");
    link.href = `https://wa.me/${wa}?text=${encodeURIComponent(textoPedido())}`;
  }

  function somar(id, delta, comToast = false) {
    const p = porId(id);
    if (!p || (delta > 0 && p.esgotado)) return;
    carrinho[id] = (carrinho[id] || 0) + delta;
    if (carrinho[id] <= 0) delete carrinho[id];
    renderCarrinho();
    if (delta > 0) {
      pulsarBadge();
      if (comToast) mostrarToast(`${delta > 1 ? `${delta}× ` : ""}${p.nome} adicionado`);
    }
  }

  // =========================
  // EVENTS
  // =========================
  const atualizarBarraVisivel = () => {
    const { totalQtd } = resumoCarrinho();
    $("#barra-flutuante").hidden = totalQtd === 0 || window.scrollY < 160;
  };

  // Scroll-aware sticky topbar & floating cart bar
  const atualizarTopbar = () => {
    $("#topbar").classList.toggle("scrolled", window.scrollY > 24);
    atualizarBarraVisivel();
  };
  window.addEventListener("scroll", atualizarTopbar, { passive: true });
  window.addEventListener("resize", atualizarTopbar, { passive: true });

  // Keyboard navigation on hero
  document.addEventListener("keydown", (e) => {
    if ($("#drawer-pedido").open || $("#modal-produto").open) return;
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (window.scrollY > heroEl.offsetHeight) return;
    if (e.key === "ArrowRight") destacar(atualIdx + 1);
    else if (e.key === "ArrowLeft") destacar(atualIdx - 1);
  });

  // Backdrop click closes dialogs
  for (const dialog of [$("#drawer-pedido"), $("#modal-produto")]) {
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) dialog.close();
    });
  }

  // Search & sort
  const buscaInput = $("#campo-busca");
  const limparBuscaBtn = $("#btn-limpar-busca");
  buscaInput.addEventListener("input", () => {
    termoBusca = buscaInput.value;
    limparBuscaBtn.hidden = !termoBusca;
    renderGrade();
  });
  limparBuscaBtn.addEventListener("click", () => {
    buscaInput.value = "";
    termoBusca = "";
    limparBuscaBtn.hidden = true;
    renderGrade();
    buscaInput.focus();
  });
  $("#campo-ordem").addEventListener("change", (e) => {
    ordenacao = e.target.value;
    renderGrade();
  });

  // Order details persistence
  $("#ped-nome").addEventListener("input", (e) => {
    dadosPedido.nome = e.target.value;
    salvarEstado();
    atualizarLinkWhatsApp();
  });
  $("#ped-obs").addEventListener("input", (e) => {
    dadosPedido.obs = e.target.value;
    salvarEstado();
    atualizarLinkWhatsApp();
  });

  // Delegated click handler
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest("button");
    if (!btn) {
      if (e.target.closest("#h-lata")) {
        abrirModalProduto(PRODUTOS[atualIdx].id);
      }
      return;
    }

    // Hero flavor dock
    if (btn.closest("#sabores") && btn.dataset.idx != null) {
      destacar(Number(btn.dataset.idx));
      return;
    }

    // Hero prev/next
    if (btn.id === "btn-prev") {
      destacar(atualIdx - 1);
      return;
    }
    if (btn.id === "btn-next") {
      destacar(atualIdx + 1);
      return;
    }

    // Hero add
    if (btn.id === "h-add") {
      const p = PRODUTOS[atualIdx];
      somar(p.id, 1, true);
      $("#h-add-label").textContent = "Adicionado!";
      clearTimeout(heroAddTimer);
      heroAddTimer = setTimeout(() => {
        $("#h-add-label").textContent = PRODUTOS[atualIdx].esgotado
          ? "Indisponível"
          : "Adicionar ao pedido";
      }, 1100);
      return;
    }

    // Hero details
    if (btn.id === "h-detalhes") {
      abrirModalProduto(PRODUTOS[atualIdx].id);
      return;
    }

    // Filters
    if (btn.closest("#filtros") && btn.dataset.linha) {
      filtroLinha = btn.dataset.linha;
      renderGrade();
      return;
    }
    if (btn.id === "btn-reset-filtros") {
      filtroLinha = "Todos";
      termoBusca = "";
      buscaInput.value = "";
      limparBuscaBtn.hidden = true;
      renderGrade();
      return;
    }

    // Card quick add
    if (btn.dataset.add) {
      const id = btn.dataset.add;
      somar(id, 1, true);
      btn.textContent = "Adicionado!";
      btn.classList.add("ok");
      clearTimeout(cardTimers.get(id));
      cardTimers.set(
        id,
        setTimeout(() => {
          btn.textContent = "Adicionar";
          btn.classList.remove("ok");
        }, 950)
      );
      return;
    }

    // Open product quick view
    if (btn.dataset.detalhes) {
      abrirModalProduto(btn.dataset.detalhes);
      return;
    }

    // Modal controls
    if (btn.id === "fechar-modal") {
      $("#modal-produto").close();
      return;
    }
    if (btn.id === "mp-menos") {
      modalQtd = Math.max(1, modalQtd - 1);
      $("#mp-qtd").textContent = String(modalQtd);
      return;
    }
    if (btn.id === "mp-mais") {
      modalQtd = Math.min(99, modalQtd + 1);
      $("#mp-qtd").textContent = String(modalQtd);
      return;
    }
    if (btn.id === "mp-add" && modalProdutoId) {
      somar(modalProdutoId, modalQtd, true);
      $("#modal-produto").close();
      return;
    }

    // Drawer open / close
    if (btn.id === "btn-abrir-topo" || btn.id === "barra-flutuante") {
      $("#drawer-pedido").showModal();
      return;
    }
    if (btn.id === "fechar-pedido") {
      $("#drawer-pedido").close();
      return;
    }
    if (btn.id === "btn-explorar") {
      $("#drawer-pedido").close();
      $("#catalogo").scrollIntoView({ behavior: "smooth" });
      return;
    }

    // Drawer item qty & remove
    if (btn.dataset.q) {
      somar(btn.dataset.q, Number(btn.dataset.d));
      return;
    }
    if (btn.dataset.remover) {
      delete carrinho[btn.dataset.remover];
      renderCarrinho();
      return;
    }

    // Delivery option toggle
    if (btn.classList.contains("opt-entrega")) {
      dadosPedido.entrega = btn.dataset.entrega;
      document.querySelectorAll(".opt-entrega").forEach((opt) => {
        opt.setAttribute("aria-pressed", String(opt === btn));
      });
      salvarEstado();
      atualizarLinkWhatsApp();
      return;
    }

    // Two-step clear cart (no ugly alert/confirm)
    if (btn.id === "btn-limpar-pedido") {
      if (!btn.classList.contains("confirmando")) {
        btn.classList.add("confirmando");
        btn.textContent = "Confirmar: esvaziar pedido";
        clearTimeout(confirmarLimparTimer);
        confirmarLimparTimer = setTimeout(() => {
          btn.classList.remove("confirmando");
          btn.textContent = "Limpar pedido";
        }, 3200);
      } else {
        clearTimeout(confirmarLimparTimer);
        carrinho = {};
        renderCarrinho();
        mostrarToast("Pedido limpo");
      }
      return;
    }

    // Copy order fallback
    if (btn.id === "enviar") {
      const msg = textoPedido();
      try {
        await navigator.clipboard.writeText(msg);
        $("#aviso").textContent = "Pedido copiado! Agora é só colar na conversa com a loja.";
        mostrarToast("Pedido copiado");
      } catch {
        $("#aviso").innerHTML = 'Copie o texto abaixo:<textarea readonly></textarea>';
        const ta = $("#aviso textarea");
        ta.value = msg;
        ta.select();
      }
    }
  });

  // Boot
  initLoja();
  renderDock();
  renderFiltros();
  destacar(0, false);
  renderGrade();
  renderCarrinho();
  atualizarTopbar();
})();
