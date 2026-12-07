/**
 * MODO DEMONSTRAÇÃO
 * Um "Supabase de mentira" em memória, para o app rodar sem servidor.
 * Liga com EXPO_PUBLIC_DEMO=1. Imita só o que o app usa e as mesmas regras do banco:
 * perfil novo/editado fica "em análise", só publicados aparecem na busca, o robô barra palavrões, etc.
 * Na demonstração, quem toca em "Quero fazer parte!" já entra como administrador geral (você), para ver todas as telas.
 * Para testar como convidado: saia, entre com outro celular e use o convite AMIGO2026.
 */
import { DEMO_IMAGES } from './demo-images';
import { moderationCheck } from './moderation';

type Row = Record<string, any>;
type Result = { data: any; error: { message: string; code?: string } | null; count?: number | null };

const CHURCH = { id: 'church-demo', name: 'Talentos do Pai', city: 'Goiânia', code: 'TALENTOS' };
const WELCOME = 'Que alegria ter você aqui! Encontre profissionais de confiança e, se quiser, conte para quem indicou você como foi.';
const DEMO_INVITE = 'AMIGO2026'; // convite de teste que pode ser usado várias vezes (só na demonstração)
const TERMS = '2026-12';
const daysAgo = (d: number) => new Date(Date.now() - d * 864e5).toISOString();
const nowIso = () => new Date().toISOString();
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

function seedPros(): Row[] {
  const base = (i: number, p: Row): Row => ({
    id: `pro-${i}`,
    user_id: `seed-${i}`,
    church_id: CHURCH.id,
    photo_path: `demo/av-${i}`,
    banner_paths: [],
    activities: [],
    description: null,
    phone: null,
    city: 'Goiânia',
    instagram: null,
    linkedin: null,
    website: null,
    registration: null,
    consent: true,
    visible_to_guests: true,
    congregation_id: null,
    show_congregation: false,
    discount_pct: i === 1 ? 10 : i === 2 ? 5 : i === 10 ? 15 : 0,
    moderation_note: null,
    address: null,
    maps_url: null,
    status: 'published',
    reject_reason: null,
    updated_at: nowIso(),
    state: 'GO',
    neighborhood: null,
    person_type: 'pessoa',
    service_mode: 'presencial',
    availability: ['comercial'],
    ...p,
    services: p.services ?? p.activities ?? [],
  });
  return [
    base(1, {
      display_name: 'Marcos Andrade', specialty: 'Engenheiro Civil', profession: 'Engenheiro civil', category: 'construcao', registration: 'CREA 12345/D',
      activities: ['Reformas', 'Projetos', 'Laudos', 'Regularização'], services: ['Projetos Estruturais', 'Gerenciamento de Obras', 'Laudos Técnicos', 'Regularização de Imóveis', 'Reformas'], banner_paths: ['demo/bn-1a', 'demo/bn-1b'], neighborhood: 'Setor Bueno', availability: ['comercial', 'fim_de_semana'],
      description: 'Há 15 anos cuidando de reformas e projetos residenciais e comerciais, com acompanhamento de obra do início ao fim.',
      whatsapp: '62999990001', phone: '6232220001', email: 'marcos@exemplo.com', instagram: 'marcos.engenharia',
      linkedin: 'https://linkedin.com/in/exemplo', city: 'Goiânia',
    }),
    base(2, {
      display_name: 'Doces da Rute', specialty: 'Confeiteiro', profession: 'Confeiteira', category: 'alimentacao',
      activities: ['Bolos', 'Doces finos', 'Casamentos', 'Aniversários'], services: ['Bolos Decorados', 'Bolos de Casamento', 'Doces Finos', 'Encomendas', 'Entrega'], banner_paths: ['demo/bn-2a', 'demo/bn-2b', 'demo/bn-2c'], neighborhood: 'Jardim Tiradentes', person_type: 'empresa', availability: ['comercial', 'fim_de_semana'],
      description: 'Bolos artesanais e doces finos feitos com carinho. Encomendas com 5 dias de antecedência.',
      whatsapp: '62999990002', email: 'rute@exemplo.com', instagram: 'docesdarute', city: 'Aparecida de Goiânia',
      cep: '74911-560', street: 'Rua 10', address_number: '45', complement: 'Loja', address: 'Rua 10, 45 – Loja – Jardim Tiradentes, Aparecida de Goiânia-GO, CEP 74911-560',
    }),
    base(3, {
      display_name: 'Paulo Henrique', specialty: 'Contador', profession: 'Contador', category: 'financas', registration: 'CRC GO-0000',
      activities: ['MEI', 'Imposto de renda', 'Abertura de empresa'], services: ['MEI', 'Imposto de Renda', 'Abertura de Empresa', 'Contabilidade Mensal'], banner_paths: ['demo/bn-3a'], neighborhood: 'Centro', service_mode: 'ambos',
      description: 'Contabilidade para pequenas empresas e pessoas físicas, com atendimento próximo e sem complicação.',
      whatsapp: '62999990003', email: 'paulo@exemplo.com', website: 'https://exemplo.com',
    }),
    base(4, {
      display_name: 'Sara Beleza', specialty: 'Cabeleireiro', profession: 'Cabeleireira e maquiadora', category: 'beleza',
      activities: ['Noivas', 'Maquiagem', 'Penteados'], banner_paths: ['demo/bn-4a', 'demo/bn-4b'],
      services: ['Penteados', 'Noivas', 'Atendimento a Domicílio'], whatsapp: '62999990004', email: 'sara@exemplo.com', instagram: 'sarabeleza', city: 'Goiânia', neighborhood: 'Setor Marista', availability: ['comercial', 'noite', 'fim_de_semana'],
    }),
    base(5, {
      display_name: 'Lucas Ferreira', specialty: 'Desenvolvedor de Software', profession: 'Desenvolvedor de software', category: 'tecnologia',
      activities: ['Sites', 'Aplicativos', 'Automação'], services: ['Lojas Virtuais', 'Sites Institucionais', 'Automação de Processos', 'Chatbots'], banner_paths: ['demo/bn-5a'], service_mode: 'online', neighborhood: 'Setor Oeste',
      description: 'Crio sites, lojas virtuais e aplicativos para pequenos negócios.',
      whatsapp: '62999990005', email: 'lucas@exemplo.com', linkedin: 'https://linkedin.com/in/exemplo',
    }),
    base(6, {
      display_name: 'José Elétrica', specialty: 'Eletricista', profession: 'Eletricista', category: 'construcao', services: ['Instalações Elétricas', 'Padrão de Energia', 'Reparos Elétricos', 'Quadro de Distribuição'], availability: ['comercial', 'plantao'],
      activities: ['Instalações', 'Reparos', 'Padrão de energia'], banner_paths: ['demo/bn-6a'],
      whatsapp: '62999990006', email: 'jose@exemplo.com', city: 'Senador Canedo',
    }),
    base(7, {
      display_name: 'Débora Martins', specialty: 'Professor de Idiomas', profession: 'Professora de inglês', category: 'educacao',
      activities: ['Aulas particulares', 'Conversação', 'Crianças'], services: ['Conversação', 'Inglês para Crianças', 'Aulas Online'], banner_paths: ['demo/bn-7a'], service_mode: 'ambos', neighborhood: 'Setor Sul', availability: ['noite'],
      whatsapp: '62999990007', email: 'debora@exemplo.com', instagram: 'debora.english',
    }),
    base(8, {
      display_name: 'Dra. Helena Rocha', specialty: 'Advogado', profession: 'Advogada', category: 'juridico', registration: 'OAB/GO 00000',
      activities: ['Família', 'Trabalhista', 'Contratos'],
      services: ['Família e Sucessões', 'Trabalhista', 'Contratos', 'Inventário'], whatsapp: '62999990008', email: 'helena@exemplo.com', city: 'Goiânia', neighborhood: 'Centro',
    }),
    base(10, {
      display_name: 'Frio Total Climatização', specialty: 'Técnico em Ar-Condicionado', profession: 'Técnico em ar-condicionado', category: 'manutencao', photo_path: null,
      activities: ['Instalação', 'Manutenção', 'Higienização'], services: ['Instalação de Ar-Condicionado', 'Manutenção Preventiva', 'Higienização', 'Carga de Gás', 'PMOC'],
      description: 'Instalação e manutenção de ar-condicionado split, residencial e comercial. Orçamento sem compromisso.',
      whatsapp: '62999990010', email: 'friototal@exemplo.com', instagram: 'friototal', city: 'Goiânia', neighborhood: 'Setor Pedro Ludovico',
      person_type: 'empresa', availability: ['comercial', 'fim_de_semana', 'plantao'], visible_to_guests: true,
    }),
    // perfil esperando aprovação do administrador
    base(9, {
      status: 'pending', photo_path: null,
      display_name: 'Tiago Mendes', specialty: 'Fotógrafo', profession: 'Fotógrafo de eventos', category: 'eventos',
      activities: ['Casamentos', 'Aniversários', 'Ensaios'],
      description: 'Fotografia de eventos com entrega das fotos tratadas em até 15 dias.',
      whatsapp: '62999990009', email: 'tiago@exemplo.com', instagram: 'tiago.fotos', updated_at: daysAgo(1),
    }),
  ];
}

const SEED_NAMES = ['Marcos Andrade', 'Rute Oliveira', 'Paulo Henrique', 'Sara Lima', 'Lucas Ferreira', 'José Ribeiro', 'Débora Martins', 'Helena Rocha', 'Tiago Mendes', 'Carlos Frio'];

function seedMembers(): Row[] {
  const base = { church_id: CHURCH.id, invited_by: null, congregation_id: null, terms_version: TERMS, founder: true, can_message: false, perm_approve: false, perm_moderate: false, perm_delete: false, perm_feedback: false, perm_phone: false, confidentiality_accepted_at: null };
  const list: Row[] = SEED_NAMES.map((full_name, i) => ({
    ...base, user_id: `seed-${i + 1}`, full_name, phone: `5562999990${String(i + 1).padStart(3, '0')}`,
    status: 'approved', role: 'member', kind: 'member', created_at: daysAgo(60 - i),
  }));
  // administradora auxiliar: aprova, modera e responde mensagens
  list.push({ ...base, user_id: 'seed-aux', full_name: 'Marta Auxiliar', phone: '5562999990100', status: 'approved', role: 'assistant', kind: 'member', can_message: true, perm_approve: true, perm_moderate: true, perm_feedback: true, confidentiality_accepted_at: daysAgo(30), created_at: daysAgo(90) });
  // pedidos de entrada esperando o administrador
  list.push(
    { ...base, user_id: 'seed-p1', full_name: 'Ana Paula Souza', phone: '5562988880001', status: 'pending', role: 'member', kind: 'member', created_at: daysAgo(0) },
    { ...base, user_id: 'seed-g1', full_name: 'Ricardo Lima', phone: '5562988880002', status: 'pending', role: 'member', kind: 'guest', invited_by: 'seed-1', created_at: daysAgo(0) }
  );
  return list;
}

function seedInvites(): Row[] {
  return [
    { id: 'inv-demo', code: DEMO_INVITE, church_id: CHURCH.id, inviter_id: 'seed-1', invitee_name: 'Convite de teste', used_by: null, used_at: null, revoked: false, expires_at: daysAgo(-30), created_at: daysAgo(2) },
    { id: 'inv-used', code: 'K7M2Q9XA', church_id: CHURCH.id, inviter_id: 'seed-1', invitee_name: 'Ricardo do trabalho', used_by: 'seed-g1', used_at: daysAgo(0), revoked: false, expires_at: daysAgo(-29), created_at: daysAgo(1) },
  ];
}

function seedRemovals(): Row[] {
  return [
    { id: 'rr-1', church_id: CHURCH.id, member_id: 'seed-6', requested_by: 'seed-aux', kind: 'remocao', due_at: null, reason: 'Recebemos reclamações de usuários sobre cobranças fora do combinado. Conversei com ele e não houve acordo.', status: 'pending', decided_by: null, decision_note: null, decided_at: null, created_at: daysAgo(1) },
    { id: 'rr-2', church_id: CHURCH.id, member_id: 'seed-7', requested_by: 'seed-7', kind: 'exclusao_conta', due_at: daysAgo(-13), reason: 'A pessoa pediu para excluir a própria conta.', status: 'pending', decided_by: null, decision_note: null, decided_at: null, created_at: daysAgo(2) },
  ];
}

function seedLog(): Row[] {
  return [
    { id: 4, church_id: CHURCH.id, actor_id: null, actor_name: 'Robô de moderação', action: 'recusou uma imagem de', target_name: 'Tiago Mendes', details: 'Conteúdo adulto', created_at: daysAgo(0.5) },
    { id: 3, church_id: CHURCH.id, actor_id: 'seed-aux', actor_name: 'Marta Auxiliar', action: 'pediu a remoção de', target_name: 'José Ribeiro', details: 'Recebemos reclamações de usuários sobre cobranças fora do combinado.', created_at: daysAgo(1) },
    { id: 2, church_id: CHURCH.id, actor_id: 'seed-aux', actor_name: 'Marta Auxiliar', action: 'publicou o perfil de', target_name: 'Dra. Helena Rocha', details: null, created_at: daysAgo(3) },
    { id: 1, church_id: CHURCH.id, actor_id: 'seed-aux', actor_name: 'Marta Auxiliar', action: 'aprovou a entrada de', target_name: 'Helena Rocha', details: null, created_at: daysAgo(4) },
  ];
}

function seedAnnouncements(): Row[] {
  return [
    { id: 'av-1', church_id: CHURCH.id, congregation_id: null, audience: 'members', category: null, sender_id: 'seed-aux', sender_name: 'Marta Auxiliar', title: 'Ofereça desconto e ganhe destaque', body: 'Agora você pode oferecer um desconto para quem vem do Talentos do Pai. Seu perfil ganha o selo dourado. Veja em Meu perfil › Editar.', recipients: 12, created_at: daysAgo(0.1) },
    { id: 'av-2', church_id: CHURCH.id, congregation_id: null, audience: 'guests', category: null, sender_id: 'seed-aux', sender_name: 'Marta Auxiliar', title: 'Você é nosso convidado', body: 'Que alegria ter você conhecendo os talentos da comunidade. Avalie quem você contratar: isso ajuda todo mundo.', recipients: 1, created_at: daysAgo(1) },
    { id: 'av-3', church_id: null, congregation_id: null, audience: 'all', category: null, sender_id: null, sender_name: 'Equipe Talentos do Pai', title: 'Bem-vindo ao Talentos do Pai', body: 'Aqui você encontra profissionais de confiança e divulga o seu trabalho. Complete o seu perfil na aba Meu perfil e convide pessoas de confiança.', recipients: 12, created_at: daysAgo(3) },
  ];
}

/** A pessoa faz parte do grupo do aviso? (mesma regra do banco) */
function audienceMatch(m: Row | undefined, a: Row, pros: Row[]) {
  if (!m || m.status !== 'approved') return false;
  if (a.church_id && m.church_id !== a.church_id) return false;
  if (!a.audience || a.audience === 'all') return true;
  const g = String(a.audience).split(',');
  return (
    (g.includes('admins') && (m.role === 'super_admin' || m.role === 'assistant')) ||
    (g.includes('members') && m.kind === 'member') ||
    (g.includes('guests') && m.kind === 'guest') ||
    (g.includes('professionals') && pros.some((p) => p.user_id === m.user_id && p.status === 'published' && (!a.category || p.category === a.category)))
  );
}

function seedReviews(): Row[] {
  const r = (pro: number, user: string, service: number, quality: number, comment: string | null, days: number) =>
    ({ professional_id: `pro-${pro}`, user_id: user, service, quality, comment, hidden: false, created_at: daysAgo(days), updated_at: daysAgo(days) });
  return [
    r(1, 'seed-3', 5, 5, 'Fez o projeto da nossa reforma com muito cuidado e cumpriu o prazo.', 12),
    r(1, 'seed-7', 5, 4, 'Explicou tudo com paciência. Recomendo.', 30),
    r(1, 'seed-4', 4, 5, null, 45),
    r(2, 'seed-1', 5, 5, 'O bolo do aniversário da minha filha estava lindo e delicioso!', 8),
    r(2, 'seed-8', 5, 5, 'Doces finos impecáveis no casamento.', 20),
    r(3, 'seed-5', 4, 5, 'Abriu meu MEI em um dia.', 15),
    r(6, 'seed-2', 3, 4, 'Bom serviço, atrasou um pouco.', 9),
    r(10, 'seed-1', 5, 4, 'Instalaram dois aparelhos num sábado, tudo limpo.', 5),
    r(10, 'seed-5', 4, 4, null, 18),
  ];
}

function seedFeedback(): Row[] {
  return [
    { id: 'fb-1', church_id: CHURCH.id, user_id: 'seed-7', target: 'church', kind: 'sugestao', message: 'Seria ótimo ter uma categoria para aulas de música para crianças.', status: 'open', reply: null, replied_by: null, replied_by_name: null, replied_at: null, reply_seen: false, created_at: daysAgo(0.3) },
    { id: 'fb-2', church_id: CHURCH.id, user_id: 'seed-4', target: 'platform', kind: 'problema', message: 'Não consegui trocar a foto do meu perfil pelo celular.', status: 'open', reply: null, replied_by: null, replied_by_name: null, replied_at: null, reply_seen: false, created_at: daysAgo(1) },
  ];
}

/** Recalcula as estrelas do profissional (mesma regra do banco: ocultas não contam). */
function recalcRating(proId: string) {
  const p = db.professionals.find((x) => x.id === proId);
  if (!p) return;
  const list = db.reviews.filter((r) => r.professional_id === proId && !r.hidden);
  const avg = (k: 'service' | 'quality') => (list.length ? list.reduce((a, r) => a + r[k], 0) / list.length : 0);
  p.rating_count = list.length;
  p.rating_service = Math.round(avg('service') * 100) / 100;
  p.rating_quality = Math.round(avg('quality') * 100) / 100;
  p.rating_avg = Math.round(((avg('service') + avg('quality')) / 2) * 100) / 100;
}

function seedReports(): Row[] {
  return [{ id: 'rep-1', protocol: 'DEN-2026-000001', reporter_id: 'seed-4', professional_id: 'pro-6', reason: 'falso', category: 'falso', severity: 'alta', details: 'O registro profissional informado não existe.', status: 'open', auto_hidden: false, fraudulent: false, review_user_id: null, reporter_name: null, reporter_contact: null, target_link: null, created_at: daysAgo(0) }];
}

// ---------- estado (fica salvo no navegador quando possível) ----------
const KEY = 'talentos-do-pai-demo-v13';
type DB = {
  session: any;
  welcome: string | null;
  members: Row[];
  professionals: Row[];
  favorites: Row[];
  blocks: Row[];
  reports: Row[];
  invites: Row[];
  congregations: Row[];
  removal_requests: Row[];
  admin_log: Row[];
  announcements: Row[];
  announcement_reads: Row[];
  reviews: Row[];
  feedback: Row[];
  message_templates: Row[];
  reading_progress: Row[];
  offerings: Row[];
  churches: Row[];
  platform_settings: Row[];
  image_reviews: Row[];
  profile_events: Row[];
  appeals: Row[];
  legal_acceptances: Row[];
  ad_rules: Row[];
  files: Record<string, string>;
};

function fresh(): DB {
  return {
    session: null,
    welcome: WELCOME,
    members: seedMembers(),
    professionals: seedPros(),
    favorites: [],
    blocks: [],
    reports: seedReports(),
    invites: seedInvites(),
    congregations: [],
    removal_requests: seedRemovals(),
    admin_log: seedLog(),
    announcements: seedAnnouncements(),
    announcement_reads: [],
    reviews: seedReviews(),
    feedback: seedFeedback(),
    message_templates: [],
    reading_progress: [],
    offerings: [],
    churches: [{ id: CHURCH.id, name: CHURCH.name, city: CHURCH.city, code: CHURCH.code, welcome_message: WELCOME }],
    platform_settings: [{ id: 1, require_admin_mfa: false, welcome_video_url: 'https://youtu.be/exemplo-talentos-do-pai', bible_url: null, instagram: '@talentosdopai', youtube: null, facebook: null, whatsapp: null, website: 'talentosdopai.netlify.app' }],
    image_reviews: [
      { path: 'demo/bn-6a', user_id: 'seed-6', status: 'pending', reason: 'O robô ficou em dúvida', checked_by: 'robo', created_at: daysAgo(0.2) },
    ],
    profile_events: [],
    appeals: [],
    legal_acceptances: [],
    ad_rules: [{ category: 'juridico', allow_price: false, allow_discount: false, allow_promotions: false, allow_testimonials: false, allow_client_photos: true, allow_before_after: false, allow_titles: true, allow_registration: true, allow_result_promises: false, allow_sponsored: false, note: 'Provimento 205/2021 do CFOAB: vedada a captação de clientela por preço, desconto ou promoção.' }],
    files: {},
  };
}
function load(): DB {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  const d = fresh();
  // estrelas iniciais dos perfis de exemplo
  for (const p of d.professionals) {
    const list = d.reviews.filter((r) => r.professional_id === p.id && !r.hidden);
    const avg = (k: string) => (list.length ? list.reduce((a, r) => a + r[k], 0) / list.length : 0);
    Object.assign(p, { rating_count: list.length, rating_service: avg('service'), rating_quality: avg('quality'), rating_avg: (avg('service') + avg('quality')) / 2 });
  }
  return d;
}
const db: DB = load();
function save() {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(db));
  } catch {
    // sem armazenamento (aba anônima etc.): segue só em memória
  }
}

const me = () => db.session?.user?.id as string | undefined;
const myMember = () => db.members.find((m) => m.user_id === me());
/** Equipe: administrador geral ou auxiliar. */
const isAdmin = () => {
  const m = myMember();
  return !!m && m.status === 'approved' && (m.role === 'super_admin' || m.role === 'assistant');
};
const isSuper = () => myMember()?.status === 'approved' && myMember()?.role === 'super_admin';
/** O administrador geral pode tudo; o auxiliar, só o que foi marcado. */
const can = (p: 'approve' | 'moderate' | 'delete' | 'feedback' | 'phone' | 'message') => {
  const m = myMember();
  if (!m || m.status !== 'approved') return false;
  if (m.role === 'super_admin') return true;
  if (m.role !== 'assistant') return false;
  return !!(p === 'message' ? m.can_message : m[`perm_${p}`]);
};
const isPresident = isAdmin;
const staffFor = (_congregationId?: string | null) => isAdmin();
const PERMS = ['perm_approve', 'perm_moderate', 'perm_delete', 'perm_feedback', 'perm_phone', 'can_message', 'terms_version', 'terms_accepted_at', 'confidentiality_accepted_at', 'founder'];
/** Texto do perfil para o robô de moderação. */
const proText = (r: Row) =>
  [r.display_name, r.profession, r.specialty, r.description, (r.services ?? []).join(' '), r.address, r.street, r.complement, r.neighborhood, r.city, r.registration, r.instagram, r.website].filter(Boolean).join(' ');
const MOD_MSG: Record<string, string> = {
  block: 'Revise o texto: há palavras não permitidas no Talentos do Pai.',
  cpf: 'Por segurança, não publique número de CPF.',
  cartao: 'Por segurança, não publique número de cartão.',
  banco: 'Por segurança, não publique dados de conta bancária.',
};
function queueImages(r: Row) {
  for (const path of [r.photo_path, ...(r.banner_paths ?? [])].filter(Boolean)) {
    if (!db.image_reviews.some((x) => x.path === path)) db.image_reviews.push({ path, user_id: r.user_id, status: 'pending', reason: null, checked_by: null, created_at: nowIso() });
  }
}
let logSeq = 100;
function logAdmin(action: string, target: string | null, details: string | null = null) {
  db.admin_log.unshift({ id: ++logSeq, church_id: CHURCH.id, actor_id: me(), actor_name: myMember()?.full_name ?? null, action, target_name: target, details, created_at: nowIso() });
}
const genCode = () => Array.from({ length: 8 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

// ---------- consultas ----------
type Filter = { col: string; val: any; not?: boolean; inList?: any[]; cmp?: 'gt' | 'gte' | 'lt' | 'lte' };

class Query implements PromiseLike<Result> {
  private op: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private cols = '*';
  private filters: Filter[] = [];
  private orderBy: { col: string; asc: boolean } | null = null;
  private limitN: number | null = null;
  private single = false;
  private payload: any = null;
  private headOnly = false;

  constructor(private table: keyof DB) {}

  select(cols = '*', opts?: { count?: string; head?: boolean }) {
    if (this.op === 'select') this.cols = cols;
    this.headOnly = !!opts?.head;
    return this;
  }
  insert(v: any) { this.op = 'insert'; this.payload = v; return this; }
  upsert(v: any) { this.op = 'insert'; this.payload = v; return this; }
  update(v: any) { this.op = 'update'; this.payload = v; return this; }
  delete() { this.op = 'delete'; return this; }
  eq(col: string, val: any) { this.filters.push({ col, val }); return this; }
  neq(col: string, val: any) { this.filters.push({ col, val, not: true } as Filter); return this; }
  in(col: string, vals: any[]) { this.filters.push({ col, val: null, inList: vals } as Filter); return this; }
  gt(col: string, val: any) { this.filters.push({ col, val, cmp: 'gt' } as Filter); return this; }
  gte(col: string, val: any) { this.filters.push({ col, val, cmp: 'gte' } as Filter); return this; }
  lt(col: string, val: any) { this.filters.push({ col, val, cmp: 'lt' } as Filter); return this; }
  lte(col: string, val: any) { this.filters.push({ col, val, cmp: 'lte' } as Filter); return this; }
  order(col: string, o?: { ascending?: boolean }) { this.orderBy = { col, asc: o?.ascending !== false }; return this; }
  limit(n: number) { this.limitN = n; return this; }
  maybeSingle() { this.single = true; return this; }

  then<A = Result, B = never>(ok?: ((v: Result) => A | PromiseLike<A>) | null, fail?: ((e: any) => B | PromiseLike<B>) | null) {
    return new Promise<Result>((resolve) => setTimeout(() => resolve(this.run()), 120)).then(ok, fail);
  }

  private rows(): Row[] {
    return db[this.table] as unknown as Row[];
  }
  private matches(r: Row) {
    return this.filters.every((f) => {
      if (f.inList) return f.inList.includes(r[f.col]);
      if (f.cmp) {
        const a = r[f.col];
        if (a == null) return false;
        return f.cmp === 'gt' ? a > f.val : f.cmp === 'gte' ? a >= f.val : f.cmp === 'lt' ? a < f.val : a <= f.val;
      }
      return f.not ? r[f.col] !== f.val : r[f.col] === f.val;
    });
  }
  /** Mesmas regras de visibilidade do banco real (RLS). */
  private visible(r: Row) {
    const m = myMember();
    if (this.table === 'professionals') {
      return (
        r.user_id === me() ||
        staffFor(r.congregation_id) ||
        (r.status === 'published' && m?.status === 'approved' && r.church_id === m.church_id)
      );
    }
    if (this.table === 'members') return r.user_id === me() || staffFor(r.congregation_id);
    if (this.table === 'favorites' || this.table === 'blocks') return r.user_id === me();
    if (this.table === 'reports') return r.reporter_id === me() || can('moderate');
    if (this.table === 'appeals') return r.user_id === me() || can('moderate');
    if (this.table === 'legal_acceptances') return r.user_id === me();
    if (this.table === 'ad_rules') return true;
    if (this.table === 'invites') return r.inviter_id === me() || isPresident();
    if (this.table === 'congregations') return m?.status === 'approved' && r.church_id === m.church_id;
    if (this.table === 'removal_requests') return isPresident() || r.requested_by === me() || r.member_id === me();
    if (this.table === 'admin_log') return isSuper();
    if (this.table === 'churches') return isPresident();
    if (this.table === 'platform_settings') return true;
    if (this.table === 'image_reviews') return r.user_id === me() || isAdmin();
    if (this.table === 'profile_events') return false;
    if (this.table === 'announcements') return r.sender_id === me() || isSuper() || audienceMatch(m, r, db.professionals);
    if (this.table === 'announcement_reads') return r.user_id === me();
    if (this.table === 'reviews') {
      const p = db.professionals.find((x) => x.id === r.professional_id);
      const canSee = !!p && p.status === 'published' && m?.status === 'approved' && p.church_id === m.church_id;
      return r.user_id === me() || isPresident() || (!r.hidden && canSee);
    }
    if (this.table === 'feedback')
      return r.user_id === me() || isSuper() || (r.target === 'church' && can('feedback'));
    if (this.table === 'message_templates') return m?.status === 'approved';
    if (this.table === 'reading_progress') return r.user_id === me();
    if (this.table === 'offerings') return r.user_id === me() || isSuper();
    return true;
  }

  private run(): Result {
    if (!me()) return { data: null, error: { message: 'não autenticado' } };
    const table = this.rows();

    if (this.op === 'insert') {
      const items = (Array.isArray(this.payload) ? this.payload : [this.payload]).map((v: Row) => ({ ...v }));
      for (const v of items) {
        if (this.table === 'professionals') {
          if (myMember()?.kind !== 'member') return { data: null, error: { message: 'Convidados não publicam perfil' } };
          if (table.some((r) => r.user_id === me())) return { data: null, error: { message: 'duplicado', code: '23505' } };
          const mod = moderationCheck(proText(v));
          if (mod && mod !== 'review') return { data: null, error: { message: MOD_MSG[mod] } };
          Object.assign(v, { id: uid(), user_id: me(), church_id: myMember()?.church_id, congregation_id: null, status: 'pending', reject_reason: null, updated_at: nowIso(), moderation_note: mod === 'review' ? 'O robô encontrou termos para revisar.' : null, rating_avg: 0, rating_count: 0 });
          queueImages(v);
        }
        if (this.table === 'congregations') {
          if (!isPresident()) return { data: null, error: { message: 'Sem permissão' } };
          Object.assign(v, { id: uid(), church_id: myMember()?.church_id });
        }
        if (this.table === 'invites') return { data: null, error: { message: 'Use create_invite' } };
        if (this.table === 'announcements' || this.table === 'announcement_reads') return { data: null, error: { message: 'Use send_announcement' } };
        if (this.table === 'feedback') return { data: null, error: { message: 'Use send_feedback' } };
        if (this.table === 'offerings') return { data: null, error: { message: 'Use record_offering' } };
        if (this.table === 'reading_progress') {
          if (v.user_id !== me()) return { data: null, error: { message: 'Sem permissão' } };
          if (table.some((r) => r.user_id === me() && r.plan_id === v.plan_id && r.day === v.day)) continue;
          v.done_at = nowIso();
        }
        if (this.table === 'message_templates') {
          if (!isSuper()) return { data: null, error: { message: 'Sem permissão' } };
          const cur = table.find((r) => r.key === v.key);
          if (cur) { Object.assign(cur, v, { updated_at: nowIso() }); save(); return { data: [cur], error: null }; }
          v.updated_at = nowIso();
        }
        if (this.table === 'reviews') {
          const p = db.professionals.find((x) => x.id === v.professional_id);
          if (!p) return { data: null, error: { message: 'Perfil não encontrado' } };
          if (p.user_id === me()) return { data: null, error: { message: 'Você não pode avaliar o próprio perfil' } };
          if (table.some((r) => r.professional_id === v.professional_id && r.user_id === me())) return { data: null, error: { message: 'duplicado', code: '23505' } };
          const mod = moderationCheck(v.comment);
          if (mod && mod !== 'review') return { data: null, error: { message: MOD_MSG[mod] } };
          Object.assign(v, { user_id: me(), hidden: mod === 'review', created_at: nowIso(), updated_at: nowIso() });
          table.push(v);
          recalcRating(v.professional_id);
          save();
          return { data: [v], error: null };
        }
        if ((this.table === 'favorites' || this.table === 'blocks') && table.some((r) => r.user_id === v.user_id && r.professional_id === v.professional_id)) {
          return { data: null, error: { message: 'duplicado', code: '23505' } };
        }
        if (this.table === 'reports') Object.assign(v, { id: uid(), status: 'open', created_at: nowIso() });
        if (!v.created_at) v.created_at = nowIso();
        table.push(v);
      }
      save();
      return { data: items, error: null };
    }

    const hit = table.filter((r) => this.matches(r) && this.visible(r));

    if (this.op === 'update') {
      // mesmas travas do banco: o auxiliar só faz o que foi marcado e nunca mexe em administradores
      if (this.table === 'members' && isAdmin() && !isSuper()) {
        for (const r of hit) {
          if (r.user_id === me()) continue;
          if (r.role === 'super_admin' || r.role === 'assistant') return { data: null, error: { message: 'Somente o administrador geral altera o cadastro de administradores' } };
          const to = this.payload.status;
          if (to && to !== r.status) {
            const entry = (r.status === 'pending' && ['approved', 'rejected'].includes(to)) || (r.status === 'rejected' && to === 'approved');
            const susp = to === 'suspended' || (r.status === 'suspended' && to === 'approved');
            if (entry && !can('approve')) return { data: null, error: { message: 'Você não tem permissão para aprovar entradas.' } };
            if (susp && !can('delete')) return { data: null, error: { message: 'Somente o administrador geral suspende ou exclui. Faça um pedido de remoção.' } };
            if (!entry && !susp) return { data: null, error: { message: 'Mudança de situação não permitida.' } };
          }
        }
      }
      if (this.table === 'professionals' && !(can('approve') || can('moderate')) && hit.some((r) => r.user_id !== me())) {
        return { data: null, error: { message: 'Você não tem permissão para alterar este perfil.' } };
      }
      if (this.table === 'professionals') {
        for (const r of hit) {
          if (r.user_id !== me()) continue;
          const mod = moderationCheck(proText({ ...r, ...this.payload }));
          if (mod && mod !== 'review') return { data: null, error: { message: MOD_MSG[mod] } };
        }
      }
      if (this.table === 'platform_settings' && !isSuper()) return { data: [], error: null };
      if (this.table === 'image_reviews' || this.table === 'profile_events') return { data: [], error: null };
      if (this.table === 'admin_log' || this.table === 'removal_requests' || this.table === 'feedback') return { data: [], error: null };
      if (this.table === 'message_templates' && !isSuper()) return { data: [], error: null };
      if (this.table === 'reviews') {
        for (const r of hit) {
          if (r.user_id === me()) Object.assign(r, { service: this.payload.service ?? r.service, quality: this.payload.quality ?? r.quality, comment: 'comment' in this.payload ? this.payload.comment : r.comment, updated_at: nowIso() });
          else if (can('moderate') && 'hidden' in this.payload) r.hidden = !!this.payload.hidden;
          if (r.user_id === me() && moderationCheck(r.comment) === 'review') r.hidden = true;
          recalcRating(r.professional_id);
        }
        save();
        return { data: hit, error: null };
      }
      for (const r of hit) {
        const before = { ...r };
        Object.assign(r, this.payload);
        // mesmas proteções dos gatilhos do banco
        if (this.table === 'professionals' && r.user_id === me()) {
          const mod = moderationCheck(proText(r));
          r.moderation_note = mod === 'review' ? 'O robô encontrou termos para revisar.' : null;
          queueImages(r);
        }
        if (this.table === 'professionals' && !(can('approve') || can('moderate'))) {
          Object.assign(r, { status: r.status === 'draft' ? 'draft' : 'pending', reject_reason: null, updated_at: nowIso() });
        }
        if (this.table === 'professionals') {
          Object.assign(r, { rating_avg: before.rating_avg, rating_service: before.rating_service, rating_quality: before.rating_quality, rating_count: before.rating_count });
        }
        if (this.table === 'members' && (!isAdmin() || r.user_id === me()) && !(isSuper() && r.user_id === me())) {
          Object.assign(r, { status: before.status, role: before.role, kind: before.kind, invited_by: before.invited_by });
          for (const k of PERMS) r[k] = before[k];
          if (r.full_name !== before.full_name && moderationCheck(r.full_name)) r.full_name = before.full_name;
        }
        if (this.table === 'members' && isAdmin() && !isSuper() && r.user_id !== me()) {
          Object.assign(r, { role: before.role, full_name: before.full_name, phone: before.phone });
          for (const k of PERMS) r[k] = before[k];
          if (r.kind !== before.kind && !(before.kind === 'guest' && r.kind === 'member' && can('approve'))) r.kind = before.kind;
        }
        // histórico
        if (this.table === 'members' && r.user_id !== me()) {
          if (r.status !== before.status)
            logAdmin(
              before.status === 'pending' && r.status === 'approved' ? 'aprovou a entrada de'
                : before.status === 'pending' && r.status === 'rejected' ? 'recusou a entrada de'
                : r.status === 'suspended' ? 'suspendeu' : r.status === 'approved' ? 'reativou' : 'alterou a situação de',
              r.full_name
            );
          if (r.role !== before.role)
            logAdmin(({ member: 'removeu da administração', assistant: 'nomeou administrador auxiliar', super_admin: 'nomeou administrador geral' } as Record<string, string>)[r.role] ?? 'alterou o papel de', r.full_name);
          if (['perm_approve', 'perm_moderate', 'perm_delete', 'perm_feedback', 'perm_phone'].some((k) => !!r[k] !== !!before[k])) logAdmin('alterou as permissões de', r.full_name);
          if (r.kind !== before.kind) logAdmin('tornou membro o convidado', r.full_name);
          if (!!r.can_message !== !!before.can_message) logAdmin(r.can_message ? 'liberou avisos para' : 'bloqueou os avisos de', r.full_name);
        }
        if (this.table === 'professionals' && r.user_id !== me() && r.status !== before.status) {
          logAdmin(
            ({ published: 'publicou o perfil de', rejected: 'recusou o perfil de', hidden: 'ocultou o perfil de' } as Record<string, string>)[r.status] ?? 'alterou o perfil de',
            r.display_name,
            r.reject_reason ?? null
          );
        }
        if (this.table === 'invites' && !isAdmin()) Object.assign(r, before);
        if (this.table === 'congregations' && !staffFor(r.id)) Object.assign(r, before);
        if (this.table === 'members' && !isAdmin()) r.congregation_id = before.congregation_id;
        if (this.table === 'professionals' && r.user_id === me()) r.congregation_id = myMember()?.congregation_id ?? null;
      }
      save();
      return { data: hit, error: null };
    }

    if (this.op === 'delete') {
      if (['congregations', 'admin_log', 'removal_requests', 'platform_settings', 'image_reviews', 'profile_events'].includes(this.table) && !isSuper()) return { data: [], error: null };
      if (this.table === 'members' && !(isSuper() || (can('delete') && hit.every((r) => r.role === 'member')))) return { data: [], error: null };
      if (this.table === 'professionals' && !(isSuper() || can('delete'))) return { data: [], error: null };
      if (this.table === 'announcements' && !isSuper() && hit.some((r) => r.sender_id !== me())) return { data: [], error: null };
      if (this.table === 'reviews' && !isSuper() && hit.some((r) => r.user_id !== me())) return { data: [], error: null };
      if (this.table === 'reviews') setTimeout(() => { hit.forEach((r) => recalcRating(r.professional_id)); save(); }, 0);
      if (this.table === 'announcements') db.announcement_reads = db.announcement_reads.filter((x) => !hit.some((r) => r.id === x.announcement_id));
      const ids = new Set(hit.map((r) => r.id ?? r));
      (db as any)[this.table] = table.filter((r) => !hit.includes(r));
      if (this.table === 'professionals') {
        db.favorites = db.favorites.filter((f) => !ids.has(f.professional_id));
        db.blocks = db.blocks.filter((f) => !ids.has(f.professional_id));
      }
      save();
      return { data: hit, error: null };
    }

    // select
    let out = hit.map((r) => ({ ...r }));
    const join = /(\w+):professionals\(/.exec(this.cols);
    if (join) {
      out = out.map((r) => {
        const p = db.professionals.find((x) => x.id === r.professional_id);
        const ok = p && (p.user_id === me() || isAdmin() || (p.status === 'published' && p.church_id === myMember()?.church_id));
        return { ...r, [join[1]]: ok ? { ...p } : null };
      });
    }
    if (this.orderBy) {
      const { col, asc } = this.orderBy;
      out.sort((a, b) => String(a[col] ?? '').localeCompare(String(b[col] ?? ''), 'pt-BR') * (asc ? 1 : -1));
    }
    if (this.limitN != null) out = out.slice(0, this.limitN);
    if (this.headOnly) return { data: null, error: null, count: out.length };
    if (this.single) return { data: out[0] ?? null, error: null };
    return { data: out, error: null, count: out.length };
  }
}


// ---------- login ----------
type Listener = (event: string, session: any) => void;
const listeners = new Set<Listener>();
const emit = (event: string) => listeners.forEach((l) => l(event, db.session));

const auth = {
  async getSession() {
    return { data: { session: db.session }, error: null };
  },
  onAuthStateChange(cb: Listener) {
    listeners.add(cb);
    return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } };
  },
  async signInWithOtp(_: { phone: string }) {
    await new Promise((r) => setTimeout(r, 400));
    return { data: {}, error: null };
  },
  async verifyOtp({ phone, token }: { phone: string; token: string }) {
    await new Promise((r) => setTimeout(r, 400));
    if (!/^\d{6}$/.test(token)) return { data: null, error: { message: 'Código inválido' } };
    const id = `user-${phone.replace(/\D/g, '')}`;
    db.session = { access_token: 'demo', user: { id, phone: phone.replace(/\D/g, '') } };
    save();
    emit('SIGNED_IN');
    return { data: { session: db.session }, error: null };
  },
  async signOut() {
    db.session = null;
    save();
    emit('SIGNED_OUT');
    return { error: null };
  },
  startAutoRefresh() {},
  stopAutoRefresh() {},
};

// ---------- funções do banco ----------
async function rpc(name: string, args: Row = {}): Promise<Result> {
  await new Promise((r) => setTimeout(r, 250));
  if (!me()) return { data: null, error: { message: 'não autenticado' } };
  if (name === 'join_platform' || name === 'join_church') {
    const full = String(args.p_full_name ?? '').trim();
    if (full.length < 2) return { data: null, error: { message: 'Digite o seu nome' } };
    if (moderationCheck(full)) return { data: null, error: { message: 'Revise o nome: há palavras não permitidas.' } };
    const m = myMember();
    // Na demonstração, quem toca em "Quero fazer parte!" já é aprovado como administrador geral, para ver todas as telas.
    const row = { user_id: me(), church_id: CHURCH.id, full_name: full, phone: db.session.user.phone, status: 'approved', role: 'super_admin', kind: 'member', invited_by: null, congregation_id: null, can_message: true, founder: true, terms_version: null, created_at: nowIso() };
    if (m) Object.assign(m, row);
    else db.members.push(row);
    save();
    return { data: CHURCH.id, error: null };
  }
  if (name === 'accept_terms') {
    const m = myMember();
    if (m) Object.assign(m, { terms_version: String(args.p_version ?? '').slice(0, 20), terms_accepted_at: nowIso() });
    save();
    return { data: null, error: null };
  }
  if (name === 'accept_confidentiality') {
    const m = myMember();
    if (m && (m.role === 'assistant' || m.role === 'super_admin')) m.confidentiality_accepted_at = nowIso();
    save();
    return { data: null, error: null };
  }
  if (name === 'member_phone') {
    const t = db.members.find((x) => x.user_id === args.p_user);
    if (!t) return { data: null, error: null };
    if (t.user_id === me() || can('phone')) return { data: t.phone, error: null };
    if (isAdmin()) return { data: `•••• ${String(t.phone ?? '').slice(-4)}`, error: null };
    return { data: null, error: null };
  }
  if (name === 'decide_image') {
    const img = db.image_reviews.find((x) => x.path === args.p_path);
    if (!img) return { data: null, error: { message: 'Imagem não encontrada' } };
    if (!can('moderate')) return { data: null, error: { message: 'Sem permissão' } };
    Object.assign(img, { status: args.p_approve ? 'approved' : 'rejected', reason: args.p_reason ?? null, checked_by: myMember()?.full_name, checked_at: nowIso() });
    const owner = db.members.find((x) => x.user_id === img.user_id);
    if (!args.p_approve) {
      for (const p of db.professionals.filter((x) => x.user_id === img.user_id)) {
        if (p.photo_path === img.path) p.photo_path = null;
        p.banner_paths = (p.banner_paths ?? []).filter((x: string) => x !== img.path);
      }
    }
    logAdmin(args.p_approve ? 'liberou uma imagem de' : 'recusou uma imagem de', owner?.full_name ?? null, args.p_reason ?? null);
    save();
    return { data: null, error: null };
  }
  if (name === 'log_profile_event') {
    db.profile_events.push({ professional_id: args.p_professional, viewer_id: me(), kind: args.p_kind === 'contact' ? 'contact' : 'view', created_at: nowIso() });
    if (db.profile_events.length > 500) db.profile_events = db.profile_events.slice(-500);
    save();
    return { data: null, error: null };
  }
  if (name === 'my_profile_stats') {
    const mine = new Set(db.professionals.filter((p) => p.user_id === me()).map((p) => p.id));
    const ev = db.profile_events.filter((e) => mine.has(e.professional_id) && e.viewer_id !== me());
    return {
      data: { views_30d: ev.filter((e) => e.kind === 'view').length + 34, contacts_30d: ev.filter((e) => e.kind === 'contact').length + 8, people_30d: new Set(ev.map((e) => e.viewer_id)).size + 21 },
      error: null,
    };
  }
  if (name === 'join_by_invite') {
    const code = String(args.p_code ?? '').trim().toUpperCase().replace(/-/g, '');
    const inv = db.invites.find((i) => i.code === code);
    if (!inv || inv.revoked || inv.expires_at < nowIso()) return { data: null, error: { message: 'Convite inválido ou vencido' } };
    const reusable = inv.code === DEMO_INVITE;
    if (!reusable && inv.used_by && inv.used_by !== me()) return { data: null, error: { message: 'Este convite já foi usado' } };
    const m = myMember();
    if (m && !['pending', 'rejected'].includes(m.status)) return { data: inv.church_id, error: null };
    if (moderationCheck(String(args.p_full_name ?? ''))) return { data: null, error: { message: 'Revise o nome: há palavras não permitidas.' } };
    const row = { user_id: me(), church_id: inv.church_id, full_name: args.p_full_name, phone: db.session.user.phone, status: 'pending', role: 'member', kind: 'guest', invited_by: inv.inviter_id, congregation_id: null, terms_version: null, founder: true, created_at: nowIso() };
    if (m) Object.assign(m, row);
    else db.members.push(row);
    if (!reusable) Object.assign(inv, { used_by: me(), used_at: nowIso() });
    save();
    return { data: inv.church_id, error: null };
  }
  if (name === 'create_invite') {
    const m = myMember();
    if (m?.status !== 'approved' || m.kind !== 'member') return { data: null, error: { message: 'Só membros aprovados podem convidar' } };
    const open = db.invites.filter((i) => i.inviter_id === me() && !i.used_by && !i.revoked && i.expires_at > nowIso());
    if (open.length >= 10) return { data: null, error: { message: 'Limite de 10 convites em aberto' } };
    let code = genCode();
    while (db.invites.some((i) => i.code === code)) code = genCode();
    db.invites.push({ id: uid(), code, church_id: m.church_id, inviter_id: me(), invitee_name: String(args.p_name ?? '').trim() || null, used_by: null, used_at: null, revoked: false, expires_at: new Date(Date.now() + 30 * 864e5).toISOString(), created_at: nowIso() });
    save();
    return { data: code, error: null };
  }
  if (name === 'revoke_invite') {
    const inv = db.invites.find((i) => i.id === args.p_id);
    // o convite de teste da demonstração não pode ser cancelado, para você sempre conseguir testar como convidado
    if (inv && inv.code !== DEMO_INVITE && !inv.used_by && (inv.inviter_id === me() || isAdmin())) inv.revoked = true;
    save();
    return { data: null, error: null };
  }
  if (name === 'my_church_info') {
    const m = myMember();
    if (!m) return { data: null, error: null };
    const inviter = db.members.find((x) => x.user_id === m.invited_by);
    return {
      data: { name: CHURCH.name, welcome_message: db.welcome, inviter_name: inviter?.full_name ?? null, congregation_id: null, congregation_name: null },
      error: null,
    };
  }
  if (name === 'set_welcome_message') {
    if (!isAdmin()) return { data: null, error: { message: 'Sem permissão' } };
    db.welcome = String(args.p_message ?? '').trim() || null;
    db.churches[0].welcome_message = db.welcome;
    save();
    return { data: null, error: null };
  }
  if (name === 'request_removal') {
    const t = db.members.find((x) => x.user_id === args.p_member);
    if (!t || !staffFor(t.congregation_id)) return { data: null, error: { message: 'Sem permissão' } };
    if (t.user_id === me()) return { data: null, error: { message: 'Você não pode pedir a própria remoção por aqui' } };
    if (t.role === 'super_admin') return { data: null, error: { message: 'Não é possível pedir a remoção do administrador geral' } };
    if (String(args.p_reason ?? '').trim().length < 3) return { data: null, error: { message: 'Explique o motivo do pedido' } };
    if (db.removal_requests.some((q) => q.member_id === t.user_id && q.status === 'pending')) return { data: null, error: { message: 'Já existe um pedido em análise para esta pessoa' } };
    const id = uid();
    db.removal_requests.unshift({ id, church_id: CHURCH.id, member_id: t.user_id, requested_by: me(), reason: String(args.p_reason).trim(), kind: 'remocao', due_at: null, status: 'pending', decided_by: null, decision_note: null, decided_at: null, created_at: nowIso() });
    logAdmin('pediu a remoção de', t.full_name, String(args.p_reason).trim());
    save();
    return { data: id, error: null };
  }
  if (name === 'decide_removal') {
    const q = db.removal_requests.find((x) => x.id === args.p_id && x.status === 'pending');
    if (!q) return { data: null, error: { message: 'Pedido não encontrado ou já decidido' } };
    const target = db.members.find((x) => x.user_id === q.member_id);
    if (!(isSuper() || (can('delete') && target?.role === 'member'))) return { data: null, error: { message: 'Somente o administrador geral (ou um auxiliar com permissão de excluir) decide este pedido' } };
    Object.assign(q, { status: args.p_approve ? 'approved' : 'denied', decided_by: me(), decided_at: nowIso(), decision_note: String(args.p_note ?? '').trim() || null });
    const t = db.members.find((x) => x.user_id === q.member_id);
    const exclusion = q.kind === 'exclusao_conta';
    logAdmin(
      exclusion ? (args.p_approve ? 'excluiu a conta (a pedido) de' : 'negou a exclusão da conta de') : args.p_approve ? 'aprovou a remoção de' : 'negou a remoção de',
      t?.full_name ?? null,
      q.decision_note
    );
    if (args.p_approve && t) {
      if (exclusion) {
        const id = t.user_id;
        const mine = db.professionals.filter((p) => p.user_id === id).map((p) => p.id);
        db.members = db.members.filter((x) => x.user_id !== id);
        db.professionals = db.professionals.filter((p) => p.user_id !== id);
        db.reviews = db.reviews.filter((r) => r.user_id !== id && !mine.includes(r.professional_id));
        db.favorites = db.favorites.filter((f) => f.user_id !== id && !mine.includes(f.professional_id));
        db.invites = db.invites.filter((i) => i.inviter_id !== id);
      } else t.status = 'suspended';
    }
    save();
    return { data: null, error: null };
  }
  if (name === 'request_account_deletion') {
    const m = myMember();
    if (!m) return { data: null, error: { message: 'não autenticado' } };
    const cur = db.removal_requests.find((q) => q.member_id === me() && q.kind === 'exclusao_conta' && q.status === 'pending');
    if (cur) return { data: cur.id, error: null };
    const id = uid();
    db.removal_requests.unshift({ id, church_id: CHURCH.id, member_id: me(), requested_by: me(), reason: String(args.p_reason ?? '').trim() || 'A pessoa pediu para excluir a própria conta.', kind: 'exclusao_conta', due_at: new Date(Date.now() + 15 * 864e5).toISOString(), status: 'pending', decided_by: null, decision_note: null, decided_at: null, created_at: nowIso() });
    logAdmin('pediu a exclusão da própria conta', m.full_name);
    save();
    return { data: id, error: null };
  }
  if (name === 'count_announcement_recipients' || name === 'send_announcement') {
    const m = myMember();
    if (!can('message')) return { data: null, error: { message: 'Você não tem permissão para enviar avisos. Peça ao administrador geral.' } };
    const audience = String(args.p_audience ?? 'all');
    if (audience !== 'all' && !audience.split(',').every((g) => ['admins', 'members', 'guests', 'professionals'].includes(g))) return { data: null, error: { message: 'Grupo de destinatários inválido' } };
    const a = {
      church_id: isSuper() ? args.p_church ?? null : m!.church_id,
      congregation_id: null,
      audience,
      category: audience.includes('professionals') ? args.p_category || null : null,
    };
    const n = db.members.filter((x) => x.user_id !== me() && audienceMatch(x, a, db.professionals)).length;
    if (name === 'count_announcement_recipients') return { data: n, error: null };
    const title = String(args.p_title ?? '').trim();
    const body = String(args.p_body ?? '').trim();
    if (title.length < 2) return { data: null, error: { message: 'Escreva o título do aviso' } };
    if (body.length < 2) return { data: null, error: { message: 'Escreva a mensagem' } };
    const id = uid();
    db.announcements.unshift({ id, ...a, sender_id: me(), sender_name: m?.full_name ?? null, title: title.slice(0, 80), body: body.slice(0, 1000), recipients: n, created_at: nowIso() });
    logAdmin('enviou o aviso', title, `${n} destinatário(s)`);
    save();
    return { data: { id, recipients: n }, error: null };
  }
  if (name === 'mark_announcement_read') {
    const a = db.announcements.find((x) => x.id === args.p_id);
    if (a && audienceMatch(myMember(), a, db.professionals) && !db.announcement_reads.some((r) => r.announcement_id === a.id && r.user_id === me())) {
      db.announcement_reads.push({ announcement_id: a.id, user_id: me(), read_at: nowIso() });
      save();
    }
    return { data: null, error: null };
  }
  if (name === 'unread_announcements') {
    const m = myMember();
    const n = db.announcements.filter(
      (a) => a.sender_id !== me() && audienceMatch(m, a, db.professionals) && !db.announcement_reads.some((r) => r.announcement_id === a.id && r.user_id === me())
    ).length;
    return { data: n, error: null };
  }
  if (name === 'save_push_token') return { data: null, error: null };
  if (name === 'record_offering') {
    const cents = ({ oferta_10: 1000, oferta_25: 2500, oferta_50: 5000, oferta_100: 10000 } as Record<string, number>)[args.p_product];
    if (!cents) return { data: null, error: { message: 'Oferta inválida' } };
    const id = uid();
    db.offerings.unshift({ id, user_id: me(), church_id: CHURCH.id, product_id: args.p_product, amount_cents: cents, purpose: String(args.p_purpose ?? '').trim() || null, monthly: !!args.p_monthly, platform: args.p_platform ?? null, transaction_id: args.p_transaction ?? null, created_at: nowIso() });
    save();
    return { data: id, error: null };
  }
  if (name === 'review_authors') {
    const list = db.reviews.filter((r) => r.professional_id === args.p_professional).map((r) => ({
      user_id: r.user_id,
      first_name: String(db.members.find((m) => m.user_id === r.user_id)?.full_name ?? 'Usuário').split(' ').find((w: string) => !/^(pr|dr|dra)\.?$/i.test(w)) ?? 'Usuário',
    }));
    return { data: list, error: null };
  }
  if (name === 'send_feedback') {
    const m = myMember();
    if (m?.status !== 'approved') return { data: null, error: { message: 'Sem permissão' } };
    const msg = String(args.p_message ?? '').trim();
    if (msg.length < 3) return { data: null, error: { message: 'Escreva a sua mensagem' } };
    const id = uid();
    db.feedback.unshift({ id, church_id: m.church_id, user_id: me(), target: args.p_target === 'platform' ? 'platform' : 'church', kind: args.p_kind || 'duvida', message: msg.slice(0, 1000), status: 'open', reply: null, replied_by: null, replied_by_name: null, replied_at: null, reply_seen: false, created_at: nowIso() });
    save();
    return { data: id, error: null };
  }
  if (name === 'reply_feedback') {
    const f = db.feedback.find((x) => x.id === args.p_id);
    if (!f || !(isSuper() || (f.target === 'church' && can('feedback')))) return { data: null, error: { message: 'Sem permissão' } };
    const reply = String(args.p_reply ?? '').trim();
    if (args.p_close && !reply) { f.status = 'closed'; save(); return { data: null, error: null }; }
    if (reply.length < 2) return { data: null, error: { message: 'Escreva a resposta' } };
    Object.assign(f, { reply, status: args.p_close ? 'closed' : 'answered', replied_by: me(), replied_by_name: myMember()?.full_name ?? null, replied_at: nowIso(), reply_seen: false });
    logAdmin('respondeu a mensagem de', db.members.find((x) => x.user_id === f.user_id)?.full_name ?? null);
    save();
    return { data: null, error: null };
  }
  if (name === 'mark_feedback_seen') {
    for (const f of db.feedback) if (f.user_id === me() && f.reply) f.reply_seen = true;
    save();
    return { data: null, error: null };
  }
  if (name === 'my_church_code') {
    const m = myMember();
    return { data: m?.status === 'approved' && m.kind === 'member' ? CHURCH.code : null, error: null };
  }
  if (name === 'my_church_name') return { data: myMember() ? CHURCH.name : null, error: null };
  if (name === 'delete_my_account') {
    if (!isSuper()) return { data: null, error: { message: 'Peça a exclusão da conta: o administrador atende em até 15 dias' } };
    const id = me();
    const mine = db.professionals.filter((p) => p.user_id === id).map((p) => p.id);
    db.members = db.members.filter((m) => m.user_id !== id);
    db.professionals = db.professionals.filter((p) => p.user_id !== id);
    db.favorites = db.favorites.filter((f) => f.user_id !== id && !mine.includes(f.professional_id));
    db.blocks = db.blocks.filter((f) => f.user_id !== id && !mine.includes(f.professional_id));
    db.invites = db.invites.filter((i) => i.inviter_id !== id);
    for (const k of Object.keys(db.files)) if (k.startsWith(`${id}/`)) delete db.files[k];
    save();
    return { data: null, error: null };
  }
  // ---------- versão 2026-12.3 ----------
  if (name === 'log_access') return { data: null, error: null }; // a demonstração não tem servidor: não há IP a registrar
  if (name === 'record_age_check') {
    const m = myMember();
    if (m) Object.assign(m, { age_status: args.p_status ?? 'unknown', age_checked_at: nowIso() });
    save();
    return { data: args.p_status ?? 'unknown', error: null };
  }
  if (name === 'my_professional') return { data: db.professionals.find((p) => p.user_id === me()) ?? null, error: null };
  if (name === 'professional_contacts') {
    const p = db.professionals.find((x) => x.id === args.p_id);
    return { data: p ? { whatsapp: p.whatsapp, phone: p.phone, email: p.email } : null, error: null };
  }
  if (name === 'submit_report') {
    const cat = String(args.p_category ?? 'outro');
    const sev = ['menor', 'conteudo_intimo', 'crime_grave'].includes(cat) ? 'critica' : ['golpe', 'falso'].includes(cat) ? 'alta' : 'normal';
    const protocol = `DEN-2026-${String(db.reports.length + 1).padStart(6, '0')}`;
    const pro = db.professionals.find((x) => x.id === args.p_professional);
    const hidden = sev === 'critica' && pro?.status === 'published';
    if (hidden && pro) Object.assign(pro, { status: 'hidden', moderation_note: `Oculto preventivamente por denúncia grave, aguardando análise (${protocol}).` });
    db.reports.push({ id: uid(), protocol, reporter_id: me(), professional_id: args.p_professional, reason: cat, category: cat, severity: sev, details: args.p_details ?? null, status: 'open', auto_hidden: hidden, fraudulent: false, review_user_id: args.p_review_user ?? null, created_at: nowIso() });
    save();
    return { data: { protocol, severity: sev, hidden }, error: null };
  }
  if (name === 'decide_report') {
    if (!can('moderate')) return { data: null, error: { message: 'Você não tem permissão para tratar denúncias.' } };
    const r = db.reports.find((x) => x.id === args.p_id);
    if (!r) return { data: null, error: { message: 'Denúncia não encontrada' } };
    const d = String(args.p_decision);
    if (['hide', 'dismiss_fraud'].includes(d) && String(args.p_note ?? '').trim().length < 5) return { data: null, error: { message: 'Escreva o motivo da decisão.' } };
    const pro = db.professionals.find((x) => x.id === r.professional_id);
    if (d === 'hide' && pro) Object.assign(pro, { status: 'hidden', moderation_note: `Oculto por denúncia (${r.protocol}): ${args.p_note}` });
    if (['dismiss', 'dismiss_fraud'].includes(d) && r.auto_hidden && pro?.status === 'hidden') Object.assign(pro, { status: 'published', moderation_note: null });
    Object.assign(r, { status: d === 'in_review' ? 'in_review' : d === 'hide' ? 'resolved' : 'dismissed', fraudulent: d === 'dismiss_fraud' || r.fraudulent, resolution: args.p_note ?? null });
    logAdmin('tratou a denúncia', r.protocol, d);
    save();
    return { data: null, error: null };
  }
  if (name === 'report_history') {
    const list = db.reports.filter((x) => x.professional_id === args.p_professional);
    return { data: { total: list.length, procedentes: list.filter((x) => x.status === 'resolved').length, falsas: list.filter((x) => x.fraudulent).length }, error: null };
  }
  if (name === 'submit_appeal') {
    const protocol = `CON-2026-${String(db.appeals.length + 1).padStart(6, '0')}`;
    db.appeals.push({ id: uid(), protocol, user_id: me(), kind: args.p_kind, ref_id: args.p_ref ?? null, content: args.p_content ?? null, message: args.p_message, status: 'open', created_at: nowIso() });
    save();
    return { data: protocol, error: null };
  }
  if (name === 'decide_appeal') {
    if (!can('moderate')) return { data: null, error: { message: 'Sem permissão' } };
    const a = db.appeals.find((x) => x.id === args.p_id);
    if (!a) return { data: null, error: { message: 'Contestação não encontrada' } };
    Object.assign(a, { status: args.p_accept ? 'accepted' : 'rejected', decision: args.p_decision, decided_at: nowIso() });
    if (args.p_accept && a.kind === 'perfil_oculto') for (const p of db.professionals.filter((x) => x.user_id === a.user_id && x.status === 'hidden')) Object.assign(p, { status: 'published', moderation_note: null });
    logAdmin(args.p_accept ? 'aceitou a contestação' : 'negou a contestação', a.protocol, null);
    save();
    return { data: null, error: null };
  }
  if (name === 'accept_legal') {
    const m = myMember();
    db.legal_acceptances.push({ id: uid(), user_id: me(), terms_version: args.p_terms_version, privacy_version: args.p_privacy_version, terms_hash: args.p_terms_hash, privacy_hash: args.p_privacy_hash, age_declared: !!args.p_age_declared, marketing: !!args.p_marketing, accepted_at: nowIso() });
    if (m) Object.assign(m, { terms_version: args.p_terms_version, terms_accepted_at: nowIso(), marketing_opt_in: !!args.p_marketing });
    save();
    return { data: null, error: null };
  }
  if (name === 'record_consent') return { data: null, error: null };
  if (name === 'set_ad_rule') {
    if (!isSuper()) return { data: null, error: { message: 'Somente o administrador geral altera as regras de publicidade.' } };
    let r = db.ad_rules.find((x) => x.category === args.p_category);
    if (!r) db.ad_rules.push((r = { category: args.p_category }));
    r[String(args.p_field)] = !!args.p_value;
    if (args.p_field === 'allow_discount' && !args.p_value) for (const p of db.professionals.filter((x) => x.category === args.p_category)) p.discount_pct = 0;
    logAdmin('alterou a regra de publicidade de', String(args.p_category), `${args.p_field} = ${args.p_value}`);
    save();
    return { data: null, error: null };
  }
  if (name === 'set_marketing') {
    const m = myMember();
    if (m) m.marketing_opt_in = !!args.p_on;
    save();
    return { data: null, error: null };
  }
  return { data: null, error: { message: `função ${name} não existe na demonstração` } };
}

// ---------- fotos ----------
function toBase64(buf: ArrayBuffer) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return globalThis.btoa(bin);
}

const storage = {
  from(_bucket: string) {
    return {
      async upload(path: string, body: ArrayBuffer) {
        db.files[path] = `data:image/jpeg;base64,${toBase64(body)}`;
        save();
        return { data: { path }, error: null };
      },
      async remove(paths: string[]) {
        for (const p of paths) delete db.files[p];
        save();
        return { data: null, error: null };
      },
      async list(prefix: string) {
        return { data: Object.keys(db.files).filter((k) => k.startsWith(`${prefix}/`)).map((k) => ({ name: k.slice(prefix.length + 1) })), error: null };
      },
      async createSignedUrls(paths: string[]) {
        return {
          data: paths.map((p) => ({ path: p, signedUrl: p.startsWith('demo/') ? DEMO_IMAGES[p.slice(5)] ?? null : db.files[p] ?? null })),
          error: null,
        };
      },
    };
  },
};

export function createDemoClient() {
  return { auth, rpc, storage, from: (table: string) => new Query(table as keyof DB) };
}

/** Recomeça a demonstração do zero. */
export function resetDemo() {
  Object.assign(db, fresh());
  save();
  emit('SIGNED_OUT');
}
