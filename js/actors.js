(function () {
  "use strict";

  var yearEl = document.getElementById("footer-year");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  var payload = window.HV_ACTORS || { actors: [] };
  var allActors = Array.isArray(payload.actors) ? payload.actors.slice() : [];

  var byKey = Object.create(null);
  for (var i = 0; i < allActors.length; i++) {
    if (allActors[i] && allActors[i].key) {
      byKey[allActors[i].key] = allActors[i];
    }
  }

  var state = {
    query: "",
    category: "",
    bundle: ""
  };

  var searchInput = document.getElementById("search-input");
  var bundleSelect = document.getElementById("bundle-select");
  var categoryPills = document.getElementById("category-pills");
  var resultCount = document.getElementById("result-count");
  var actorsContainer = document.getElementById("actors-container");
  var emptyAlert = document.getElementById("actors-empty");
  var clearBtn = document.getElementById("clear-filters-btn");

  var modalEl = document.getElementById("actorModal");
  var modalTitle = document.getElementById("modalActorName");
  var modalClassLine = document.getElementById("modalClassLine");
  var modalBody = document.getElementById("modalBody");
  var bsModal = modalEl && window.bootstrap ? new window.bootstrap.Modal(modalEl) : null;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text !== undefined && text !== null) {
      node.textContent = String(text);
    }
    return node;
  }

  function categoryBadgeClass(cat) {
    var c = (cat || "").toLowerCase();
    if (c.indexOf("display") >= 0) return "hv-badge-displays";
    if (c.indexOf("general") >= 0) return "hv-badge-general";
    if (c.indexOf("pickup") >= 0) return "hv-badge-pickups";
    if (c.indexOf("objective") >= 0) return "hv-badge-objectives";
    if (c.indexOf("trigger") >= 0) return "hv-badge-triggers";
    if (c.indexOf("vehicle") >= 0) return "hv-badge-vehicles";
    if (c.indexOf("navigation") >= 0) return "hv-badge-navigation";
    return "text-bg-secondary";
  }

  function initUrlState() {
    var params = new URLSearchParams(window.location.search);
    var q = params.get("q");
    var cat = params.get("cat");
    var bundle = params.get("bundle");
    if (q) {
      state.query = q;
      searchInput.value = q;
    }
    if (cat) {
      state.category = cat;
    }
    if (bundle) {
      state.bundle = bundle;
    }
  }

  function buildFilterOptions() {
    var catCounts = Object.create(null);
    var bundleSet = Object.create(null);

    for (var i = 0; i < allActors.length; i++) {
      var a = allActors[i];
      var cat = a.category || "Other";
      catCounts[cat] = (catCounts[cat] || 0) + 1;
      if (Array.isArray(a.bundles)) {
        for (var j = 0; j < a.bundles.length; j++) {
          if (a.bundles[j]) {
            bundleSet[a.bundles[j]] = true;
          }
        }
      }
    }

    var bundles = Object.keys(bundleSet).sort(function (a, b) {
      return a.localeCompare(b);
    });
    for (var b = 0; b < bundles.length; b++) {
      var opt = el("option", "", bundles[b]);
      opt.value = bundles[b];
      bundleSelect.appendChild(opt);
    }
    if (state.bundle) {
      bundleSelect.value = state.bundle;
    }

    var categories = Object.keys(catCounts).sort(function (a, b) {
      return a.localeCompare(b);
    });

    function addPill(label, value, count) {
      var btn = el("button", "btn btn-sm btn-outline-secondary hv-cat-pill", label + " (" + count + ")");
      btn.type = "button";
      btn.dataset.category = value;
      if (state.category === value) {
        btn.classList.add("active");
      }
      btn.addEventListener("click", function () {
        state.category = value;
        syncCategoryPills();
        render();
      });
      categoryPills.appendChild(btn);
    }

    addPill("All", "", allActors.length);
    for (var c = 0; c < categories.length; c++) {
      addPill(categories[c], categories[c], catCounts[categories[c]]);
    }
  }

  function syncCategoryPills() {
    var buttons = categoryPills.querySelectorAll("button");
    for (var i = 0; i < buttons.length; i++) {
      var val = buttons[i].dataset.category || "";
      if (val === state.category) {
        buttons[i].classList.add("active");
      } else {
        buttons[i].classList.remove("active");
      }
    }
  }

  function matches(actor) {
    if (state.category && (actor.category || "") !== state.category) {
      return false;
    }
    if (state.bundle) {
      var bundles = Array.isArray(actor.bundles) ? actor.bundles : [];
      if (bundles.indexOf(state.bundle) < 0) {
        return false;
      }
    }
    if (state.query) {
      var q = state.query.trim().toLowerCase();
      if (q) {
        var hay = [
          actor.actorName || "",
          actor.className || "",
          actor.package || "",
          actor.summary || ""
        ].join(" ").toLowerCase();
        if (hay.indexOf(q) < 0) {
          return false;
        }
      }
    }
    return true;
  }

  function createActorCard(actor) {
    var col = el("div", "col");
    var card = el("div", "card h-100 hv-card");
    var body = el("div", "card-body d-flex flex-column");

    var topRow = el("div", "d-flex justify-content-between align-items-start gap-2 mb-1");
    var title = el("h3", "h6 card-title fw-semibold mb-0", actor.actorName || actor.className || "Actor");
    var badge = el("span", "badge flex-shrink-0 " + categoryBadgeClass(actor.category), actor.category || "Other");
    topRow.appendChild(title);
    topRow.appendChild(badge);
    body.appendChild(topRow);

    var pkgClass = (actor.package ? actor.package + "." : "") + (actor.className || "");
    body.appendChild(el("div", "hv-mono text-body-secondary mb-2", pkgClass));

    var summary = el("p", "card-text small text-body-secondary flex-grow-1", actor.summary || "");
    body.appendChild(summary);

    var footer = el("div", "mt-2");
    var btn = el("button", "btn btn-sm btn-outline-info", "Details");
    btn.type = "button";
    btn.addEventListener("click", function () {
      openActorModal(actor, true);
    });
    footer.appendChild(btn);
    body.appendChild(footer);

    card.appendChild(body);
    col.appendChild(card);
    return col;
  }

  function render() {
    var filtered = [];
    for (var i = 0; i < allActors.length; i++) {
      if (matches(allActors[i])) {
        filtered.push(allActors[i]);
      }
    }

    resultCount.textContent = "Showing " + filtered.length + " of " + allActors.length;

    while (actorsContainer.firstChild) {
      actorsContainer.removeChild(actorsContainer.firstChild);
    }

    if (filtered.length === 0) {
      emptyAlert.classList.remove("d-none");
      return;
    }
    emptyAlert.classList.add("d-none");

    var groups = Object.create(null);
    for (var j = 0; j < filtered.length; j++) {
      var cat = filtered[j].category || "Other";
      if (!groups[cat]) {
        groups[cat] = [];
      }
      groups[cat].push(filtered[j]);
    }

    var groupNames = Object.keys(groups).sort(function (a, b) {
      return a.localeCompare(b);
    });

    for (var g = 0; g < groupNames.length; g++) {
      var name = groupNames[g];
      var items = groups[name].slice().sort(function (a, b) {
        return (a.actorName || a.className || "").localeCompare(b.actorName || b.className || "");
      });

      var section = el("section", "mb-5");
      var heading = el("h2", "h5 hv-section-title mb-3");
      heading.appendChild(document.createTextNode(name + " "));
      heading.appendChild(el("span", "badge text-bg-secondary ms-1", String(items.length)));
      section.appendChild(heading);

      var grid = el("div", "row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3");
      for (var k = 0; k < items.length; k++) {
        grid.appendChild(createActorCard(items[k]));
      }
      section.appendChild(grid);
      actorsContainer.appendChild(section);
    }
  }

  function appendListSection(parent, title, items, ordered) {
    if (!Array.isArray(items) || items.length === 0) {
      return;
    }
    parent.appendChild(el("h3", "h6 fw-semibold mt-3 mb-2", title));
    var list = el(ordered ? "ol" : "ul", "small ps-3 mb-2");
    for (var i = 0; i < items.length; i++) {
      list.appendChild(el("li", "mb-1", items[i]));
    }
    parent.appendChild(list);
  }

  function openActorModal(actor, updateHash) {
    if (!actor || !bsModal) {
      return;
    }

    modalTitle.textContent = actor.actorName || actor.className || "Actor";
    var pkgClass = (actor.package ? actor.package + "." : "") + (actor.className || "");
    var meta = pkgClass;
    if (actor.extends) {
      meta += "  (extends " + actor.extends + ")";
    }
    modalClassLine.textContent = meta;

    while (modalBody.firstChild) {
      modalBody.removeChild(modalBody.firstChild);
    }

    if (actor.summary) {
      modalBody.appendChild(el("p", "mb-2", actor.summary));
    }

    if (actor.hierarchy) {
      var hLine = el("div", "hv-mono text-body-secondary mb-3", actor.hierarchy);
      modalBody.appendChild(hLine);
    }

    if (Array.isArray(actor.bundles) && actor.bundles.length > 0) {
      var bWrap = el("div", "d-flex flex-wrap gap-1 mb-3");
      for (var b = 0; b < actor.bundles.length; b++) {
        bWrap.appendChild(el("span", "badge text-bg-secondary", actor.bundles[b]));
      }
      modalBody.appendChild(bWrap);
    }

    appendListSection(modalBody, "Features", actor.features, false);
    appendListSection(modalBody, "How to use", actor.howToUse, true);
    appendListSection(modalBody, "Notes", actor.notes, false);

    if (Array.isArray(actor.properties) && actor.properties.length > 0) {
      modalBody.appendChild(el("h3", "h6 fw-semibold mt-3 mb-2", "Properties"));
      var tableWrap = el("div", "table-responsive");
      var table = el("table", "table table-sm table-striped align-middle mb-2");
      var thead = el("thead");
      var trHead = el("tr");
      trHead.appendChild(el("th", "", "Name"));
      trHead.appendChild(el("th", "", "Type"));
      trHead.appendChild(el("th", "", "Default"));
      trHead.appendChild(el("th", "", "Description"));
      thead.appendChild(trHead);
      table.appendChild(thead);

      var tbody = el("tbody");
      for (var p = 0; p < actor.properties.length; p++) {
        var prop = actor.properties[p];
        var tr = el("tr");
        tr.appendChild(el("td", "hv-mono", prop.name || ""));
        tr.appendChild(el("td", "hv-mono text-body-secondary", prop.type || ""));
        tr.appendChild(el("td", "hv-mono", prop.default || ""));
        tr.appendChild(el("td", "small", prop.description || ""));
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
      tableWrap.appendChild(table);
      modalBody.appendChild(tableWrap);
    }

    if (Array.isArray(actor.relatedClasses) && actor.relatedClasses.length > 0) {
      modalBody.appendChild(el("h3", "h6 fw-semibold mt-3 mb-2", "Related actors"));
      var relWrap = el("div", "d-flex flex-wrap gap-2");
      for (var r = 0; r < actor.relatedClasses.length; r++) {
        (function (relKey) {
          var target = byKey[relKey];
          if (target) {
            var link = el("button", "btn btn-sm btn-outline-info hv-mono", target.actorName || relKey);
            link.type = "button";
            link.title = relKey;
            link.addEventListener("click", function () {
              openActorModal(target, true);
            });
            relWrap.appendChild(link);
          } else {
            relWrap.appendChild(el("span", "badge text-bg-dark border hv-mono", relKey));
          }
        })(actor.relatedClasses[r]);
      }
      modalBody.appendChild(relWrap);
    }

    if (updateHash && actor.key) {
      try {
        history.replaceState(null, "", "#" + encodeURIComponent(actor.key));
      } catch (e) {
        window.location.hash = actor.key;
      }
    }

    bsModal.show();
  }

  function openFromHash() {
    var h = (window.location.hash || "").replace(/^#/, "");
    if (!h) {
      return;
    }
    var key = decodeURIComponent(h);
    if (byKey[key]) {
      openActorModal(byKey[key], false);
    }
  }

  if (modalEl) {
    modalEl.addEventListener("hidden.bs.modal", function () {
      if (window.location.hash) {
        try {
          history.replaceState(null, "", window.location.pathname + window.location.search);
        } catch (e) {
          // ignore
        }
      }
    });
  }

  searchInput.addEventListener("input", function () {
    state.query = searchInput.value;
    render();
  });

  bundleSelect.addEventListener("change", function () {
    state.bundle = bundleSelect.value;
    render();
  });

  clearBtn.addEventListener("click", function () {
    state.query = "";
    state.category = "";
    state.bundle = "";
    searchInput.value = "";
    bundleSelect.value = "";
    syncCategoryPills();
    render();
  });

  window.addEventListener("hashchange", openFromHash);

  initUrlState();
  buildFilterOptions();
  render();
  openFromHash();
})();
