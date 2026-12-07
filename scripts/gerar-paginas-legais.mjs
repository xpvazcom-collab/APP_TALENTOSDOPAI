// Gera os Termos e a Política (docs/*.md e site/termos, site/privacidade) a partir de src/lib/legal.ts,
// para o texto ser sempre o mesmo no app, no site e nas lojas.
// Rodar: node --experimental-strip-types scripts/gerar-paginas-legais.mjs
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// o Node exige a extensão .ts nos imports: carrega uma cópia temporária de legal.ts com o caminho ajustado
const tmp = join(root, 'src/lib/.legal-node.ts');
writeFileSync(tmp, readFileSync(join(root, 'src/lib/legal.ts'), 'utf8').replace("from './legalTexts'", "from './legalTexts.ts'"));
const L = await import(tmp);
unlinkSync(tmp);

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function md(title, intro, sections) {
  return [
    `# ${title} — Talentos do Pai`,
    '',
    '*Modelo para revisão jurídica antes de publicar.*',
    '',
    ...intro.flatMap((p) => [p, '']),
    ...sections.flatMap((s) => [`## ${s.title}`, '', ...s.body.flatMap((p) => [p, ''])]),
  ].join('\n');
}

function html(title, intro, sections, depth = 1, extra = '') {
  const up = '../'.repeat(depth);
  return `<!doctype html>
<html lang="pt-BR" translate="no">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="google" content="notranslate" />
  <title>${esc(title)} · Talentos do Pai</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@0,600;1,400&family=Montserrat:wght@400;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="${up}estilo.css" />
</head>
<body>
  <main class="texto">
    <a href="${up}"><img class="logo pequeno" src="${up}logo.jpg" alt="Talentos do Pai" /></a>
    <h1>${esc(title)}</h1>
${intro.map((p) => `    <p>${esc(p)}</p>`).join('\n')}
${sections.map((s) => `    <section${s.highlight ? ' class="destaque"' : ''}><h2>${esc(s.title)}</h2>${s.highlight ? '\n    <p class="aviso-destaque">Cláusula em destaque: leia com atenção.</p>' : ''}\n${s.body.map((p) => `    <p>${esc(p)}</p>`).join('\n')}</section>`).join('\n')}${extra}
  </main>
  <footer id="rodape"></footer>
  <script src="${up}config.js"></script>
  <script src="${up}rodape.js"></script>
</body>
</html>
`;
}

const versionLine = `Versão ${L.TERMS_VERSION} · Última atualização: ${L.TERMS_UPDATED}`;
const termsIntro = [L.DRAFT_NOTICE, versionLine, ...L.TERMS_INTRO];
const privacyIntro = [L.DRAFT_NOTICE, versionLine, ...L.PRIVACY_INTRO];
const versions = `\n    <p class="pequeno">Versões anteriores: ${L.PREVIOUS_VERSIONS.map((v) => `<a href="../${v.path}">${v.version}</a>`).join(', ')}.</p>`;
const write = (rel, text) => {
  const p = join(root, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, text);
  console.log('gerado', rel);
};
write('docs/termos-de-uso.md', md('Termos de Uso', termsIntro, L.TERMS));
write('docs/politica-de-privacidade.md', md('Política de Privacidade', privacyIntro, L.PRIVACY));
write('site/termos/index.html', html('Termos de Uso', termsIntro, L.TERMS, 1, versions));
write('site/privacidade/index.html', html('Política de Privacidade', privacyIntro, L.PRIVACY, 1, versions));

// ---------- Central jurídica e páginas de apoio (mesmos textos do app) ----------
const S = (title, body) => ({ title, body });
const pages = [
  ['legal', 'Central de documentos', [versionLine, L.DRAFT_NOTICE], [
    S('Documentos', ['Termos de Uso: ../termos/', 'Política de Privacidade: ../privacidade/', 'Transferências internacionais: ../privacidade/transferencias/',
      'Cookies e tecnologias semelhantes: ../cookies/', 'Regras de convivência: ../diretrizes/', 'Semeie: ../semeie/', 'Profissional Fundador: ../profissional-fundador/',
      'Segurança: ../seguranca/', 'Denúncias: ../denuncias/', 'Excluir conta: ../excluir-conta/', 'Suporte: ../suporte/']),
    S('Versões anteriores', L.PREVIOUS_VERSIONS.map((v) => `Versão ${v.version}: ../${v.path}`)),
  ]],
  ['privacidade/transferencias', 'Transferências internacionais de dados', [versionLine], [
    S('Situação', ['Algumas funções do Talentos do Pai usam fornecedores que podem processar ou acessar dados fora do Brasil: Supabase (banco de dados, login e imagens), Google Cloud Vision (análise automática de imagens), Anthropic (assistente virtual), Apple e Google (lojas e notificações) e o provedor de SMS.',
      'Os países de destino, os agentes envolvidos e o mecanismo jurídico de cada transferência (Resolução CD/ANPD nº 19/2024) estão em confirmação nos contratos de cada fornecedor e serão publicados aqui assim que confirmados. Nada é publicado antes dessa confirmação.',
      'Enquanto isso, qualquer titular pode pedir essas informações, e o texto das cláusulas aplicáveis, pelo e-mail talentosdopai@gmail.com.']),
  ]],
  ['cookies', 'Cookies e tecnologias semelhantes', [versionLine], [
    S('Neste site', ['Este site não grava cookies nem usa armazenamento do navegador para rastrear visitantes. As fontes de letra são carregadas do Google Fonts, o que faz o navegador informar o seu endereço IP ao Google.']),
    S('No aplicativo', ['O aplicativo guarda no aparelho apenas o necessário ao funcionamento: a sessão de login, preferências e o registro do seu consentimento para usar o assistente virtual. Não há cookies de publicidade nem de rastreamento.']),
  ]],
  ['diretrizes', 'Regras de convivência', [versionLine], [L.TERMS.find((x) => x.title.startsWith('8.')), L.TERMS.find((x) => x.title.startsWith('9.')), L.TERMS.find((x) => x.title.startsWith('10.'))]],
  ['profissional-fundador', 'Programa Profissional Fundador', [versionLine, L.DRAFT_NOTICE], [S('Como funciona', L.FOUNDER_TEXT), L.TERMS.find((x) => x.title.startsWith('16.'))]],
  ['seguranca', 'Segurança', [versionLine], [L.TERMS.find((x) => x.title.startsWith('12.')), S('Contrate com segurança', L.SAFETY_TEXT)]],
  ['suporte', 'Suporte', [versionLine], [S('Atendimento', ['No aplicativo: Conta › Fale conosco (assistente virtual 24 horas e mensagem para a equipe).', 'E-mail: talentosdopai@gmail.com.', 'Denúncias, inclusive de quem não tem conta: página Denúncias.', 'Exclusão da conta: página Excluir conta.', 'XPVAZ TECH HUB · CNPJ 53.675.210/0001-46 · Avenida Portugal, nº 1148, Edifício Órion Business, sala 2501, Setor Marista, Goiânia – GO.'])]],
];
for (const [path, title, intro, sections] of pages) {
  const depth = path.split('/').length;
  const linked = sections.map((x) => ({ ...x, body: x.body.map((b) => b) }));
  let page = html(title, intro, linked, depth);
  // "Nome: ../caminho/" vira link
  page = page.replace(/<p>([^<:]+): (\.\.\/[^<\s]*)<\/p>/g, (_, n, href) => `<p><a href="${'../'.repeat(depth - 1)}${href}">${n}</a></p>`);
  write(`site/${path}/index.html`, page);
}

// Denúncias: formulário para quem não tem conta (grava pela função public_report do banco)
const formDen = `
    <form id="den" class="form">
      <label>Seu nome<input name="nome" required maxlength="80" /></label>
      <label>E-mail ou telefone para resposta<input name="contato" required maxlength="120" /></label>
      <label>Motivo<select name="categoria">${[['conteudo_intimo', 'Imagem íntima ou de nudez sem autorização'], ['menor', 'Envolve criança ou adolescente'], ['crime_grave', 'Crime grave (ódio, violência, ameaça)'], ['golpe', 'Golpe ou tentativa de fraude'], ['falso', 'Perfil falso ou uso do nome da plataforma'], ['ofensa', 'Conteúdo ofensivo'], ['outro', 'Outro motivo']].map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>
      <label>Perfil ou link (se souber)<input name="link" maxlength="300" /></label>
      <label>O que aconteceu<textarea name="descricao" required minlength="10" maxlength="1000" rows="5"></textarea></label>
      <button type="submit">Enviar denúncia</button>
      <p id="den-msg" class="pequeno"></p>
    </form>
    <script>
    document.getElementById('den').onsubmit = async function (e) {
      e.preventDefault();
      var f = new FormData(this), msg = document.getElementById('den-msg'), cfg = window.TDP || {};
      if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) {
        location.href = 'mailto:' + (cfg.email || 'talentosdopai@gmail.com') + '?subject=' + encodeURIComponent('Denúncia: ' + f.get('categoria')) +
          '&body=' + encodeURIComponent('Nome: ' + f.get('nome') + '\nContato: ' + f.get('contato') + '\nLink: ' + f.get('link') + '\n\n' + f.get('descricao'));
        return;
      }
      msg.textContent = 'Enviando…';
      var r = await fetch(cfg.supabaseUrl + '/rest/v1/rpc/public_report', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + cfg.supabaseAnonKey },
        body: JSON.stringify({ p_name: f.get('nome'), p_contact: f.get('contato'), p_category: f.get('categoria'), p_description: f.get('descricao'), p_link: f.get('link') }) });
      var d = await r.json().catch(function () { return {}; });
      msg.textContent = r.ok ? 'Denúncia registrada. Protocolo ' + d.protocol + '. Guarde este número.' : (d.message || 'Não foi possível enviar. Escreva para talentosdopai@gmail.com.');
      if (r.ok) this.reset();
    };
    </script>`;
write('site/denuncias/index.html', html('Denúncias', [versionLine,
  'Qualquer pessoa, com ou sem conta, pode denunciar aqui: imagem íntima divulgada sem autorização, conteúdo envolvendo criança ou adolescente, golpe, perfil falso ou uso indevido do nome do Talentos do Pai.',
  'Casos graves saem do ar na hora, até a análise de um administrador. Você recebe um número de protocolo. Se houver crime, procure também a polícia.'], [], 1, formDen));
