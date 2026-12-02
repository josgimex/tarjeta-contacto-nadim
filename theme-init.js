/* Se ejecuta antes del primer pintado para evitar el parpadeo de tema. */
(function () {
  var dark = true;
  try {
    var saved = localStorage.getItem('gimex_theme');
    dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch (e) {}
  document.documentElement.classList.toggle('dark', dark);
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0B1014' : '#F4F6F8');
})();
