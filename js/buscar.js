// Buscador de limoncete.tv: busca en /busqueda.json (lo arma build.py con todos los videos).
// Entiende sinónimos (datos/busqueda.json), no le importan las tildes ni las mayúsculas
// y perdona un error de tipeo en palabras largas.
(function () {
  var form = document.querySelector('.buscador');
  var input = form && form.querySelector('input[name=q]');
  var cont = document.getElementById('resultados');
  var estado = document.getElementById('estado-busqueda');
  var sug = document.getElementById('sugerencias');
  if (!input || !cont) return;

  var MAPAS = ['mirage', 'dust2', 'nuke', 'anubis', 'inferno', 'ancient', 'vertigo', 'overpass', 'cache', 'train'];
  var VACIAS = ' de del en la el las los lo a al y o para como con que un una unos unas por mi tu se es mas sin video videos cs2 cs counter strike tirar tiro tira hacer hago hacen quiero necesito ver desde cual cuales mejor mejores ';
  var datos = null, grupos = {}, frases = [];

  function normal(t) {
    t = String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    t = ' ' + t.replace(/[^a-z0-9]+/g, ' ') + ' ';
    for (var i = 0; i < frases.length; i++) t = t.split(' ' + frases[i][0] + ' ').join(' ' + frases[i][1] + ' ');
    return t.replace(/ +/g, ' ').trim();
  }
  function palabras(t) { return t ? t.split(' ') : []; }
  function esc(t) {
    return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  // Distancia de edición ≤ 1 (un error de tipeo) o dos letras seguidas cambiadas de lugar («dsut2»)
  function casi(a, b) {
    if (a.length === b.length) {
      var k = 0;
      while (k < a.length && a[k] === b[k]) k++;
      if (k < a.length - 1 && a[k] === b[k + 1] && a[k + 1] === b[k] && a.slice(k + 2) === b.slice(k + 2)) return true;
    }
    if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0, j = 0, dif = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++dif > 1) return false;
      if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
    }
    return dif + (a.length - i) + (b.length - j) <= 1;
  }

  function preparar(d) {
    datos = d;
    // Frases con espacio o guion ("anti rush") se unen en una sola palabra antes de buscar
    d.sinonimos.forEach(function (g) {
      var base = g[0].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '');
      g.forEach(function (w) {
        var n = w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
        if (n.indexOf(' ') > -1) frases.push([n, base]);
      });
    });
    frases.sort(function (a, b) { return b[0].length - a[0].length; });
    d.sinonimos.forEach(function (g) {
      var set = g.map(function (w) { return normal(w).replace(/ /g, ''); });
      set.forEach(function (w) { grupos[w] = (grupos[w] || []).concat(set); });
    });
    d.videos.forEach(function (v) {
      v._t = palabras(normal(v.t + ' ' + (v.en || '')));
      v._m = palabras(normal(v.m));
      v._s = palabras(normal(v.s + ' ' + (v.b === 'T' ? 'tt' : v.b === 'CT' ? 'ct' : '')));
      v._k = palabras(normal(v.e + ' ' + v.k));
      if (v.p) v._t = v._t.concat(v._k); // páginas: sus palabras valen como título
    });
  }

  // Puntaje de una palabra buscada contra una lista de palabras del video
  function puntos(variantes, lista, peso, tipeo) {
    var mejor = 0;
    for (var i = 0; i < lista.length; i++) {
      var w = lista[i];
      for (var k = 0; k < variantes.length; k++) {
        var q = variantes[k];
        if (w === q) return peso;
        if (q.length >= 3 && w.indexOf(q) === 0 && !(q === 'mira' && w === 'mirage')) mejor = Math.max(mejor, peso * 0.8);
        else if (tipeo && q.length >= 5 && casi(q, w)) mejor = Math.max(mejor, peso * 0.5);
      }
    }
    return mejor;
  }

  function buscar(texto) {
    var q = palabras(normal(texto));
    var letras = q.filter(function (w) { return w.length === 1; });           // "a", "b": sites
    var claves = q.filter(function (w) { return w.length > 1 && VACIAS.indexOf(' ' + w + ' ') === -1; });
    if (!claves.length) return { lista: [], exacto: true };
    // Un mapa mal escrito («dsut2», «mirgae») cuenta como el mapa
    claves = claves.map(function (w) {
      if (w.length < 4 || grupos[w] || MAPAS.indexOf(w) > -1) return w;
      return MAPAS.filter(function (m) { return casi(w, m); })[0] || w;
    });
    var vars = claves.map(function (w) { return grupos[w] ? grupos[w] : [w]; });
    var todos = [], parciales = [];
    datos.videos.forEach(function (v) {
      var total = 0, encontradas = 0;
      vars.forEach(function (vs) {
        var p = Math.max(puntos(vs, v._t, 10, true), puntos(vs, v._m, 9, true), puntos(vs, v._s, 5), puntos(vs, v._k, 2));
        if (p) { encontradas++; total += p; }
      });
      if (!encontradas) return;
      letras.forEach(function (l) { if (v._t.indexOf(l) > -1) total += 3; });
      total += Math.log(1 + (v.v || 0)) / 10 + (v.min ? 0.5 : 0) + (v.p ? 4 : 0);
      (encontradas === vars.length ? todos : parciales).push({ v: v, p: total, n: encontradas });
    });
    var orden = function (a, b) { return b.n - a.n || b.p - a.p; };
    if (todos.length) return { lista: todos.sort(orden).slice(0, 30), exacto: true };
    // Si nombró un mapa, las sugerencias parecidas tienen que ser de ese mapa
    var mapa = claves.map(function (w) { return (grupos[w] || [w])[0]; }).filter(function (w) { return MAPAS.indexOf(w) > -1; })[0];
    if (mapa) parciales = parciales.filter(function (x) { return x.v._m.indexOf(mapa) > -1; });
    return { lista: parciales.sort(orden).slice(0, 12), exacto: false };
  }

  var RED = { youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram' };
  function tarjeta(v) {
    var chips = '';
    if (v.min) chips += '<span class="chip naranja">▶ Minuto ' + esc(v.min) + '</span>';
    if (v.m) chips += '<span class="chip lima">' + esc(v.m) + '</span>';
    if (v.s) chips += '<span class="chip">' + esc(v.s) + '</span>';
    if (v.b && !v.min) chips += '<span class="chip naranja">' + esc(v.b) + '</span>';
    var afuera = !!v.x;
    var attrs = afuera ? ' target="_blank" rel="noopener"' : '';
    var accion = afuera ? 'Ver en ' + (RED[v.x] || 'la red') + ' ↗' : v.p ? 'Ir a la página →' : 'Ver el video →';
    var dentro = v.en ? '<p>Dentro del video: <strong>' + esc(v.en) + '</strong>' +
      (v.min && v.x !== 'youtube' ? '. Adelantalo hasta el ' + esc(v.min) + '.' : '') + '</p>' : '';
    var foto = v.i ? '<span class="mini"><img src="' + esc(v.i) + '" alt="" width="270" height="480" loading="lazy"></span>' :
      '<span class="mini sin-foto"><img src="/img/' + (v.m && !/cache/i.test(v.m) ? 'mapa-' + normal(v.m).replace(/ /g, '') : 'poses/firma-cabeza') + '.webp" alt="" width="64" height="64"></span>';
    return '<article class="tarjeta reel">' + foto + '<div class="datos">' + chips + '</div>' +
      '<h3><a href="' + esc(v.u) + '"' + attrs + '>' + esc(v.t) + '</a></h3>' + dentro +
      '<div class="ver"><a href="' + esc(v.u) + '"' + attrs + '>' + accion + '</a></div></article>';
  }

  function sugerencias(titulo) {
    sug.innerHTML = '<p class="chico">' + esc(titulo) + '</p>' + datos.sugerencias.map(function (s) {
      return '<button type="button" class="chip" data-q="' + esc(s) + '">' + esc(s) + '</button>';
    }).join('');
  }

  function mostrar(texto, guardar) {
    if (!datos) return;
    texto = texto.trim();
    if (guardar) {
      try { history.replaceState(null, '', texto ? '?q=' + encodeURIComponent(texto) : location.pathname); } catch (e) {}
    }
    if (!texto) {
      cont.innerHTML = ''; estado.textContent = '';
      sugerencias('Probá con alguna de estas:');
      return;
    }
    var r = buscar(texto);
    cont.innerHTML = r.lista.map(function (x) { return tarjeta(x.v); }).join('');
    if (!r.lista.length) {
      estado.innerHTML = 'Todavía no tengo un video de <strong>' + esc(texto) + '</strong>. ' +
        '<a href="' + esc(datos.discord) + '" target="_blank" rel="noopener">Pedímelo en el Discord</a> y lo hago.';
      sugerencias('Mientras tanto, probá con:');
    } else if (!r.exacto) {
      estado.innerHTML = 'No encontré un video con todo lo que buscaste, pero estos se parecen. ' +
        '¿No está? <a href="' + esc(datos.discord) + '" target="_blank" rel="noopener">Pedímelo en el Discord</a>.';
      sug.innerHTML = '';
    } else {
      estado.textContent = r.lista.length === 1 ? '1 video encontrado' : r.lista.length + ' videos encontrados';
      sug.innerHTML = '';
    }
  }

  var espera;
  input.addEventListener('input', function () {
    clearTimeout(espera);
    espera = setTimeout(function () { mostrar(input.value, true); }, 150);
  });
  form.addEventListener('submit', function (ev) { ev.preventDefault(); mostrar(input.value, true); input.blur(); });
  sug.addEventListener('click', function (ev) {
    var b = ev.target.closest('button[data-q]');
    if (!b) return;
    input.value = b.getAttribute('data-q');
    mostrar(input.value, true);
  });

  var inicial = new URLSearchParams(location.search).get('q') || '';
  input.value = inicial;
  estado.textContent = 'Cargando videos…';
  fetch('/busqueda.json').then(function (r) { return r.json(); }).then(function (d) {
    preparar(d);
    mostrar(inicial, false);
    if (!inicial) input.focus();
  }).catch(function () {
    estado.innerHTML = 'No se pudo cargar el buscador. Mirá <a href="/videos/">todos los videos</a>.';
  });
})();
