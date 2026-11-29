(() => {
  const buttons = document.querySelectorAll('[data-language-button]');
  const storageKey = 'huiyu-homepage-language';

  function showLanguage(language) {
    document.body.dataset.language = language;
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en';
    buttons.forEach((button) => {
      const selected = button.dataset.languageButton === language;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
  }

  let language = 'en';
  try {
    if (sessionStorage.getItem(storageKey) === 'zh') language = 'zh';
  } catch {
    // The current page can still switch languages when storage is unavailable.
  }
  showLanguage(language);

  buttons.forEach((button) => {
    button.addEventListener('click', () => {
      language = button.dataset.languageButton;
      showLanguage(language);
      try {
        sessionStorage.setItem(storageKey, language);
      } catch {
        // The language choice still applies to the current page.
      }
    });
  });
})();
