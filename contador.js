// Contador próprio do Painel da Yolanda (sem cookies, sem dados pessoais).
// Envia +1 visita ao abrir, +1 clique em "comprar" e as secções da página que a pessoa chegou a ver.
(function () {
  var API = 'https://painel-tarot.pages.dev/api/visita';
  var TZ = 'Europe/Lisbon';
  var q = new URLSearchParams(location.search);
  var anuncio = q.get('ad_id') || q.get('utm_id') || '';
  // origem da visita (UTMs e site de onde veio), mantida nesta página para o clique no pagamento
  var UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
  var utm = {};
  if (anuncio && /^[0-9]{5,25}$/.test(anuncio)) {
    utm = {utm_source:'meta',utm_medium:'paid_social'};
    ['utm_campaign','utm_content','utm_term'].forEach(function(k){ if(q.get(k)) utm[k]=q.get(k).slice(0,120); });
  } else if (q.get('utm_source')) { utm = {}; UTM.forEach(function (k) { if (q.get(k)) utm[k] = q.get(k).slice(0, 120); }); }
  else utm = {};
  var ref = '';
  try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { ref = ''; }
  if (ref === location.hostname) ref = '';
  try {
    if (ref && !sessionStorage.getItem('csc_ref')) sessionStorage.setItem('csc_ref', ref);
    ref = sessionStorage.getItem('csc_ref') || ref;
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
  enviar({ tipo: 'visita', utm: utm });
  // Uma abertura e uma saída para a Payhip por carregamento da página.
  // O botão inicial também aponta para a Payhip, mas apenas abre os extras.
  var abriu = false, clicou = false;
  document.addEventListener('click', function (ev) {
    var alvo = ev.target;
    if (!alvo || !alvo.closest) return;
    if (alvo.closest('a.comprar')) {
      var modal = document.getElementById('bump');
      if (!abriu && modal && modal.classList.contains('on')) {
        abriu = true;
        enviar({ tipo: 'secao', secao: '10-extras-abertos' });
      }
      return;
    }
    if (ev.defaultPrevented || clicou || !alvo.closest('a#bump-ir')) return;
    // O botão já atualizou o total antes de o evento chegar ao documento.
    var tt = document.getElementById('bump-total');
    var valor = tt && tt.textContent.replace(/[^0-9,.]/g, '').replace(',', '.');
    var total = Number(valor);
    clicou = true;
    enviar({ tipo: 'clique', utm: utm, ref: ref, total: total > 0 && isFinite(total) ? total : null });
  });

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
