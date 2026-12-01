(function () {
  function getUrlTag() {
    var params = new URLSearchParams(window.location.search);
    return params.get("tag") || "all";
  }

  function setUrlTag(tag) {
    var params = new URLSearchParams(window.location.search);
    if (!tag || tag === "all") {
      params.delete("tag");
    } else {
      params.set("tag", tag);
    }

    var query = params.toString();
    var nextUrl = window.location.pathname + (query ? "?" + query : "") + window.location.hash;
    window.history.replaceState(null, "", nextUrl);
  }

  function slugify(text) {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^\w\u4e00-\u9fa5\-\s]/g, "")
      .replace(/\s+/g, "-");
  }

  function scheduleFrame(callback) {
    var frameId = 0;

    return function () {
      if (frameId) {
        return;
      }

      frameId = window.requestAnimationFrame(function () {
        frameId = 0;
        callback();
      });
    };
  }

  function initHomeFilters() {
    var filterRoot = document.querySelector("[data-filter-root]");
    var homeRoot = document.querySelector("[data-home-root]");
    if (!filterRoot || !homeRoot) {
      return;
    }

    var controls = Array.prototype.slice.call(filterRoot.querySelectorAll("[data-filter-control]"));
    var cards = Array.prototype.slice.call(homeRoot.querySelectorAll("[data-doc-card]"));
    var directoryItems = Array.prototype.slice.call(homeRoot.querySelectorAll("[data-directory-item]"));
    var label = filterRoot.querySelector("[data-filter-label]");
    var emptyState = homeRoot.querySelector("[data-empty-state]");

    function applyFilter(tag) {
      var activeTag = tag || "all";
      var visibleCount = 0;

      controls.forEach(function (control) {
        control.classList.toggle("is-active", control.getAttribute("data-filter-control") === activeTag);
      });

      cards.forEach(function (card) {
        var tags = (card.getAttribute("data-card-tags") || "").split("|").filter(Boolean);
        var visible = activeTag === "all" || tags.indexOf(activeTag) !== -1;
        card.hidden = !visible;
        if (visible) {
          visibleCount += 1;
        }
      });

      directoryItems.forEach(function (item) {
        var tags = (item.getAttribute("data-card-tags") || "").split("|").filter(Boolean);
        item.hidden = !(activeTag === "all" || tags.indexOf(activeTag) !== -1);
      });

      if (label) {
        label.textContent = "当前：" + (activeTag === "all" ? "全部" : activeTag);
      }

      if (emptyState) {
        emptyState.hidden = visibleCount !== 0;
      }

      setUrlTag(activeTag);
    }

    filterRoot.addEventListener("click", function (event) {
      var control = event.target.closest("[data-filter-control]");
      if (!control) {
        return;
      }
      applyFilter(control.getAttribute("data-filter-control"));
    });

    homeRoot.addEventListener("click", function (event) {
      var tagButton = event.target.closest("[data-filter-tag]");
      if (!tagButton) {
        return;
      }
      event.preventDefault();
      applyFilter(tagButton.getAttribute("data-filter-tag"));
    });

    applyFilter(getUrlTag());
  }

  function initToc() {
    var tocRoot = document.querySelector("[data-doc-toc-root]");
    if (!tocRoot) {
      return;
    }

    var content = tocRoot.querySelector("[data-doc-content]");
    var tocList = tocRoot.querySelector("[data-toc-list]");
    var mobileTrigger = tocRoot.querySelector("[data-mobile-toc-trigger]");
    if (!content || !tocList) {
      return;
    }

    var headings = Array.prototype.slice.call(content.querySelectorAll("h2, h3"));
    if (!headings.length) {
      if (mobileTrigger) {
        mobileTrigger.hidden = true;
        mobileTrigger.setAttribute("aria-expanded", "false");
      }
      var mobilePanel = tocRoot.querySelector(".doc-page-toc");
      if (mobilePanel) {
        mobilePanel.setAttribute("aria-hidden", "true");
      }
      tocRoot.classList.remove("is-mobile-toc-open");
      return;
    }

    if (mobileTrigger) {
      mobileTrigger.hidden = false;
    }

    function keepActiveLinkVisible(activeLink) {
      if (!activeLink) {
        return;
      }

      var containerRect = tocList.getBoundingClientRect();
      var linkRect = activeLink.getBoundingClientRect();
      var offsetTop = linkRect.top - containerRect.top;
      var offsetBottom = linkRect.bottom - containerRect.bottom;

      if (offsetTop < 8 || offsetBottom > -8) {
        var targetTop = activeLink.offsetTop - tocList.clientHeight * 0.38;
        tocList.scrollTo({
          top: Math.max(0, targetTop),
          behavior: "smooth",
        });
      }
    }

    var usedIds = Object.create(null);

    var links = headings.map(function (heading, index) {
      if (!heading.id) {
        var baseId = slugify(heading.textContent) || "section-" + (index + 1);
        var count = (usedIds[baseId] || 0) + 1;
        usedIds[baseId] = count;
        heading.id = count === 1 ? baseId : baseId + "-" + count;
      }

      var link = document.createElement("a");
      link.href = "#" + encodeURIComponent(heading.id);
      link.textContent = heading.textContent;
      if (heading.tagName.toLowerCase() === "h3") {
        link.classList.add("lv3");
      }
      tocList.appendChild(link);
      return link;
    });

    tocList.querySelectorAll(".doc-toc-empty").forEach(function (node) {
      node.remove();
    });

    tocRoot.addEventListener("click", function (event) {
      if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }

      var link = event.target.closest("a");
      var heading = headings[links.indexOf(link)];
      if (!heading) {
        return;
      }

      event.preventDefault();
      window.history.replaceState(window.history.state, "", link.href);
      if (!heading.hasAttribute("tabindex")) {
        heading.tabIndex = -1;
      }
      heading.focus({ preventScroll: true });
      heading.scrollIntoView();
    });

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) {
            return;
          }

          var activeLink = null;
          links.forEach(function (link, index) {
            var isActive = headings[index] === entry.target;
            link.classList.toggle("is-active", isActive);
            if (isActive) {
              activeLink = link;
            }
          });

          keepActiveLinkVisible(activeLink);
        });
      },
      {
        rootMargin: "-20% 0px -65% 0px",
        threshold: 1,
      }
    );

    headings.forEach(function (heading) {
      observer.observe(heading);
    });
  }

  function initHomeDirectoryTracking() {
    var homeRoot = document.querySelector("[data-home-directory-root]");
    if (!homeRoot) {
      return;
    }

    var cards = Array.prototype.slice.call(homeRoot.querySelectorAll("[data-doc-card]"));
    var links = Array.prototype.slice.call(homeRoot.querySelectorAll("[data-directory-item]"));
    if (!cards.length || !links.length) {
      return;
    }

    function setActive(id) {
      links.forEach(function (link) {
        link.classList.toggle("is-active", link.getAttribute("href") === "#" + id);
      });
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting && !entry.target.hidden) {
            setActive(entry.target.id);
          }
        });
      },
      { rootMargin: "-20% 0px -65% 0px", threshold: 0 }
    );

    cards.forEach(function (card) {
      observer.observe(card);
    });

    var firstVisible = cards.find(function (card) {
      return !card.hidden;
    });
    if (firstVisible) {
      setActive(firstVisible.id);
    }
  }

  function initMobileTocDrawer() {
    initMobileDrawerGroup({
      rootSelector: "[data-doc-toc-root]",
      triggerSelector: "[data-mobile-toc-trigger]",
      maskSelector: "[data-mobile-toc-mask]",
      closeSelector: "[data-mobile-toc-close]",
      panelSelector: ".doc-page-toc",
      listSelector: "[data-toc-list]",
    });
  }

  function initMobileDirectoryDrawer() {
    initMobileDrawerGroup({
      rootSelector: "[data-home-directory-root]",
      triggerSelector: "[data-mobile-directory-trigger]",
      maskSelector: "[data-mobile-directory-mask]",
      closeSelector: "[data-mobile-directory-close]",
      panelSelector: ".doc-directory",
      listSelector: "[data-directory-list]",
      requireVisibleItems: true,
    });
  }

  function syncMobileBodyLock() {
    var hasOpen =
      document.querySelector("[data-doc-toc-root].is-mobile-toc-open") !== null ||
      document.querySelector("[data-home-directory-root].is-mobile-toc-open") !== null;
    document.body.classList.toggle("is-mobile-toc-open", hasOpen);
  }

  function initMobileDrawerGroup(options) {
    var roots = Array.prototype.slice.call(document.querySelectorAll(options.rootSelector));
    if (!roots.length) {
      return;
    }

    var mobileQuery = window.matchMedia("(max-width: 980px)");

    roots.forEach(function (root) {
      var trigger = root.querySelector(options.triggerSelector);
      var mask = root.querySelector(options.maskSelector);
      var closeBtn = root.querySelector(options.closeSelector);
      var panel = root.querySelector(options.panelSelector);
      var list = root.querySelector(options.listSelector);

      if (!trigger || !mask || !panel || (options.requireVisibleItems && !list)) {
        return;
      }

      function hasVisibleItems() {
        return !options.requireVisibleItems || (list && list.querySelector("a:not([hidden])") !== null);
      }

      function setOpen(open) {
        var shouldOpen = Boolean(open && mobileQuery.matches && !trigger.hidden && hasVisibleItems());
        root.classList.toggle("is-mobile-toc-open", shouldOpen);
        syncMobileBodyLock();
        trigger.setAttribute("aria-expanded", shouldOpen ? "true" : "false");
        panel.setAttribute("aria-hidden", shouldOpen ? "false" : "true");
        mask.hidden = !shouldOpen;
      }

      function syncTriggerVisibility() {
        if (!options.requireVisibleItems) {
          return;
        }

        trigger.hidden = !hasVisibleItems();
        if (trigger.hidden) {
          setOpen(false);
        }
      }

      trigger.addEventListener("click", function () {
        setOpen(true);
      });

      mask.addEventListener("click", function () {
        setOpen(false);
      });

      if (closeBtn) {
        closeBtn.addEventListener("click", function () {
          setOpen(false);
        });
      }

      if (list) {
        list.addEventListener("click", function (event) {
          if (event.target.closest("a")) {
            setOpen(false);
          }
        });
      }

      document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
          setOpen(false);
        }
      });

      function syncByViewport() {
        if (!mobileQuery.matches) {
          setOpen(false);
        }
      }

      window.addEventListener("resize", syncByViewport, { passive: true });
      if (mobileQuery.addEventListener) {
        mobileQuery.addEventListener("change", syncByViewport);
      }

      syncTriggerVisibility();
      setOpen(false);
    });
  }

  function initSidebarDocking() {
    var panels = Array.prototype.slice.call(document.querySelectorAll(".doc-directory, .doc-page-toc"));
    if (!panels.length) {
      return;
    }

    var desktopQuery = window.matchMedia("(min-width: 981px)");
    var topOffset = 24;

    function clearDock(panel) {
      panel.classList.remove("is-docked");
      panel.style.removeProperty("--dock-left");
      panel.style.removeProperty("--dock-width");
      panel.style.removeProperty("--dock-top");
    }

    function measurePanel(panel) {
      clearDock(panel);

      var rect = panel.getBoundingClientRect();
      panel.setAttribute("data-dock-start", String(Math.max(0, Math.round(window.scrollY + rect.top - topOffset))));
      panel.style.setProperty("--dock-left", Math.round(rect.left) + "px");
      panel.style.setProperty("--dock-width", Math.round(rect.width) + "px");
      panel.style.setProperty("--dock-top", topOffset + "px");
    }

    function refreshDocking() {
      panels.forEach(function (panel) {
        if (!desktopQuery.matches) {
          clearDock(panel);
          panel.removeAttribute("data-dock-start");
          return;
        }

        measurePanel(panel);
      });

      syncDocking();
    }

    function syncDocking() {
      if (!desktopQuery.matches) {
        panels.forEach(clearDock);
        return;
      }

      panels.forEach(function (panel) {
        var start = Number(panel.getAttribute("data-dock-start") || "0");
        panel.classList.toggle("is-docked", window.scrollY >= start);
      });
    }

    var scheduleRefreshDocking = scheduleFrame(refreshDocking);
    var scheduleSyncDocking = scheduleFrame(syncDocking);

    window.addEventListener("scroll", scheduleSyncDocking, { passive: true });
    window.addEventListener("resize", scheduleRefreshDocking, { passive: true });
    window.addEventListener("load", scheduleRefreshDocking, { once: true });
    if (desktopQuery.addEventListener) {
      desktopQuery.addEventListener("change", refreshDocking);
    }

    refreshDocking();
  }

  function init() {
    initHomeFilters();
    initHomeDirectoryTracking();
    initToc();
    initMobileTocDrawer();
    initMobileDirectoryDrawer();
    initSidebarDocking();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
