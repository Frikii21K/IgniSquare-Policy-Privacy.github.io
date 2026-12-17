const THEME_STORAGE_KEY = "selectedTheme";
const LANG_STORAGE_KEY = "selectedLanguage";
const MAX_TRANSLATE_RETRIES = 20;
let translateRetryCount = 0;

function safeStorageGet(key) {
  try {
    return window.localStorage ? window.localStorage.getItem(key) : null;
  } catch (_) {
    return null;
  }
}

function safeStorageSet(key, value) {
  try {
    if (window.localStorage) {
      window.localStorage.setItem(key, value);
    }
  } catch (_) {
    // Ignore storage errors in restricted WebViews
  }
}

function getSystemTheme() {
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getEffectiveTheme() {
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "light" || attr === "dark") return attr;
  return getSystemTheme();
}

function syncMetaThemeColor(theme) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", theme === "dark" ? "#0c111a" : "#f3f5f8");
  }
}

function applyTheme(theme) {
  if (theme === "light" || theme === "dark") {
    document.documentElement.setAttribute("data-theme", theme);
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
  syncMetaThemeColor(getEffectiveTheme());
}

function normalizeSupportedLang(raw) {
  const clean = String(raw || "").trim();
  if (!clean) return "es";
  const lower = clean.toLowerCase();
  if (lower.indexOf("pt") === 0) return "pt-BR";
  const short = lower.slice(0, 2);
  const allowed = ["es", "en", "fr", "de", "it"];
  return allowed.indexOf(short) !== -1 ? short : "en";
}

function getDocumentSourceLang() {
  const htmlLang = (document.documentElement.getAttribute("lang") || "es").toLowerCase();
  if (htmlLang.indexOf("pt") === 0) return "pt";
  if (htmlLang.indexOf("en") === 0) return "en";
  return "es";
}

function resolveGoogleComboValue(combo, targetLang) {
  if (!combo || !targetLang) return targetLang;
  const options = Array.prototype.map.call(combo.options || [], function (o) {
    return o.value;
  });
  if (options.indexOf(targetLang) !== -1) return targetLang;
  if (targetLang.toLowerCase().indexOf("pt") === 0 && options.indexOf("pt") !== -1) {
    return "pt";
  }
  const short = targetLang.slice(0, 2).toLowerCase();
  if (options.indexOf(short) !== -1) return short;
  return targetLang;
}

// Aplicar preferencia guardada de inmediato para evitar parpadeos
applyTheme(safeStorageGet(THEME_STORAGE_KEY));

// Función requerida por Google Translate para inicializar el widget.
window.googleTranslateElementInit = function () {
  const g = window.google;
  if (g && g.translate && g.translate.TranslateElement) {
    window._googleTranslateElement = new g.translate.TranslateElement({
      pageLanguage: getDocumentSourceLang(),
      includedLanguages: "es,en,fr,pt,de,it",
      autoDisplay: false
    }, "google_translate_element");
  }

  translateRetryCount = 0;
  setTimeout(triggerTranslation, 600);
};

function triggerTranslation() {
  const googleCombo = document.querySelector(".goog-te-combo");
  if (!googleCombo) {
    if (translateRetryCount < MAX_TRANSLATE_RETRIES) {
      translateRetryCount += 1;
      setTimeout(triggerTranslation, 500);
    }
    return;
  }

  const savedLang = safeStorageGet(LANG_STORAGE_KEY);
  const targetLang = savedLang
    ? normalizeSupportedLang(savedLang)
    : normalizeSupportedLang(navigator.language || "es");

  const resolvedValue = resolveGoogleComboValue(googleCombo, targetLang);
  const sourceLang = getDocumentSourceLang();
  if (resolvedValue && resolvedValue !== sourceLang) {
    googleCombo.value = resolvedValue;
    googleCombo.dispatchEvent(new Event("change", { bubbles: true }));
  }
}

document.addEventListener("DOMContentLoaded", function () {
  const selectElement = document.getElementById("custom_translate");
  const wrapper = document.getElementById("custom_translate_wrapper");

  const savedLang = safeStorageGet(LANG_STORAGE_KEY);
  if (selectElement && savedLang) {
    selectElement.value = normalizeSupportedLang(savedLang);
  }

  const THEME_LABELS = {
    es: { toLight: "Claro", toDark: "Oscuro", ariaLight: "Cambiar a tema claro", ariaDark: "Cambiar a tema oscuro" },
    en: { toLight: "Light", toDark: "Dark", ariaLight: "Switch to light theme", ariaDark: "Switch to dark theme" },
    fr: { toLight: "Clair", toDark: "Sombre", ariaLight: "Passer au thème clair", ariaDark: "Passer au thème sombre" },
    "pt-BR": { toLight: "Claro", toDark: "Escuro", ariaLight: "Mudar para tema claro", ariaDark: "Mudar para tema escuro" },
    de: { toLight: "Hell", toDark: "Dunkel", ariaLight: "Zum hellen Design wechseln", ariaDark: "Zum dunklen Design wechseln" },
    it: { toLight: "Chiaro", toDark: "Scuro", ariaLight: "Passa al tema chiaro", ariaDark: "Passa al tema scuro" }
  };

  function getActiveLang() {
    if (selectElement && selectElement.value) return normalizeSupportedLang(selectElement.value);
    const stored = safeStorageGet(LANG_STORAGE_KEY);
    if (stored) return normalizeSupportedLang(stored);
    return normalizeSupportedLang(navigator.language || "es");
  }

  const SUN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';
  const MOON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';

  let themeBtn = document.getElementById("theme_toggle");
  if (wrapper && !themeBtn) {
    themeBtn = document.createElement("button");
    themeBtn.id = "theme_toggle";
    themeBtn.type = "button";
    themeBtn.className = "theme-toggle notranslate";

    const iconSlot = document.createElement("span");
    iconSlot.className = "theme-toggle-icon";
    iconSlot.style.display = "inline-flex";
    iconSlot.setAttribute("aria-hidden", "true");

    const textSlot = document.createElement("span");
    textSlot.className = "theme-toggle-label";

    themeBtn.appendChild(iconSlot);
    themeBtn.appendChild(textSlot);
    wrapper.insertBefore(themeBtn, selectElement || wrapper.firstChild);

    function renderThemeButton() {
      const effective = getEffectiveTheme();
      const lang = getActiveLang();
      const dict = THEME_LABELS[lang] || THEME_LABELS.es;
      const isDark = effective === "dark";

      iconSlot.innerHTML = isDark ? SUN_SVG : MOON_SVG;
      textSlot.textContent = isDark ? dict.toLight : dict.toDark;
      const aria = isDark ? dict.ariaLight : dict.ariaDark;
      themeBtn.setAttribute("aria-label", aria);
      themeBtn.setAttribute("title", aria);
      themeBtn.setAttribute("aria-pressed", String(isDark));
    }

    themeBtn.addEventListener("click", function () {
      const next = getEffectiveTheme() === "dark" ? "light" : "dark";
      safeStorageSet(THEME_STORAGE_KEY, next);
      applyTheme(next);
      renderThemeButton();
    });

    if (window.matchMedia) {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      if (mq.addEventListener) {
        mq.addEventListener("change", function () {
          if (!safeStorageGet(THEME_STORAGE_KEY)) {
            syncMetaThemeColor(getEffectiveTheme());
            renderThemeButton();
          }
        });
      }
    }

    renderThemeButton();
    themeBtn._renderThemeButton = renderThemeButton;
  }

  if (selectElement) {
    selectElement.addEventListener("change", function () {
      const rawLang = this.value;
      if (!rawLang) return;
      const lang = normalizeSupportedLang(rawLang);

      safeStorageSet(LANG_STORAGE_KEY, lang);
      if (themeBtn && themeBtn._renderThemeButton) {
        themeBtn._renderThemeButton();
      }

      const googleCombo = document.querySelector(".goog-te-combo");
      if (googleCombo) {
        googleCombo.value = resolveGoogleComboValue(googleCombo, lang);
        googleCombo.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
  }
});
