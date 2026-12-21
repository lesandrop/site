/* ==========================================================================
   Blog Academizando — Script de listagem, séries, filtros e busca (PT / EN)
   Caminho esperado no repositório: /site/js/blog.js
   Zero dependências externas (Vanilla JS).
   Consome /site/posts.json (via data-json) com datas ISO e ordem temporal nas séries.
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_LANG_KEY = "academizando_lang_pref";

  const I18N = {
    pt: {
      locale: "pt-BR",
      months: [
        "janeiro", "fevereiro", "março", "abril", "maio", "junho",
        "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"
      ],
      allCategories: "Todas",
      seriesHeading: "Séries e acompanhamentos",
      seriesBadge: "Série",
      seriesPartLabel: (order, count) => {
        if (order == null) return "";
        return count ? `Parte ${order} de ${count}` : `Parte ${order}`;
      },
      seriesCountLabel: (n) => (n === 1 ? "1 publicação" : `${n} publicações`),
      searchLabel: "Buscar publicações",
      searchPlaceholder: "Buscar por título, tema ou texto...",
      clearSearch: "Limpar busca",
      typeFilterLabel: "Filtrar por tipo de publicação",
      typeAll: "Todos os formatos",
      typeEssay: "Ensaios",
      typeResearch: "Pesquisa",
      sortLabel: "Ordenar publicações",
      sortNewest: "Mais recentes",
      sortOldest: "Mais antigos",
      activeTagPrefix: "Tag",
      activeSeriesPrefix: "Série",
      removeFilter: "Remover filtro",
      clearFilters: "Limpar filtros",
      resultsCount: (shown, total) => {
        if (shown === total) return total === 1 ? "1 publicação" : `${total} publicações`;
        return `Mostrando ${shown} de ${total} publicações`;
      },
      researchBadge: "Pesquisa",
      featuredBadge: "Destaque",
      readCta: "Ler texto →",
      altLangLabel: "EN",
      altLangTitle: "Ler versão em inglês",
      emptyTitle: "Nenhuma publicação encontrada",
      emptyDesc: "Tente ajustar os filtros, remover a tag ativa ou buscar por outro termo.",
      errorTitle: "Não foi possível carregar as publicações",
      errorDesc: "Você ainda pode acessar a lista completa diretamente pelo feed RSS.",
      rssCta: "Abrir feed XML RSS",
      formatDate: (day, month, year) => `${day} de ${month} de ${year}`
    },
    en: {
      locale: "en-GB",
      months: [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
      ],
      allCategories: "All",
      seriesHeading: "Series",
      seriesBadge: "Series",
      seriesPartLabel: (order, count) => {
        if (order == null) return "";
        return count ? `Part ${order} of ${count}` : `Part ${order}`;
      },
      seriesCountLabel: (n) => (n === 1 ? "1 essay" : `${n} essays`),
      searchLabel: "Search publications",
      searchPlaceholder: "Search by title, topic, or excerpt...",
      clearSearch: "Clear search",
      typeFilterLabel: "Filter by publication type",
      typeAll: "All types",
      typeEssay: "Essays",
      typeResearch: "Research",
      sortLabel: "Sort publications",
      sortNewest: "Newest first",
      sortOldest: "Oldest first",
      activeTagPrefix: "Tag",
      activeSeriesPrefix: "Series",
      removeFilter: "Remove filter",
      clearFilters: "Clear filters",
      resultsCount: (shown, total) => {
        if (shown === total) return total === 1 ? "1 publication" : `${total} publications`;
        return `Showing ${shown} of ${total} publications`;
      },
      researchBadge: "Research",
      featuredBadge: "Featured",
      readCta: "Read essay →",
      altLangLabel: "PT",
      altLangTitle: "Read Portuguese version",
      emptyTitle: "No publications found",
      emptyDesc: "Try adjusting your filters, removing the active tag, or searching another term.",
      errorTitle: "Unable to load publications",
      errorDesc: "You can still access all publications directly through the RSS XML feed.",
      rssCta: "Open XML RSS feed",
      formatDate: (day, month, year) => `${day} ${month} ${year}`
    }
  };

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeText(value) {
    return String(value == null ? "" : value)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  /* Ordenação temporal crescente (data ISO, horário GMT e id como desempate) */
  function compareChronological(a, b) {
    return (
      String(a.date || "").localeCompare(String(b.date || "")) ||
      String(a.timeGmt || "").localeCompare(String(b.timeGmt || "")) ||
      String(a.id || "").localeCompare(String(b.id || ""))
    );
  }

  /* Converte YYYY-MM-DD diretamente, evitando o deslocamento de fuso UTC-3 */
  function formatIsoDate(isoDate, t) {
    const parts = String(isoDate || "").split("-");
    if (parts.length !== 3) return isoDate || "";
    const year = parseInt(parts[0], 10);
    const monthIdx = parseInt(parts[1], 10) - 1;
    const day = String(parseInt(parts[2], 10)).padStart(2, "0");
    if (!Number.isFinite(year) || !t.months[monthIdx]) return isoDate;
    return t.formatDate(day, t.months[monthIdx], year);
  }

  function bindLanguageSwitchPreference() {
    const links = document.querySelectorAll("[data-lang-switch]");
    links.forEach((link) => {
      link.addEventListener("click", () => {
        const chosen = link.getAttribute("data-lang-switch");
        if (chosen === "pt" || chosen === "en") {
          try {
            window.localStorage.setItem(STORAGE_LANG_KEY, chosen);
          } catch (_) {
            /* localStorage pode estar indisponível em navegação restrita */
          }
        }
      });
    });
  }

  function init() {
    bindLanguageSwitchPreference();

    const app = document.getElementById("blog-app");
    if (!app) return;

    const lang = app.dataset.lang === "en" ? "en" : "pt";
    const altLang = lang === "pt" ? "en" : "pt";
    const jsonUrl = app.dataset.json || "./posts.json";
    const rssUrl = app.dataset.rss || (lang === "en" ? "../feed-en.xml" : "../feed.xml");
    const t = I18N[lang];

    const seriesSection = document.getElementById("blog-series");
    const toolbarEl = document.getElementById("blog-toolbar");
    const gridEl = document.getElementById("blog-grid");

    if (!toolbarEl || !gridEl) return;

    const state = {
      category: "",
      series: "",
      tag: "",
      type: "",
      query: "",
      sort: "newest",
      manualSort: false
    };

    /* Restaura filtros vindos da URL */
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("cat")) state.category = urlParams.get("cat");
    if (urlParams.get("series")) state.series = urlParams.get("series");
    if (urlParams.get("tag")) state.tag = urlParams.get("tag");
    if (urlParams.get("type")) state.type = urlParams.get("type");
    if (urlParams.get("q")) state.query = urlParams.get("q");
    if (urlParams.get("sort")) {
      const s = urlParams.get("sort");
      if (s === "newest" || s === "oldest") {
        state.sort = s;
        state.manualSort = true;
      } else if (s === "series") {
        state.sort = "oldest";
        state.manualSort = true;
      }
    } else if (state.series) {
      state.sort = "oldest";
    }

    let payload = null;
    let langPosts = [];
    let categoryMap = new Map();
    let seriesMap = new Map();
    let seriesRankMap = new Map();
    let activeCategories = [];
    let activeSeries = [];
    let hasResearch = false;

    function syncUrl() {
      const params = new URLSearchParams();
      if (state.category) params.set("cat", state.category);
      if (state.series) params.set("series", state.series);
      if (state.tag) params.set("tag", state.tag);
      if (state.type) params.set("type", state.type);
      if (state.query.trim()) params.set("q", state.query.trim());
      if (state.manualSort && state.sort !== "newest") params.set("sort", state.sort);

      const qs = params.toString();
      const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, "", nextUrl);
      }
    }

    function updateHeroStats() {
      const postsStat = document.querySelector('[data-blog-stat="posts"]');
      const seriesStat = document.querySelector('[data-blog-stat="series"]');
      const catStat = document.querySelector('[data-blog-stat="categories"]');
      if (postsStat) postsStat.textContent = String(langPosts.length);
      if (seriesStat) seriesStat.textContent = String(activeSeries.length);
      if (catStat) catStat.textContent = String(activeCategories.length);
    }

    function getFilteredPosts() {
      const normQuery = normalizeText(state.query.trim());

      const filtered = langPosts.filter((post) => {
        if (state.category && post.category !== state.category) return false;
        if (state.series && post.series !== state.series) return false;
        if (state.type && post.type !== state.type) return false;
        if (state.tag && !(post.tags || []).includes(state.tag)) return false;

        if (normQuery) {
          const catObj = categoryMap.get(post.category);
          const serObj = post.series ? seriesMap.get(post.series) : null;
          const haystack = normalizeText([
            post.tr.title,
            post.tr.description,
            catObj ? catObj.label[lang] : "",
            serObj ? serObj.title[lang] : "",
            (post.tags || []).join(" "),
            post.date
          ].join(" "));
          if (!haystack.includes(normQuery)) return false;
        }
        return true;
      });

      filtered.sort((a, b) => (
        state.sort === "oldest" ? compareChronological(a, b) : compareChronological(b, a)
      ));

      return filtered;
    }

    function renderSeriesStrip() {
      if (!seriesSection) return;
      if (activeSeries.length === 0) {
        seriesSection.hidden = true;
        seriesSection.innerHTML = "";
        return;
      }

      seriesSection.hidden = false;
      const cardsHtml = activeSeries.map((ser) => {
        const isActive = state.series === ser.id;
        return `
          <button
            type="button"
            class="blog-series-card"
            data-category="${escapeHtml(ser.category || "tecnologia-sociedade")}"
            data-series-btn="${escapeHtml(ser.id)}"
            aria-pressed="${isActive ? "true" : "false"}">
            <div class="blog-series-top">
              <span class="blog-series-label">${escapeHtml(t.seriesBadge)} · ${escapeHtml(ser.period || "")}</span>
              <span class="blog-series-count">${escapeHtml(t.seriesCountLabel(ser._langCount))}</span>
            </div>
            <h3 class="blog-series-title">${escapeHtml(ser.title[lang])}</h3>
            <p class="blog-series-desc">${escapeHtml(ser.description[lang])}</p>
          </button>
        `;
      }).join("");

      seriesSection.innerHTML = `
        <div class="blog-section-header">
          <h2 class="blog-section-title">${escapeHtml(t.seriesHeading)}</h2>
        </div>
        <div class="blog-series-grid">${cardsHtml}</div>
      `;

      seriesSection.querySelectorAll("[data-series-btn]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.getAttribute("data-series-btn");
          if (state.series === id) {
            state.series = "";
            if (!state.manualSort) state.sort = "newest";
          } else {
            state.series = id;
            state.category = "";
            state.tag = "";
            if (!state.manualSort) state.sort = "oldest";
          }
          renderAll({ scrollToToolbar: Boolean(state.series) });
        });
      });
    }

    function renderToolbar() {
      const countsByCat = new Map();
      langPosts.forEach((p) => {
        countsByCat.set(p.category, (countsByCat.get(p.category) || 0) + 1);
      });

      const allChip = `
        <button
          type="button"
          class="blog-chip"
          data-cat-btn=""
          aria-pressed="${state.category === "" ? "true" : "false"}">
          <span>${escapeHtml(t.allCategories)}</span>
          <span class="blog-chip-count">${langPosts.length}</span>
        </button>
      `;

      const catChips = activeCategories.map((cat) => {
        const count = countsByCat.get(cat.id) || 0;
        const isPressed = state.category === cat.id;
        return `
          <button
            type="button"
            class="blog-chip"
            data-category="${escapeHtml(cat.id)}"
            data-cat-btn="${escapeHtml(cat.id)}"
            aria-pressed="${isPressed ? "true" : "false"}">
            <span>${escapeHtml(cat.label[lang])}</span>
            <span class="blog-chip-count">${count}</span>
          </button>
        `;
      }).join("");

      const typeSelectHtml = hasResearch ? `
        <label class="blog-sr-only" for="blog-type-select">${escapeHtml(t.typeFilterLabel)}</label>
        <select id="blog-type-select" class="blog-select" aria-label="${escapeHtml(t.typeFilterLabel)}">
          <option value=""${state.type === "" ? " selected" : ""}>${escapeHtml(t.typeAll)}</option>
          <option value="essay"${state.type === "essay" ? " selected" : ""}>${escapeHtml(t.typeEssay)}</option>
          <option value="research"${state.type === "research" ? " selected" : ""}>${escapeHtml(t.typeResearch)}</option>
        </select>
      ` : "";

      toolbarEl.innerHTML = `
        <div class="blog-toolbar-row">
          <div class="blog-filter-group" role="group" aria-label="${escapeHtml(t.allCategories)}">
            ${allChip}
            ${catChips}
          </div>
        </div>
        <div class="blog-toolbar-row">
          <div class="blog-search-wrap">
            <label class="blog-sr-only" for="blog-search-input">${escapeHtml(t.searchLabel)}</label>
            <svg class="blog-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <circle cx="11" cy="11" r="7"></circle>
              <line x1="20" y1="20" x2="16.2" y2="16.2"></line>
            </svg>
            <input
              id="blog-search-input"
              class="blog-search-input"
              type="search"
              placeholder="${escapeHtml(t.searchPlaceholder)}"
              value="${escapeHtml(state.query)}"
              autocomplete="off" />
            <button
              type="button"
              id="blog-search-clear"
              class="blog-search-clear"
              aria-label="${escapeHtml(t.clearSearch)}"
              ${state.query ? "" : "hidden"}>&times;</button>
          </div>
          <div class="blog-controls-right">
            ${typeSelectHtml}
            <label class="blog-sr-only" for="blog-sort-select">${escapeHtml(t.sortLabel)}</label>
            <select id="blog-sort-select" class="blog-select" aria-label="${escapeHtml(t.sortLabel)}">
              <option value="newest"${state.sort === "newest" ? " selected" : ""}>${escapeHtml(t.sortNewest)}</option>
              <option value="oldest"${state.sort === "oldest" ? " selected" : ""}>${escapeHtml(t.sortOldest)}</option>
            </select>
          </div>
        </div>
        <div class="blog-status-bar">
          <span id="blog-results-count" aria-live="polite"></span>
          <div id="blog-active-filters" class="blog-active-filters"></div>
        </div>
      `;

      toolbarEl.querySelectorAll("[data-cat-btn]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const val = btn.getAttribute("data-cat-btn");
          state.category = val === state.category && val !== "" ? "" : val;
          renderAll();
        });
      });

      const searchInput = document.getElementById("blog-search-input");
      const clearBtn = document.getElementById("blog-search-clear");
      let debounceTimer = null;

      if (searchInput) {
        searchInput.addEventListener("input", () => {
          state.query = searchInput.value;
          if (clearBtn) clearBtn.hidden = !state.query;
          clearTimeout(debounceTimer);
          debounceTimer = setTimeout(() => {
            syncUrl();
            renderGridAndStatus();
          }, 120);
        });
      }

      if (clearBtn && searchInput) {
        clearBtn.addEventListener("click", () => {
          state.query = "";
          searchInput.value = "";
          clearBtn.hidden = true;
          syncUrl();
          renderGridAndStatus();
          searchInput.focus();
        });
      }

      const typeSelect = document.getElementById("blog-type-select");
      if (typeSelect) {
        typeSelect.addEventListener("change", () => {
          state.type = typeSelect.value;
          renderAll();
        });
      }

      const sortSelect = document.getElementById("blog-sort-select");
      if (sortSelect) {
        sortSelect.addEventListener("change", () => {
          state.sort = sortSelect.value;
          state.manualSort = true;
          syncUrl();
          renderGridAndStatus();
        });
      }
    }

    function renderGridAndStatus() {
      const filtered = getFilteredPosts();
      const countEl = document.getElementById("blog-results-count");
      const activeFiltersEl = document.getElementById("blog-active-filters");

      if (countEl) {
        countEl.textContent = t.resultsCount(filtered.length, langPosts.length);
      }

      const hasAnyFilter = Boolean(
        state.category || state.series || state.tag || state.type || state.query.trim()
      );

      if (activeFiltersEl) {
        const pills = [];
        if (state.series) {
          const serObj = seriesMap.get(state.series);
          const serName = serObj ? serObj.title[lang] : state.series;
          pills.push(`
            <button type="button" class="blog-active-pill" data-clear="series" aria-label="${escapeHtml(t.removeFilter)}: ${escapeHtml(serName)}">
              ${escapeHtml(t.activeSeriesPrefix)}: ${escapeHtml(serName)} <span aria-hidden="true">&times;</span>
            </button>
          `);
        }
        if (state.tag) {
          pills.push(`
            <button type="button" class="blog-active-pill" data-clear="tag" aria-label="${escapeHtml(t.removeFilter)}: #${escapeHtml(state.tag)}">
              ${escapeHtml(t.activeTagPrefix)}: #${escapeHtml(state.tag)} <span aria-hidden="true">&times;</span>
            </button>
          `);
        }
        if (hasAnyFilter) {
          pills.push(`
            <button type="button" class="blog-reset-btn" data-clear="all">${escapeHtml(t.clearFilters)}</button>
          `);
        }
        activeFiltersEl.innerHTML = pills.join("");

        activeFiltersEl.querySelectorAll("[data-clear]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const target = btn.getAttribute("data-clear");
            if (target === "series") {
              state.series = "";
              if (!state.manualSort) state.sort = "newest";
            } else if (target === "tag") {
              state.tag = "";
            } else if (target === "all") {
              resetAllFilters();
              return;
            }
            renderAll();
          });
        });
      }

      if (filtered.length === 0) {
        gridEl.innerHTML = `
          <div class="blog-state-box">
            <h2>${escapeHtml(t.emptyTitle)}</h2>
            <p>${escapeHtml(t.emptyDesc)}</p>
            <button type="button" class="blog-btn-primary" id="blog-empty-reset">${escapeHtml(t.clearFilters)}</button>
          </div>
        `;
        const resetBtn = document.getElementById("blog-empty-reset");
        if (resetBtn) resetBtn.addEventListener("click", resetAllFilters);
        return;
      }

      const cardsHtml = filtered.map((post) => {
        const catObj = categoryMap.get(post.category);
        const catLabel = catObj ? catObj.label[lang] : post.category;
        const serObj = post.series ? seriesMap.get(post.series) : null;
        const altTr = post.translations[altLang];
        const postUrl = post.tr.path || post.tr.url;

        const mediaHtml = post.image && post.image.url ? `
          <div class="blog-card-media">
            <img
              src="${escapeHtml(post.image.url)}"
              width="${escapeHtml(post.image.width || 1280)}"
              height="${escapeHtml(post.image.height || 720)}"
              alt="${escapeHtml((post.image.alt && post.image.alt[lang]) || post.tr.title)}"
              loading="lazy"
              decoding="async" />
          </div>
        ` : "";

        const featuredHtml = (!hasAnyFilter && post.featured)
          ? `<span class="blog-featured-pill">${escapeHtml(t.featuredBadge)}</span>`
          : "";

        const typeBadgeHtml = post.type === "research"
          ? `<span class="blog-type-pill">${escapeHtml(t.researchBadge)}</span>`
          : "";

        const contextItems = [];
        if (serObj) {
          const temporalOrder = seriesRankMap.get(post.id);
          const partTxt = serObj.totalPlanned
            ? t.seriesPartLabel(temporalOrder, serObj.totalPlanned)
            : "";
          const labelTxt = partTxt ? `${serObj.title[lang]} · ${partTxt}` : serObj.title[lang];
          contextItems.push(`
            <button type="button" class="blog-series-tag" data-card-series="${escapeHtml(serObj.id)}">
              ${escapeHtml(labelTxt)}
            </button>
          `);
        }
        (post.formats || []).forEach((fmt) => {
          const fmtObj = payload.formats && payload.formats[fmt];
          const fmtLabel = fmtObj ? fmtObj[lang] : fmt;
          contextItems.push(`<span class="blog-format-tag">${escapeHtml(fmtLabel)}</span>`);
        });
        const contextHtml = contextItems.length
          ? `<div class="blog-card-context">${contextItems.join("")}</div>`
          : "";

        const shownTags = (post.tags || []).slice(0, 3);
        const tagsHtml = shownTags.length ? `
          <div class="blog-card-tags">
            ${shownTags.map((tag) => `
              <button type="button" class="blog-tag-btn" data-card-tag="${escapeHtml(tag)}">#${escapeHtml(tag)}</button>
            `).join("")}
          </div>
        ` : "";

        const altLangHtml = altTr ? `
          <a class="blog-alt-lang" href="${escapeHtml(altTr.path || altTr.url)}" title="${escapeHtml(t.altLangTitle)}" aria-label="${escapeHtml(t.altLangTitle)}">
            ${escapeHtml(t.altLangLabel)}
          </a>
        ` : "";

        return `
          <article class="blog-card" data-category="${escapeHtml(post.category)}">
            ${mediaHtml}
            <div class="blog-card-body">
              <div class="blog-card-meta">
                <div class="blog-card-badges">
                  <button type="button" class="blog-cat-pill" data-card-cat="${escapeHtml(post.category)}">${escapeHtml(catLabel)}</button>
                  ${typeBadgeHtml}
                  ${featuredHtml}
                </div>
                <time class="blog-card-date" datetime="${escapeHtml(post.date)}">${escapeHtml(formatIsoDate(post.date, t))}</time>
              </div>
              <h2 class="blog-card-title">
                <a href="${escapeHtml(postUrl)}">${escapeHtml(post.tr.title)}</a>
              </h2>
              <p class="blog-card-desc">${escapeHtml(post.tr.description)}</p>
              ${contextHtml}
              ${tagsHtml}
              <div class="blog-card-footer">
                <span class="blog-read-cta" aria-hidden="true">${escapeHtml(t.readCta)}</span>
                ${altLangHtml}
              </div>
            </div>
          </article>
        `;
      }).join("");

      gridEl.innerHTML = cardsHtml;

      gridEl.querySelectorAll("[data-card-cat]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.category = btn.getAttribute("data-card-cat");
          renderAll({ scrollToToolbar: true });
        });
      });

      gridEl.querySelectorAll("[data-card-series]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.series = btn.getAttribute("data-card-series");
          state.category = "";
          if (!state.manualSort) state.sort = "oldest";
          renderAll({ scrollToToolbar: true });
        });
      });

      gridEl.querySelectorAll("[data-card-tag]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.tag = btn.getAttribute("data-card-tag");
          renderAll({ scrollToToolbar: true });
        });
      });
    }

    function resetAllFilters() {
      state.category = "";
      state.series = "";
      state.tag = "";
      state.type = "";
      state.query = "";
      state.sort = "newest";
      state.manualSort = false;
      renderAll();
    }

    function renderAll(options) {
      syncUrl();
      renderSeriesStrip();
      renderToolbar();
      renderGridAndStatus();

      if (options && options.scrollToToolbar && toolbarEl) {
        const rect = toolbarEl.getBoundingClientRect();
        if (rect.top < -8) {
          toolbarEl.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    }

    function renderError() {
      gridEl.innerHTML = `
        <div class="blog-state-box">
          <h2>${escapeHtml(t.errorTitle)}</h2>
          <p>${escapeHtml(t.errorDesc)}</p>
          <a class="blog-btn-primary" href="${escapeHtml(rssUrl)}">${escapeHtml(t.rssCta)}</a>
        </div>
      `;
    }

    fetch(jsonUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        payload = data;
        categoryMap = new Map((data.categories || []).map((c) => [c.id, c]));
        seriesMap = new Map((data.series || []).map((s) => [s.id, s]));

        /* Posição temporal (1..N) calculada sobre todo o acervo, preservando a ordem entre idiomas */
        seriesRankMap = new Map();
        const postsBySeries = new Map();
        (data.posts || []).forEach((p) => {
          if (!p.series) return;
          if (!postsBySeries.has(p.series)) postsBySeries.set(p.series, []);
          postsBySeries.get(p.series).push(p);
        });
        postsBySeries.forEach((items) => {
          items.sort(compareChronological);
          items.forEach((p, idx) => seriesRankMap.set(p.id, idx + 1));
        });

        langPosts = (data.posts || [])
          .filter((p) => p.translations && p.translations[lang])
          .map((p) => Object.assign({}, p, { tr: p.translations[lang] }));

        /* Oculta automaticamente categorias sem publicações no idioma atual */
        const usedCategories = new Set(langPosts.map((p) => p.category));
        activeCategories = (data.categories || [])
          .filter((c) => usedCategories.has(c.id))
          .sort((a, b) => (a.order || 99) - (b.order || 99));

        /* Oculta automaticamente séries sem publicações no idioma atual */
        const countsBySeries = new Map();
        langPosts.forEach((p) => {
          if (p.series) countsBySeries.set(p.series, (countsBySeries.get(p.series) || 0) + 1);
        });
        activeSeries = (data.series || [])
          .filter((s) => countsBySeries.has(s.id))
          .sort((a, b) => (a.order || 99) - (b.order || 99))
          .map((s) => Object.assign({}, s, { _langCount: countsBySeries.get(s.id) }));

        hasResearch = langPosts.some((p) => p.type === "research");

        /* Ignora parâmetros de URL que não se aplicam ao idioma atual */
        if (state.category && !usedCategories.has(state.category)) state.category = "";
        if (state.series && !countsBySeries.has(state.series)) {
          state.series = "";
          if (!state.manualSort) state.sort = "newest";
        }
        if (state.type === "research" && !hasResearch) state.type = "";

        updateHeroStats();
        renderAll();
      })
      .catch(() => {
        renderError();
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
