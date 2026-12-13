// Contador próprio do Painel da Yolanda (sem cookies, sem dados pessoais).
// Envia +1 visita ao abrir, +1 clique em "comprar" e as secções da página que a pessoa chegou a ver.
(function () {
  var API = 'https://painel-tarot.pages.dev/api/visita';
  var TZ = 'Europe/Lisbon';
  var q = new URLSearchParams(location.search);
  var anuncio = q.get('ad_id') || q.get('utm_id') || '';
  // origem da visita (UTMs e site de onde veio), guardada na sessão para o clique no pagamento
  var UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
  var utm = {};
  try { utm = JSON.parse(sessionStorage.getItem('csc_utm') || '{}') || {}; } catch (e) { utm = {}; }
  if (q.get('utm_source')) { utm = {}; UTM.forEach(function (k) { if (q.get(k)) utm[k] = q.get(k).slice(0, 120); }); }
  var ref = '';
  try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { ref = ''; }
  if (ref === location.hostname) ref = '';
  try {
    if (ref && !sessionStorage.getItem('csc_ref')) sessionStorage.setItem('csc_ref', ref);
    ref = sessionStorage.getItem('csc_ref') || ref;
    sessionStorage.setItem('csc_utm', JSON.stringify(utm));
  } catch (e) { /* sem sessionStorage */ }
  function enviar(dados) {
    dados.tz = TZ;
    if (anuncio && dados.tipo !== 'secao') dados.anuncio = anuncio;
    var corpo = JSON.stringify(dados);
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(API, new Blob([corpo], { type: 'text/plain' }))) return;
    } catch (e) { /* segue para o fetch */ }
    try { fetch(API, { method: 'POST', body: corpo, keepalive: true, mode: 'cors' }); } catch (e) { /* ignora */ }
  }
  enviar({ tipo: 'visita' });

  // clique em comprar (uma vez por visita)
  var clicou = false;
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest && ev.target.closest('a[href*="payhip.com/buy"]');
    if (a && !clicou) { clicou = true; var tt = document.getElementById('bump-total'); var total = tt ? parseFloat(tt.textContent.replace(/[^0-9,]/g, '').replace(',', '.')) : null; enviar({ tipo: 'clique', utm: utm, ref: ref, total: total }); }
  }, true);

  // secções vistas (cada uma conta uma vez por visita)
  var SECOES = [
    ['.hero', '01-topo'],
    ['.problem', '02-problema'],
    ['#ver', '03-galeria'],
    ['#como', '04-como-funciona'],
    ['#conteudo', '05-conteudo'],
    ['#bonus', '06-bonus'],
    ['#comprar', '07-oferta'],
    ['#perguntas', '08-perguntas'],
    ['footer', '09-fim-da-pagina']
  ];
  if (!('IntersectionObserver' in window)) return;
  var vistas = {};
  var obs = new IntersectionObserver(function (entradas) {
    entradas.forEach(function (e) {
      if (!e.isIntersecting) return;
      var nome = e.target.getAttribute('data-contador');
      if (vistas[nome]) return;
      vistas[nome] = 1; obs.unobserve(e.target);
      enviar({ tipo: 'secao', secao: nome });
    });
  }, { threshold: 0.25 });
  SECOES.forEach(function (s) {
    var el = document.querySelector(s[0]);
    if (el) { el.setAttribute('data-contador', s[1]); obs.observe(el); }
  });
})();
