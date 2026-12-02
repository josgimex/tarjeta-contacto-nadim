(function () {
  'use strict';

  /* ---------------------------------------------------------------
   * Datos de identidad. Teléfono, correo, sitio web y redes se leen
   * de los enlaces del HTML (única fuente de verdad).
   * ------------------------------------------------------------- */
  var PROFILE = {
    firstName: 'Nadim',
    lastName: 'Reséndiz',
    jobTitle: 'Director General',
    company: 'Consultoría Gimex'
  };

  var $ = function (id) { return document.getElementById(id); };
  var qrMode = 'vcard'; // 'vcard' | 'url'
  var lastFocus = null;
  var toastTimer;

  function hrefOf(id) { var el = $(id); return el ? el.getAttribute('href') : ''; }
  function contact() {
    return {
      phone: hrefOf('link-phone').replace(/^tel:/, ''),
      email: hrefOf('link-email').replace(/^mailto:/, ''),
      website: hrefOf('link-website'),
      bio: ($('display-bio') || {}).textContent || '',
      socials: [
        ['LinkedIn', hrefOf('link-linkedin')],
        ['Instagram', hrefOf('link-instagram')],
        ['Facebook', hrefOf('link-facebook')],
        ['YouTube', hrefOf('link-youtube')],
        ['TikTok', hrefOf('link-tiktok')]
      ]
    };
  }
  function fullName() { return PROFILE.firstName + ' ' + PROFILE.lastName; }
  function asciiSafe(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E]/g, '');
  }

  /* ---------------------------------------------------------------
   * vCard 3.0 (con escape y plegado de líneas a 75 octetos)
   * ------------------------------------------------------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&');
  }
  function fold(line) {
    var enc = new TextEncoder();
    if (enc.encode(line).length <= 75) return line;
    var out = [], cur = '', bytes = 0;
    for (var ch of line) {
      var b = enc.encode(ch).length;
      if (bytes + b > 75) { out.push(cur); cur = ' '; bytes = 1; }
      cur += ch; bytes += b;
    }
    out.push(cur);
    return out.join('\r\n');
  }
  function buildVCard() {
    var c = contact();
    var lines = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'N:' + esc(PROFILE.lastName) + ';' + esc(PROFILE.firstName) + ';;;',
      'FN:' + esc(fullName()),
      'ORG:' + esc(PROFILE.company),
      'TITLE:' + esc(PROFILE.jobTitle),
      'TEL;TYPE=CELL,VOICE:' + c.phone,
      'EMAIL;TYPE=INTERNET,PREF:' + c.email,
      'URL:' + c.website
    ];
    c.socials.forEach(function (s, i) {
      if (!s[1]) return;
      var g = 'item' + (i + 1);
      lines.push(g + '.URL:' + s[1], g + '.X-ABLabel:' + s[0]);
    });
    lines.push('NOTE:' + esc(c.bio), 'END:VCARD');
    return lines.map(fold).join('\r\n') + '\r\n';
  }
  // vCard mínima en ASCII: menos módulos = QR más grande por módulo = escaneo más fiable
  function buildCompactVCard() {
    var c = contact();
    return [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'N:' + asciiSafe(PROFILE.lastName) + ';' + asciiSafe(PROFILE.firstName) + ';;;',
      'FN:' + asciiSafe(fullName()),
      'ORG:' + asciiSafe(PROFILE.company),
      'TEL;TYPE=CELL:' + c.phone,
      'EMAIL:' + c.email,
      'END:VCARD'
    ].join('\n');
  }

  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500); // Safari cancela si se revoca antes
  }
  function downloadVCard() {
    downloadBlob(new Blob([buildVCard()], { type: 'text/vcard;charset=utf-8' }),
      asciiSafe(fullName()).replace(/\s+/g, '_') + '_Gimex.vcf');
    showToast('Contacto (.vcf) descargado');
  }

  /* ---------------------------------------------------------------
   * QR
   * ------------------------------------------------------------- */
  function pageUrl() {
    if (/^https?:$/.test(location.protocol)) return location.origin + location.pathname;
    return contact().website;
  }
  function qrPayload() { return qrMode === 'vcard' ? buildCompactVCard() : pageUrl(); }
  function generateQR() {
    var box = $('qrcode-container');
    box.textContent = '';
    try {
      var canvas = GimexQR.renderQRCodeCanvas(qrPayload(), { size: 624, darkColor: '#222F38', lightColor: '#FFFFFF' });
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', qrMode === 'vcard' ? 'Código QR con el contacto de Nadim Reséndiz' : 'Código QR con el enlace a la tarjeta digital');
      box.appendChild(canvas);
    } catch (err) {
      console.error('Error generando QR:', err);
      var p = document.createElement('p');
      p.className = 'text-[11px] text-center text-slate-600 px-2';
      p.textContent = 'No se pudo generar el código QR.';
      box.appendChild(p);
    }
  }
  var ACTIVE = 'flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold bg-gimex-orange text-gimex-obsidian transition';
  var IDLE = 'flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold text-slate-300 hover:text-white transition';
  function setQRMode(mode) {
    qrMode = mode;
    var v = $('qr-mode-vcard'), u = $('qr-mode-url');
    v.className = mode === 'vcard' ? ACTIVE : IDLE;
    u.className = mode === 'url' ? ACTIVE : IDLE;
    v.setAttribute('aria-pressed', String(mode === 'vcard'));
    u.setAttribute('aria-pressed', String(mode === 'url'));
    $('qr-caption').textContent = mode === 'vcard'
      ? 'Escanea con la cámara para guardar el contacto al instante'
      : 'Escanea para abrir la tarjeta digital interactiva';
    generateQR();
  }
  function downloadQRImage() {
    try {
      var canvas = GimexQR.renderQRCodeCanvas(qrPayload(), { size: 1200, darkColor: '#222F38', lightColor: '#FFFFFF' });
      canvas.toBlob(function (blob) {
        if (!blob) return showToast('No se pudo guardar el QR');
        downloadBlob(blob, 'QR_' + asciiSafe(fullName()).replace(/\s+/g, '_') + '_Gimex.png');
        showToast('Código QR guardado en PNG');
      }, 'image/png');
    } catch (e) { showToast('No se pudo guardar el QR'); }
  }

  /* ---------------------------------------------------------------
   * Compartir / portapapeles
   * ------------------------------------------------------------- */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.className = 'fixed opacity-0 pointer-events-none';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
      ok ? resolve() : reject(new Error('copy failed'));
    });
  }
  async function shareProfile() {
    var url = pageUrl();
    var data = { title: fullName() + ' — ' + PROFILE.company, text: fullName() + ' | ' + PROFILE.jobTitle + ' · ' + PROFILE.company, url: url };
    if (navigator.share) {
      try { await navigator.share(data); return; }
      catch (err) { if (err && err.name === 'AbortError') return; }
    }
    copyText(url).then(function () { showToast('Enlace copiado al portapapeles'); },
                       function () { showToast('No se pudo copiar el enlace'); });
  }

  /* ---------------------------------------------------------------
   * Toast
   * ------------------------------------------------------------- */
  function showToast(msg) {
    var t = $('toast');
    $('toast-message').textContent = msg;
    t.classList.remove('opacity-0', 'translate-y-3');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.add('opacity-0', 'translate-y-3'); }, 2800);
  }

  /* ---------------------------------------------------------------
   * Modal accesible (foco, Escape, bloqueo de scroll)
   * ------------------------------------------------------------- */
  function focusables(root) {
    return Array.prototype.slice.call(root.querySelectorAll('button, [href], input, [tabindex]:not([tabindex="-1"])'))
      .filter(function (el) { return !el.disabled && el.offsetParent !== null; });
  }
  function openWallet() {
    var m = $('wallet-modal');
    lastFocus = document.activeElement;
    m.classList.remove('hidden');
    m.setAttribute('aria-hidden', 'false');
    document.body.classList.add('overflow-hidden');
    setQRMode(qrMode);
    var close = $('wallet-close');
    if (close) close.focus();
  }
  function closeWallet() {
    var m = $('wallet-modal');
    if (m.classList.contains('hidden')) return;
    m.classList.add('hidden');
    m.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('overflow-hidden');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ---------------------------------------------------------------
   * Tema
   * ------------------------------------------------------------- */
  function toggleTheme() {
    var dark = document.documentElement.classList.toggle('dark');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0B1014' : '#F4F6F8');
    try { localStorage.setItem('gimex_theme', dark ? 'dark' : 'light'); } catch (e) {}
    var btn = $('theme-toggle');
    if (btn) btn.setAttribute('aria-pressed', String(dark));
  }

  /* ---------------------------------------------------------------
   * Efecto 3D de la tarjeta (se desactiva con movimiento reducido)
   * ------------------------------------------------------------- */
  function setupTilt() {
    var card = $('wallet-card'), shimmer = $('wallet-shimmer');
    if (!card || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    function tilt(x, y) {
      var r = card.getBoundingClientRect(), cx = r.width / 2, cy = r.height / 2;
      var rx = ((y - r.top - cy) / cy) * -6, ry = ((x - r.left - cx) / cx) * 6;
      card.style.transform = 'perspective(900px) rotateX(' + rx + 'deg) rotateY(' + ry + 'deg)';
      if (shimmer) shimmer.style.transform = 'translateX(' + (x - r.left - cx) * 0.15 + 'px)';
    }
    function reset() {
      card.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg)';
      if (shimmer) shimmer.style.transform = 'translateX(0px)';
    }
    card.addEventListener('pointermove', function (e) { tilt(e.clientX, e.clientY); });
    card.addEventListener('pointerleave', reset);
    card.addEventListener('pointercancel', reset);
    card.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') reset(); });
  }

  /* ---------------------------------------------------------------
   * Avatar con respaldo local (sin servicios externos)
   * ------------------------------------------------------------- */
  var FALLBACK_AVATAR = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><rect width="300" height="300" fill="#222F38"/>' +
    '<text x="150" y="185" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="110" fill="#fff">NR</text></svg>');
  function guardAvatar(img) {
    if (!img) return;
    var swap = function () { img.onerror = null; img.src = FALLBACK_AVATAR; };
    img.addEventListener('error', swap, { once: true });
    if (img.complete && img.naturalWidth === 0) swap();
  }

  /* ---------------------------------------------------------------
   * Arranque
   * ------------------------------------------------------------- */
  var actions = {
    'open-wallet': openWallet,
    'close-wallet': closeWallet,
    'toggle-theme': toggleTheme,
    'share': shareProfile,
    'download-vcard': downloadVCard,
    'download-qr': downloadQRImage,
    'qr-mode': function (el) { setQRMode(el.getAttribute('data-mode')); }
  };

  document.addEventListener('DOMContentLoaded', function () {
    var yr = $('current-year'); if (yr) yr.textContent = new Date().getFullYear();
    var tt = $('theme-toggle');
    if (tt) tt.setAttribute('aria-pressed', String(document.documentElement.classList.contains('dark')));
    guardAvatar($('display-avatar')); guardAvatar($('wallet-avatar'));
    setupTilt();

    document.addEventListener('click', function (e) {
      var el = e.target.closest('[data-action]');
      if (el && actions[el.getAttribute('data-action')]) actions[el.getAttribute('data-action')](el);
    });

    // Cerrar al pulsar el fondo (solo si el clic empezó y terminó fuera de la tarjeta)
    var modal = $('wallet-modal'), downOnBackdrop = false;
    modal.addEventListener('pointerdown', function (e) { downOnBackdrop = e.target === modal || e.target.hasAttribute('data-backdrop'); });
    modal.addEventListener('click', function (e) {
      if (downOnBackdrop && (e.target === modal || e.target.hasAttribute('data-backdrop'))) closeWallet();
      downOnBackdrop = false;
    });

    document.addEventListener('keydown', function (e) {
      if (modal.classList.contains('hidden')) return;
      if (e.key === 'Escape') return closeWallet();
      if (e.key === 'Tab') { // atrapar el foco dentro del modal
        var f = focusables(modal); if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  });
})();
