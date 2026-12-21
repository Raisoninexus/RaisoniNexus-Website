// Tiny blocking script: sets the theme before first paint so there is no flash.
(function () {
  try {
    document.documentElement.classList.add('js');
    var t = localStorage.getItem('nx-theme');
    if (!t && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) t = 'dark';
    if (t === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
    if (localStorage.getItem('nx-reduce-motion') === '1') document.documentElement.classList.add('reduce-motion');
  } catch (e) { document.documentElement.classList.add('js'); }
})();
