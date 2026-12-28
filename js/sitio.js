// Menú del celular, reels que se cargan recién al tocarlos (la web queda liviana) y copiar la mira
(function () {
  var boton = document.querySelector('.menu-boton');
  var nav = document.getElementById('menu');
  if (boton && nav) {
    var menu = function (abierto) {
      nav.classList.toggle('abierto', abierto);
      boton.classList.toggle('abierto', abierto);
      boton.setAttribute('aria-expanded', abierto ? 'true' : 'false');
      boton.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
    };
    boton.addEventListener('click', function () { menu(!nav.classList.contains('abierto')); });
    document.addEventListener('click', function (ev) {
      if (nav.classList.contains('abierto') && !nav.contains(ev.target) && !boton.contains(ev.target)) menu(false);
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && nav.classList.contains('abierto')) { menu(false); boton.focus(); }
    });
  }
  document.querySelectorAll('.embed button[data-src]').forEach(function (b) {
    b.addEventListener('click', function () {
      var f = document.createElement('iframe');
      f.src = b.getAttribute('data-src');
      f.title = b.getAttribute('data-titulo') || 'Video de Limoncete';
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      b.parentNode.classList.add('andando');
      b.parentNode.replaceChild(f, b);
    });
  });
  // Barra de Kick: «En vivo» solo si está transmitiendo; si no, el próximo directo (hora argentina).
  // Los horarios son los de datos/sitio.json → horarios_stream: si cambian, cambiarlos en los dos lados.
  var barra = document.querySelector('.barra-kick');
  var estadoKick = barra && barra.querySelector('.estado-kick');
  if (estadoKick) {
    var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    var HORAS = { 0: [17, 30], 2: [17, 0], 3: [17, 0], 4: [17, 0], 5: [20, 0], 6: [20, 0] };
    var ar = new Date(Date.now() - 3 * 3600e3); // Argentina es UTC-3 todo el año
    for (var i = 0; i < 8; i++) {
      var dia = (ar.getUTCDay() + i) % 7, h = HORAS[dia];
      if (!h || (i === 0 && ar.getUTCHours() * 60 + ar.getUTCMinutes() >= h[0] * 60 + h[1])) continue;
      estadoKick.textContent = 'Próximo stream: ' + (i === 0 ? 'hoy' : i === 1 ? 'mañana' : DIAS[dia]) + ' ' + h[0] + ':' + ('0' + h[1]).slice(-2) + ' (ARG)';
      break;
    }
    if (window.fetch) {
      fetch('https://kick.com/api/v2/channels/limoncetee/livestream', { credentials: 'omit' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d || !d.data) return;
          barra.classList.add('en-vivo');
          estadoKick.textContent = 'En vivo ahora en Kick';
        }).catch(function () {});
    }
  }
  // Botón para copiar el código de la mira
  document.querySelectorAll('button[data-copiar]').forEach(function (b) {
    b.addEventListener('click', function () {
      var texto = b.getAttribute('data-copiar');
      var aviso = b.parentNode.querySelector('.copiado');
      var listo = function () { if (aviso) { aviso.textContent = '¡Copiado!'; setTimeout(function () { aviso.textContent = ''; }, 2500); } };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(texto).then(listo);
      } else {
        var t = document.createElement('textarea');
        t.value = texto; t.setAttribute('readonly', ''); t.style.position = 'absolute'; t.style.left = '-9999px';
        document.body.appendChild(t); t.select();
        try { document.execCommand('copy'); listo(); } catch (err) {}
        document.body.removeChild(t);
      }
    });
  });
})();
