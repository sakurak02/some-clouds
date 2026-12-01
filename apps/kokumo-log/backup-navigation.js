// Keep guide links in the requested language, even when browser storage is unavailable.
(() => {
  function followLanguageAnchor() {
    const match = /^#(?:backup|record-storage)-(ja|en)$/.exec(location.hash);
    if (!match) return;
    document.querySelector(`[data-language-button="${match[1]}"]`)?.click();
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }

  document.querySelectorAll("[data-language-button]").forEach(button => {
    button.addEventListener("click", () => {
      if (!/^#(?:backup|record-storage)-(ja|en)$/.test(location.hash)) return;
      const hash = location.hash.replace(/-(ja|en)$/, `-${button.dataset.languageButton}`);
      history.replaceState(history.state, "", hash);
    });
  });
  followLanguageAnchor();
  window.addEventListener("hashchange", followLanguageAnchor);
  window.addEventListener("pageshow", followLanguageAnchor);
})();
