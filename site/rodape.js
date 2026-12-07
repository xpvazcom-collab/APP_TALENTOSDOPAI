// Rodapé comum: links, redes sociais e selo de conexão protegida.
(function () {
  var cfg = window.TDP || {};
  var el = document.getElementById('rodape');
  if (!el) return;
  var depth = (location.pathname.replace(/\/index\.html$/, '/').match(/\/[^/]+\//g) || []).length;
  var up = depth ? new Array(depth + 1).join('../') : '';
  var redes = [
    ['Instagram', cfg.instagram && (cfg.instagram.indexOf('http') === 0 ? cfg.instagram : 'https://instagram.com/' + cfg.instagram.replace('@', ''))],
    ['YouTube', cfg.youtube && (cfg.youtube.indexOf('http') === 0 ? cfg.youtube : 'https://youtube.com/@' + cfg.youtube.replace('@', ''))],
    ['Facebook', cfg.facebook && (cfg.facebook.indexOf('http') === 0 ? cfg.facebook : 'https://facebook.com/' + cfg.facebook)],
    ['WhatsApp', cfg.whatsapp && 'https://wa.me/' + cfg.whatsapp.replace(/\D/g, '')],
  ].filter(function (r) { return r[1]; });
  el.innerHTML =
    '<nav>' +
    '<a href="' + up + 'sobre/">Sobre nós</a>' +
    '<a href="' + up + 'semeie/">Semeie</a>' +
    '<a href="' + up + 'termos/">Termos de uso</a>' +
    '<a href="' + up + 'privacidade/">Privacidade</a>' +
    '<a href="' + up + 'diretrizes/">Regras de convivência</a>' +
    '<a href="' + up + 'seguranca/">Segurança</a>' +
    '<a href="' + up + 'denuncias/">Denúncias</a>' +
    '<a href="' + up + 'cookies/">Cookies</a>' +
    '<a href="' + up + 'legal/">Documentos</a>' +
    '<a href="' + up + 'suporte/">Suporte</a>' +
    '<a href="' + up + 'excluir-conta/">Excluir conta</a>' +
    '<a href="mailto:' + (cfg.email || 'talentosdopai@gmail.com') + '">Contato</a>' +
    '</nav>' +
    (redes.length ? '<p class="redes">Acompanhe nossas redes: ' + redes.map(function (r) { return '<a href="' + r[1] + '" target="_blank" rel="noopener">' + r[0] + '</a>'; }).join(' · ') + '</p>' : '') +
    '<p class="redes">Conheça também: <a href="https://claude.ai/artifact/SCKhf3DzEFMwv9TeH4R6LL" target="_blank" rel="noopener">Prospere</a> · <a href="https://claude.ai/artifact/BpUjep4Vst5Wm76hdiGYrL" target="_blank" rel="noopener">Cartas do Pai</a></p>' +
    '<p class="selo"><span aria-hidden="true">🔒</span> Conexão protegida (HTTPS) · Ambiente criptografado</p>' +
    '<p class="emp">XPVAZ TECH HUB · CNPJ 53.675.210/0001-46 · Goiânia-GO</p>';
})();
