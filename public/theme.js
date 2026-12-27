// Runs before anything is drawn, so the page opens in the saved theme (src/ui/theme/mode.ts keeps it after that).
(function () {
  var theme = 'system';
  try {
    theme = JSON.parse(localStorage.getItem('botany.settings')).state.theme || theme;
  } catch {}
  var dark = theme === 'dark' || (theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
})();
