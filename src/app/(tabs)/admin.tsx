import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AdminMfa, sessionLevel } from '../../components/AdminMfa';
import { APPEAL_TITLE, type AppealKind } from '../../lib/appeal';
import { AGE_SOURCE_LABEL } from '../../lib/age';
import { PageTop } from '../../components/HeaderLogo';
import { Avatar } from '../../components/ProfessionalCard';
import { Button, Chip, EmptyState, Field, Notice, SectionTitle } from '../../components/ui';
import { notifyAdminChanged } from '../../lib/admin';
import { showAlert } from '../../lib/alert';
import { canSendAnnouncements } from '../../lib/announcements';
import { FEEDBACK_KINDS } from '../../lib/feedback';
import { servicesOf } from '../../lib/taxonomy';
import { useAuth } from '../../lib/auth';
import { categoryLabel, CATEGORIES, REPORT_LABEL } from '../../lib/constants';
import { maskPhone, onlyDigits, openUrl, toE164 } from '../../lib/format';
import { listMyImages, removeImages, signedUrls } from '../../lib/images';
import { formatCode } from '../../lib/invite';
import { appLinkHttps, fillTemplate, firstName, useTemplates } from '../../lib/messages';
import { loadSettings, usePlatformSettings } from '../../lib/settings';
import {
  hasPerm,
  MEMBER_COLS,
  PERM_LABEL,
  supabase,
  type AdminLogEntry,
  type Invite,
  type Feedback,
  type Member,
  type PlatformSettings,
  type Professional,
  type Review,
  ROLE_LABEL,
  type RemovalRequest,
  PRO_COLS,
} from '../../lib/supabase';
import { font, radius, space, type, useColors } from '../../lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];
type Tab = 'entradas' | 'perfis' | 'robo' | 'denuncias' | 'mensagens' | 'pedidos' | 'pessoas' | 'registro' | 'config';
type Report = {
  id: string;
  protocol: string | null;
  reason: string;
  category: string;
  severity: 'critica' | 'alta' | 'normal';
  status: 'open' | 'in_review' | 'resolved' | 'dismissed';
  details: string | null;
  reporter_name: string | null;
  reporter_contact: string | null;
  target_link: string | null;
  auto_hidden: boolean;
  review_user_id: string | null;
  created_at: string;
  professional_id: string | null;
  professional: Pick<Professional, 'id' | 'display_name' | 'profession' | 'status' | 'church_id'> | null;
};
const AD_FIELDS: [string, string][] = [
  ['allow_discount', 'Selo de desconto (em uso no app)'],
  ['allow_price', 'Divulgar preços'],
  ['allow_promotions', 'Promoções'],
  ['allow_testimonials', 'Depoimentos de clientes'],
  ['allow_client_photos', 'Fotos de clientes ou pacientes'],
  ['allow_before_after', 'Imagens de antes e depois'],
  ['allow_titles', 'Títulos profissionais'],
  ['allow_registration', 'Registro no conselho'],
  ['allow_result_promises', 'Promessa de resultado'],
  ['allow_sponsored', 'Destaque patrocinado'],
];
type Appeal = { id: string; protocol: string; user_id: string; kind: string; ref_id: string | null; content: string | null; message: string; status: string; created_at: string };
type ImageReview = { path: string; user_id: string; status: 'pending' | 'approved' | 'rejected'; reason: string | null; checked_by: string | null; created_at: string };
type PromptConfig = {
  title: string;
  label: string;
  placeholder: string;
  confirm: string;
  danger?: boolean;
  required?: boolean;
  onDone: (text: string) => void;
};

const when = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 864e5);
  return days <= 0 ? 'hoje' : days === 1 ? 'ontem' : `há ${days} dias`;
};
const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** Termo de confidencialidade que o auxiliar aceita no primeiro acesso. */
const CONFIDENTIALITY = [
  'Como administrador auxiliar do Talentos do Pai, comprometo-me a:',
  '• usar os dados dos usuários só para administrar o app (aprovar, moderar e responder);',
  '• não copiar, fotografar, anotar ou repassar nomes, celulares ou outros dados a ninguém;',
  '• não usar os contatos para vendas, campanhas ou assuntos pessoais;',
  '• avisar o administrador geral na hora se perceber vazamento, invasão ou uso indevido;',
  '• tratar cada pessoa com respeito e decidir com imparcialidade.',
  'Sei que minhas ações ficam registradas e que o descumprimento leva à perda do acesso, sem prejuízo das medidas legais (LGPD).',
].join('\n');

export default function Admin() {
  const c = useColors();
  const router = useRouter();
  const { member, churchInfo, refreshMember, isSuperAdmin } = useAuth();
  const template = useTemplates();
  const platform = usePlatformSettings();
  const [tab, setTab] = useState<Tab>('entradas');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const churchId = member?.church_id ?? '';
  const can = {
    approve: hasPerm(member, 'approve'),
    moderate: hasPerm(member, 'moderate'),
    del: hasPerm(member, 'delete'),
    feedback: hasPerm(member, 'feedback'),
    phone: hasPerm(member, 'phone'),
  };

  const [members, setMembers] = useState<Member[]>([]);
  const [phones, setPhones] = useState<Record<string, string>>({});
  const [pros, setPros] = useState<Professional[]>([]);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [reports, setReports] = useState<Report[]>([]);
  const [appeals, setAppeals] = useState<Appeal[]>([]);
  const [adRules, setAdRules] = useState<Record<string, Record<string, boolean | string | null>>>({});
  const [adCat, setAdCat] = useState('juridico');
  const [history, setHistory] = useState<Record<string, { procedentes: number; falsas: number; total: number }>>({});
  const [invites, setInvites] = useState<Invite[]>([]);
  const [removals, setRemovals] = useState<RemovalRequest[]>([]);
  const [logs, setLogs] = useState<AdminLogEntry[]>([]);
  const [feedback, setFeedback] = useState<Feedback[]>([]);
  const [images, setImages] = useState<ImageReview[]>([]);
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  const [flaggedReviews, setFlaggedReviews] = useState<(Review & { pro_name?: string })[]>([]);
  const [welcome, setWelcome] = useState('');
  const [savedWelcome, setSavedWelcome] = useState('');
  const [cfg, setCfg] = useState<PlatformSettings>(platform);
  const [mfaOk, setMfaOk] = useState(true);

  const [prompt, setPrompt] = useState<PromptConfig | null>(null);
  const [permsOf, setPermsOf] = useState<Member | null>(null);

  useEffect(() => setCfg(platform), [platform]);
  // segundo fator obrigatório para todos os administradores (versão 2026-12.3)
  useEffect(() => {
    sessionLevel().then((l) => setMfaOk(l === 'aal2'));
  }, []);

  const load = useCallback(async () => {
    if (!churchId) return;
    const [m, p, r, i, q, l, f, im, rv, ap] = await Promise.all([
      supabase.from('members').select(MEMBER_COLS).eq('church_id', churchId).order('created_at', { ascending: false }),
      supabase.from('professionals').select(PRO_COLS).eq('church_id', churchId).eq('status', 'pending').order('updated_at'),
      supabase.from('reports').select('*, professional:professionals(id, display_name, profession, status, church_id)').in('status', ['open', 'in_review']).order('created_at'),
      supabase.from('invites').select('*').eq('church_id', churchId).order('created_at', { ascending: false }),
      supabase.from('removal_requests').select('*').eq('church_id', churchId).order('created_at', { ascending: false }),
      isSuperAdmin ? supabase.from('admin_log').select('*').order('created_at', { ascending: false }).limit(150) : Promise.resolve({ data: [] }),
      supabase.from('feedback').select('*').order('created_at', { ascending: false }).limit(200),
      supabase.from('image_reviews').select('*').neq('status', 'approved').order('created_at', { ascending: false }).limit(60),
      supabase.from('reviews').select('*').eq('hidden', true).order('updated_at', { ascending: false }).limit(60),
      supabase.from('appeals').select('*').eq('status', 'open').order('created_at').limit(100),
    ]);
    supabase.from('ad_rules').select('*').then(({ data }) =>
      setAdRules(Object.fromEntries(((data as Record<string, boolean | string | null>[]) ?? []).map((r) => [String(r.category), r])))
    );
    const memberList = (m.data as unknown as Member[]) ?? [];
    setFeedback(((f.data as Feedback[]) ?? []).filter((x) => x.user_id !== member?.user_id));
    const proList = (p.data as unknown as Professional[]) ?? [];
    setMembers(memberList);
    setPros(proList);
    // graves primeiro; depois as mais antigas
    const sevOrder = { critica: 0, alta: 1, normal: 2 } as const;
    const reportList = ((r.data as unknown as Report[]) ?? [])
      .filter((x) => !x.professional || x.professional.church_id === churchId)
      .sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity] || a.created_at.localeCompare(b.created_at));
    setReports(reportList);
    setAppeals((ap.data as Appeal[]) ?? []);
    const proIds = [...new Set(reportList.map((x) => x.professional_id).filter(Boolean))] as string[];
    const hist = await Promise.all(proIds.map((id) => supabase.rpc('report_history', { p_professional: id }).then(({ data }) => [id, data] as const)));
    setHistory(Object.fromEntries(hist.filter(([, d]) => !!d)) as Record<string, { procedentes: number; falsas: number; total: number }>);
    setInvites((i.data as Invite[]) ?? []);
    setRemovals((q.data as RemovalRequest[]) ?? []);
    setLogs(((l.data as AdminLogEntry[]) ?? []).sort((a, b) => b.created_at.localeCompare(a.created_at)));
    const imgs = (im.data as ImageReview[]) ?? [];
    setImages(imgs);
    setFlaggedReviews((rv.data as Review[]) ?? []);
    setPhotos(await signedUrls(proList.map((x) => x.photo_path)));
    setImageUrls(await signedUrls(imgs.map((x) => x.path)));
    // celular de quem está esperando aprovação (mascarado para quem não tem permissão)
    const waiting = memberList.filter((x) => x.status === 'pending');
    const ph = await Promise.all(waiting.map((x) => supabase.rpc('member_phone', { p_user: x.user_id }).then(({ data }) => [x.user_id, (data as string) ?? ''] as const)));
    setPhones(Object.fromEntries(ph));
    const msg = churchInfo?.welcome_message ?? '';
    setWelcome(msg);
    setSavedWelcome(msg);
    setLoading(false);
  }, [churchId, member?.user_id, churchInfo?.welcome_message, isSuperAdmin]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const after = async () => {
    await load();
    notifyAdminChanged();
  };

  const nameOf = useMemo(() => {
    const map = new Map(members.map((m) => [m.user_id, m.full_name]));
    return (id?: string | null) => (id ? map.get(id) ?? '—' : '—');
  }, [members]);

  const pendingMembers = members.filter((m) => m.status === 'pending');
  const people = members.filter((m) => m.status !== 'pending');
  const pendingRemovals = removals.filter((q) => q.status === 'pending');
  const hasPendingRemoval = (id: string) => pendingRemovals.some((q) => q.member_id === id);

  // ---------- ações ----------
  async function setMemberStatus(m: Member, status: Member['status']) {
    const { error } = await supabase.from('members').update({ status }).eq('user_id', m.user_id);
    if (error) return showAlert('Não foi possível', error.message);
    await after();
    if (status === 'approved' && m.status === 'pending') offerWelcome(m);
  }
  /** Depois de aprovar: abre o WhatsApp com as boas-vindas e o vídeo de como usar o app. */
  async function offerWelcome(m: Member) {
    const { data } = await supabase.rpc('member_phone', { p_user: m.user_id });
    const phone = String(data ?? '');
    const text = fillTemplate(template('boas_vindas'), { nome: firstName(m.full_name), link_video: platform.welcome_video_url, link_app: appLinkHttps() });
    if (onlyDigits(phone).length < 10) {
      return showAlert('Entrada aprovada', 'Você não tem permissão para ver o celular completo. Peça ao administrador geral para enviar as boas-vindas.');
    }
    showAlert(`${firstName(m.full_name)} foi aprovado(a)`, 'Quer mandar as boas-vindas pelo WhatsApp, com o vídeo de como usar o app?', [
      { text: 'Agora não', style: 'cancel' },
      { text: 'Enviar boas-vindas', onPress: () => openUrl(`https://wa.me/${onlyDigits(toE164(phone))}?text=${encodeURIComponent(text)}`) },
    ]);
  }
  function rejectEntry(m: Member) {
    showAlert(`Recusar ${m.full_name}?`, 'A pessoa verá que a entrada não foi aprovada. Você pode corrigir depois.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Recusar', style: 'destructive', onPress: () => setMemberStatus(m, 'rejected') },
    ]);
  }
  function suspend(m: Member) {
    showAlert(`Suspender ${m.full_name}?`, 'A pessoa perde o acesso ao app. Os dados ficam guardados e você pode reativar quando quiser.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Suspender', style: 'destructive', onPress: () => setMemberStatus(m, 'suspended') },
    ]);
  }
  /** Só o administrador geral nomeia e tira auxiliares. */
  function changeRole(m: Member) {
    const toAssistant = m.role === 'member';
    showAlert(
      toAssistant ? `Nomear ${m.full_name} administrador auxiliar?` : `Tirar ${m.full_name} da administração?`,
      toAssistant
        ? 'Depois você marca o que ele pode fazer: aprovar, moderar, excluir, enviar avisos, responder mensagens e ver celulares.'
        : 'Ele volta a ser membro e perde todas as permissões.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: toAssistant ? 'Nomear' : 'Tirar',
          style: toAssistant ? 'default' : 'destructive',
          onPress: async () => {
            const patch = toAssistant
              ? { role: 'assistant', perm_approve: true }
              : { role: 'member', perm_approve: false, perm_moderate: false, perm_delete: false, perm_feedback: false, perm_phone: false, can_message: false };
            const { error } = await supabase.from('members').update(patch).eq('user_id', m.user_id);
            if (error) return showAlert('Não foi possível', error.message);
            await after();
            if (toAssistant) setPermsOf({ ...m, role: 'assistant', perm_approve: true });
          },
        },
      ]
    );
  }
  async function savePerm(m: Member, key: string, value: boolean) {
    const col = key === 'message' ? 'can_message' : `perm_${key}`;
    setPermsOf({ ...m, [col]: value });
    const { error } = await supabase.from('members').update({ [col]: value }).eq('user_id', m.user_id);
    if (error) showAlert('Não foi possível', error.message);
    after();
  }
  function deleteMember(m: Member) {
    showAlert(`Excluir o cadastro de ${m.full_name}?`, 'Apaga o cadastro, o perfil profissional, as avaliações e os convites dessa pessoa. Não dá para desfazer. Para só tirar o acesso, use Suspender.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          await removeImages(await listMyImages(m.user_id));
          const { error } = await supabase.from('members').delete().eq('user_id', m.user_id);
          if (error) showAlert('Não foi possível', error.message);
          after();
        },
      },
    ]);
  }
  function promoteGuest(m: Member) {
    showAlert(`Tornar ${m.full_name} membro?`, 'Ela poderá publicar perfil profissional e convidar outras pessoas.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Tornar membro',
        onPress: async () => {
          await supabase.from('members').update({ kind: 'member' }).eq('user_id', m.user_id);
          after();
        },
      },
    ]);
  }
  async function showPhone(m: Member) {
    const { data } = await supabase.rpc('member_phone', { p_user: m.user_id });
    showAlert(m.full_name, data ? `Celular: ${can.phone ? maskPhone(String(data)) : String(data)}` : 'Celular não informado.');
  }
  function askRemoval(m: Member) {
    setPrompt({
      title: `Pedir a remoção de ${m.full_name}`,
      label: 'Motivo (o administrador geral vai ler)',
      placeholder: 'Ex.: Usou os contatos do app para mandar propaganda, mesmo após conversarmos.',
      confirm: 'Enviar pedido',
      required: true,
      onDone: async (reason) => {
        const { error } = await supabase.rpc('request_removal', { p_member: m.user_id, p_reason: reason });
        if (error) return showAlert('Não foi possível', error.message);
        showAlert('Pedido enviado', 'O administrador geral vai analisar. Enquanto isso, a pessoa continua com acesso.');
        after();
      },
    });
  }
  function decide(q: RemovalRequest, approve: boolean) {
    const exclusion = q.kind === 'exclusao_conta';
    setPrompt({
      title: approve ? (exclusion ? `Excluir a conta de ${nameOf(q.member_id)}?` : `Suspender ${nameOf(q.member_id)}?`) : 'Negar o pedido?',
      label: 'Observação (opcional)',
      placeholder: approve ? (exclusion ? 'Ex.: Pedido atendido.' : 'Ex.: Conversei com as duas partes.') : 'Ex.: Vamos conversar antes de tomar essa decisão.',
      confirm: approve ? (exclusion ? 'Excluir conta e dados' : 'Aprovar e suspender') : 'Negar pedido',
      danger: approve,
      onDone: async (note) => {
        // exclusão de conta: apaga também as fotos e banners da pessoa
        if (approve && exclusion) await removeImages(await listMyImages(q.member_id));
        const { error } = await supabase.rpc('decide_removal', { p_id: q.id, p_approve: approve, p_note: note || null });
        if (error) return showAlert('Não foi possível', error.message);
        after();
      },
    });
  }

  function answer(f: Feedback) {
    setPrompt({
      title: f.reply ? 'Mudar a resposta' : `Responder ${nameOf(f.user_id) === '—' ? 'a mensagem' : nameOf(f.user_id).split(' ')[0]}`,
      label: 'A pessoa vê a resposta em Conta › Fale conosco',
      placeholder: 'Ex.: Obrigado pela sugestão! Vamos incluir na próxima versão.',
      confirm: 'Enviar resposta',
      required: true,
      onDone: async (text) => {
        const { error } = await supabase.rpc('reply_feedback', { p_id: f.id, p_reply: text, p_close: false });
        if (error) return showAlert('Não foi possível', error.message);
        after();
      },
    });
  }
  async function closeFeedback(f: Feedback) {
    await supabase.rpc('reply_feedback', { p_id: f.id, p_reply: '', p_close: true });
    after();
  }
  async function publish(p: Professional) {
    const { error } = await supabase.from('professionals').update({ status: 'published', reject_reason: null, moderation_note: null }).eq('id', p.id);
    if (error) return showAlert('Não foi possível', error.message);
    if (p.user_id === member?.user_id) refreshMember();
    after();
  }
  function rejectProfile(p: Professional) {
    setPrompt({
      title: `Recusar o perfil de ${p.display_name}`,
      label: 'A pessoa verá esta mensagem',
      placeholder: 'Ex.: Use uma foto em que apareça o seu rosto.',
      confirm: 'Recusar',
      danger: true,
      onDone: async (reason) => {
        await supabase.from('professionals').update({ status: 'rejected', reject_reason: reason || 'Revise as informações do perfil.' }).eq('id', p.id);
        after();
      },
    });
  }
  /** Decisão humana sobre a denúncia: fica no histórico da denúncia e no registro da administração. */
  function decideReport(r: Report, decision: 'hide' | 'dismiss' | 'dismiss_fraud' | 'in_review') {
    const run = async (note: string) => {
      const { error } = await supabase.rpc('decide_report', { p_id: r.id, p_decision: decision, p_note: note || null });
      if (error) return showAlert('Não foi possível', error.message);
      after();
    };
    if (decision === 'in_review') return run('');
    setPrompt({
      title: decision === 'hide' ? 'Manter fora do ar' : decision === 'dismiss_fraud' ? 'Marcar como denúncia falsa' : 'Denúncia improcedente',
      label: decision === 'dismiss' ? 'Observação (opcional)' : 'Motivo da decisão (fica no histórico)',
      placeholder: decision === 'hide' ? 'Ex.: Banner com imagem íntima de terceira pessoa.' : decision === 'dismiss_fraud' ? 'Ex.: Concorrente denunciou sem motivo, conferido.' : 'Ex.: Conferido, o perfil segue as regras.',
      confirm: 'Confirmar',
      danger: decision === 'hide',
      required: decision !== 'dismiss',
      onDone: run,
    });
  }
  function decideAppeal(a: Appeal, accept: boolean) {
    setPrompt({
      title: accept ? 'Aceitar o pedido de revisão' : 'Negar o pedido de revisão',
      label: 'Resposta para a pessoa (explique o motivo)',
      placeholder: accept ? 'Ex.: Conferimos: a palavra é o nome da sua rua. Pode salvar de novo.' : 'Ex.: A imagem mostra dados de cartão; envie outra.',
      confirm: accept ? 'Aceitar' : 'Negar',
      required: true,
      onDone: async (text) => {
        const { error } = await supabase.rpc('decide_appeal', { p_id: a.id, p_accept: accept, p_decision: text });
        if (error) return showAlert('Não foi possível', error.message);
        after();
      },
    });
  }
  async function decideImage(img: ImageReview, approve: boolean) {
    const { error } = await supabase.rpc('decide_image', { p_path: img.path, p_approve: approve, p_reason: approve ? null : 'Imagem fora das regras do app' });
    if (error) return showAlert('Não foi possível', error.message);
    after();
  }
  async function showReview(r: Review, show: boolean) {
    if (show) await supabase.from('reviews').update({ hidden: false }).eq('professional_id', r.professional_id).eq('user_id', r.user_id);
    else setFlaggedReviews((list) => list.filter((x) => !(x.professional_id === r.professional_id && x.user_id === r.user_id)));
    after();
  }
  async function saveWelcome() {
    const { error } = await supabase.rpc('set_welcome_message', { p_message: welcome, p_church: churchId });
    if (!error) {
      setSavedWelcome(welcome);
      await refreshMember();
      showAlert('Mensagem salva', 'Os convidados verão esta mensagem na tela inicial.');
    }
  }
  async function saveSettings() {
    const clean = (v: string | null) => (v && v.trim() ? v.trim() : null);
    const { error } = await supabase
      .from('platform_settings')
      .update({
        welcome_video_url: clean(cfg.welcome_video_url),
        bible_url: clean(cfg.bible_url),
        instagram: clean(cfg.instagram),
        youtube: clean(cfg.youtube),
        facebook: clean(cfg.facebook),
        whatsapp: clean(cfg.whatsapp),
        website: clean(cfg.website),
        auto_approve: cfg.auto_approve !== false,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1);
    if (error) return showAlert('Não foi possível salvar', error.message);
    await loadSettings(true);
    showAlert('Configurações salvas', 'Os links já valem para todos os usuários.');
  }
  async function acceptConfidentiality() {
    await supabase.rpc('accept_confidentiality');
    await refreshMember();
  }

  // ---------- partes da tela ----------
  const tabs: { key: Tab; label: string; count?: number; show: boolean }[] = [
    { key: 'entradas', label: 'Entradas', count: pendingMembers.length, show: true },
    { key: 'perfis', label: 'Perfis', count: pros.length, show: true },
    { key: 'robo', label: 'Robô', count: images.filter((x) => x.status === 'pending').length + flaggedReviews.length, show: can.moderate },
    { key: 'denuncias', label: 'Denúncias', count: reports.length + appeals.length, show: true },
    { key: 'mensagens', label: 'Mensagens', count: feedback.filter((x) => x.status === 'open').length, show: can.feedback },
    { key: 'pedidos', label: 'Pedidos', count: can.del ? pendingRemovals.length : undefined, show: true },
    { key: 'pessoas', label: 'Pessoas', show: true },
    { key: 'registro', label: 'Registro', show: isSuperAdmin },
    { key: 'config', label: 'Configurações', show: isSuperAdmin },
  ];

  const Badge = ({ label, tone }: { label: string; tone: 'guest' | 'member' | 'admin' | 'muted' | 'danger' }) => {
    const map = {
      guest: [c.warningSoft, c.goldText],
      member: [c.accentSoft, c.accent],
      admin: [c.accent, c.onAccent],
      muted: [c.surface, c.textMuted],
      danger: [c.warningSoft, c.danger],
    } as const;
    const [bg, fg] = map[tone];
    return (
      <View style={[styles.badge, { backgroundColor: bg }]}>
        <Text style={{ color: fg, fontFamily: font.semibold, fontSize: 11.5 }}>{label}</Text>
      </View>
    );
  };
  const Card = ({ children }: { children: ReactNode }) => <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>{children}</View>;
  const Line = ({ icon, text }: { icon: IconName; text: string }) => (
    <View style={styles.line}>
      <Ionicons name={icon} size={15} color={c.textMuted} />
      <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular, flex: 1 }]}>{text}</Text>
    </View>
  );
  const LinkBtn = ({ label, onPress, tone = 'accent' }: { label: string; onPress: () => void; tone?: 'accent' | 'danger' | 'muted' }) => (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button">
      <Text style={[type.caption, { color: tone === 'danger' ? c.danger : tone === 'muted' ? c.textMuted : c.accent, fontFamily: font.semibold }]}>{label}</Text>
    </Pressable>
  );

  const myPerms = PERM_LABEL.filter((p) => hasPerm(member, p.key)).map((p) => p.label.toLowerCase());
  const roleNotice = isSuperAdmin ? (
    <Notice tone="info" icon="key-outline" text="Você é o administrador geral: nomeia auxiliares, marca o que cada um pode fazer e vê o registro de tudo o que acontece." />
  ) : (
    <Notice
      tone="info"
      icon="shield-checkmark-outline"
      text={`Você é administrador auxiliar. Pode: ${myPerms.join(', ') || 'apenas consultar'}. Para tirar alguém do app sem essa permissão, faça um pedido de remoção.`}
    />
  );

  const entradas = (
    <View style={{ gap: space(1.5) }}>
      {pendingMembers.length === 0 ? (
        <EmptyState icon="checkmark-done-outline" title="Nenhum pedido de entrada" text="Quando alguém tocar em Quero fazer parte ou usar um convite, aparece aqui." />
      ) : (
        pendingMembers.map((m) => (
          <Card key={m.user_id}>
            <View style={styles.rowBetween}>
              <Text style={[type.body, { color: c.text, fontFamily: font.semibold, flex: 1 }]}>{m.full_name}</Text>
              <Badge label={m.kind === 'guest' ? 'Convidado' : 'Membro'} tone={m.kind === 'guest' ? 'guest' : 'member'} />
            </View>
            {!!phones[m.user_id] && <Line icon="call-outline" text={phones[m.user_id].startsWith('•') ? phones[m.user_id] : maskPhone(phones[m.user_id])} />}
            <Line icon={m.age_status === 'adult' ? 'shield-checkmark-outline' : 'help-circle-outline'} text={AGE_SOURCE_LABEL(m.age_status)} />
            {m.kind === 'guest' && <Line icon="mail-open-outline" text={`Convidado por ${nameOf(m.invited_by)}`} />}
            <Line icon="time-outline" text={`Pediu ${when(m.created_at)}`} />
            {can.approve ? (
              <View style={styles.actions}>
                <Button title="Recusar" variant="secondary" onPress={() => rejectEntry(m)} style={{ flex: 1 }} />
                <Button title="Aprovar" icon="checkmark" onPress={() => setMemberStatus(m, 'approved')} style={{ flex: 1 }} />
              </View>
            ) : (
              <Text style={[type.caption, { color: c.textMuted }]}>Você não tem permissão para aprovar entradas.</Text>
            )}
          </Card>
        ))
      )}
    </View>
  );

  const perfis = (
    <View style={{ gap: space(1.5) }}>
      {pros.length === 0 ? (
        <EmptyState icon="checkmark-done-outline" title="Nenhum perfil para revisar" text="Perfis novos ou editados aparecem aqui antes de serem publicados." />
      ) : (
        pros.map((p) => (
          <Card key={p.id}>
            <Pressable
              onPress={() => router.push({ pathname: '/profissional/[id]', params: { id: p.id } })}
              style={{ flexDirection: 'row', gap: space(1.5), alignItems: 'center' }}
              accessibilityRole="button"
              accessibilityLabel={`Ver perfil de ${p.display_name}`}
            >
              <Avatar uri={p.photo_path ? photos[p.photo_path] : undefined} name={p.display_name} size={56} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[type.body, { color: c.text, fontFamily: font.semibold }]}>{p.display_name}</Text>
                <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>{p.profession}</Text>
                <Text style={[type.caption, { color: c.accent }]}>
                  {categoryLabel(p.category)}
                  {p.specialty && p.specialty !== p.profession ? ` › ${p.specialty}` : ''}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
            </Pressable>
            {!!p.moderation_note && <Notice tone="warning" icon="alert-circle-outline" text={`Robô: ${p.moderation_note} Leia a descrição e os serviços antes de publicar.`} />}
            <Line icon="person-outline" text={`${nameOf(p.user_id)} · atualizado ${when(p.updated_at)}`} />
            {servicesOf(p).length > 0 && <Line icon="pricetags-outline" text={servicesOf(p).join(' · ')} />}
            {(p.discount_pct ?? 0) > 0 && <Line icon="pricetag-outline" text={`Oferece ${p.discount_pct}% de desconto para quem vem do app`} />}
            <Line icon="images-outline" text={`${p.photo_path ? 'Com foto' : 'Sem foto'} · ${p.banner_paths.length} banner(s) · as imagens passam pelo robô`} />
            {can.approve || can.moderate ? (
              <View style={styles.actions}>
                <Button title="Recusar" variant="secondary" onPress={() => rejectProfile(p)} style={{ flex: 1 }} />
                <Button title="Publicar" icon="checkmark" onPress={() => publish(p)} style={{ flex: 1 }} />
              </View>
            ) : null}
          </Card>
        ))
      )}
    </View>
  );

  const robo = (
    <View style={{ gap: space(2) }}>
      <Notice
        tone="info"
        icon="hardware-chip-outline"
        text="O robô confere textos e imagens. Palavrões e dados pessoais (CPF, cartão, conta) nem chegam a ser salvos. O que ficou em dúvida aparece aqui para você decidir."
      />
      <SectionTitle>Imagens ({images.length})</SectionTitle>
      {images.length === 0 && <Text style={[type.caption, { color: c.textMuted }]}>Nenhuma imagem esperando análise.</Text>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1.5) }}>
        {images.map((img) => (
          <View key={img.path} style={[styles.imgCard, { backgroundColor: c.card, borderColor: img.status === 'rejected' ? c.danger : c.border }]}>
            {imageUrls[img.path] ? (
              <Image source={{ uri: imageUrls[img.path] }} style={styles.img} contentFit="cover" />
            ) : (
              <View style={[styles.img, { backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }]}>
                <Ionicons name="image-outline" size={28} color={c.textMuted} />
              </View>
            )}
            <Text style={[type.caption, { color: c.text }]} numberOfLines={1}>
              {nameOf(img.user_id)}
            </Text>
            <Text style={[type.caption, { color: img.status === 'rejected' ? c.danger : c.textMuted, fontFamily: font.regular }]} numberOfLines={2}>
              {img.status === 'rejected' ? `Recusada${img.reason ? `: ${img.reason}` : ''}` : img.checked_by === 'robo' ? 'O robô ficou em dúvida' : 'Esperando análise'}
            </Text>
            {img.status === 'pending' && (
              <View style={{ flexDirection: 'row', gap: space(1.5) }}>
                <LinkBtn label="Recusar" tone="danger" onPress={() => decideImage(img, false)} />
                <LinkBtn label="Liberar" onPress={() => decideImage(img, true)} />
              </View>
            )}
          </View>
        ))}
      </View>
      <SectionTitle>Avaliações retidas ({flaggedReviews.length})</SectionTitle>
      {flaggedReviews.length === 0 && <Text style={[type.caption, { color: c.textMuted }]}>Nenhuma avaliação retida.</Text>}
      {flaggedReviews.map((r) => (
        <Card key={r.professional_id + r.user_id}>
          <Line icon="star-outline" text={`${nameOf(r.user_id)} · atendimento ${r.service} · qualidade ${r.quality}`} />
          {!!r.comment && <Text style={[type.body, { color: c.text, fontSize: 15 }]}>“{r.comment}”</Text>}
          <View style={styles.actions}>
            <Button title="Manter oculta" variant="secondary" onPress={() => showReview(r, false)} style={{ flex: 1 }} />
            <Button title="Mostrar" onPress={() => showReview(r, true)} style={{ flex: 1 }} />
          </View>
        </Card>
      ))}
    </View>
  );

  const SEVERITY = { critica: { label: 'Grave', tone: 'danger' }, alta: { label: 'Alta', tone: 'admin' }, normal: { label: 'Normal', tone: 'muted' } } as const;
  const denuncias = (
    <View style={{ gap: space(1.5) }}>
      {reports.length === 0 && appeals.length === 0 ? (
        <EmptyState icon="shield-checkmark-outline" title="Nenhuma denúncia aberta" text="Denúncias e pedidos de revisão aparecem aqui, os graves primeiro." />
      ) : null}
      {reports.map((r) => {
        const h = r.professional_id ? history[r.professional_id] : undefined;
        return (
          <Card key={r.id}>
            <View style={styles.rowBetween}>
              <Text style={[type.body, { color: c.text, fontFamily: font.semibold, flex: 1 }]}>
                {r.professional?.display_name ?? (r.reporter_name ? 'Denúncia pelo site' : 'Perfil removido')}
              </Text>
              <Badge label={SEVERITY[r.severity].label} tone={SEVERITY[r.severity].tone} />
            </View>
            <Text style={[type.caption, { color: c.textMuted }]}>
              {r.protocol ?? ''} · {when(r.created_at)}{r.status === 'in_review' ? ' · em análise' : ''}
            </Text>
            <Line icon="alert-circle-outline" text={REPORT_LABEL(r.category) + (r.review_user_id ? ' (avaliação)' : '') + (r.details ? ` — ${r.details}` : '')} />
            {!!r.reporter_name && <Line icon="mail-outline" text={`${r.reporter_name} · ${r.reporter_contact ?? ''}${r.target_link ? ` · ${r.target_link}` : ''}`} />}
            {r.auto_hidden && <Line icon="eye-off-outline" text="Saiu do ar na hora (denúncia grave), até a sua decisão." />}
            {!!h && h.total > 1 && <Line icon="repeat-outline" text={`Reincidência: ${h.total} denúncias contra este perfil (${h.procedentes} procedentes, ${h.falsas} falsas).`} />}
            {r.professional && (
              <Button title="Ver perfil" variant="ghost" icon="open-outline" onPress={() => router.push({ pathname: '/profissional/[id]', params: { id: r.professional!.id } })} />
            )}
            {can.moderate && (
              <>
                <View style={styles.actions}>
                  <Button title="Improcedente" variant="secondary" onPress={() => decideReport(r, 'dismiss')} style={{ flex: 1 }} />
                  <Button title="Tirar do ar" variant="primary" color={c.danger} onPress={() => decideReport(r, 'hide')} style={{ flex: 1 }} />
                </View>
                <View style={styles.actions}>
                  {r.status === 'open' && <Button title="Em análise" variant="ghost" onPress={() => decideReport(r, 'in_review')} style={{ flex: 1 }} />}
                  <Button title="Denúncia falsa" variant="ghost" onPress={() => decideReport(r, 'dismiss_fraud')} style={{ flex: 1 }} />
                </View>
              </>
            )}
          </Card>
        );
      })}
      {appeals.length > 0 && <SectionTitle>Pedidos de revisão</SectionTitle>}
      {appeals.map((a) => (
        <Card key={a.id}>
          <View style={styles.rowBetween}>
            <Text style={[type.body, { color: c.text, fontFamily: font.semibold, flex: 1 }]}>{APPEAL_TITLE[a.kind as AppealKind] ?? a.kind}</Text>
            <Text style={[type.caption, { color: c.textMuted }]}>{when(a.created_at)}</Text>
          </View>
          <Text style={[type.caption, { color: c.textMuted }]}>{a.protocol} · {members.find((x) => x.user_id === a.user_id)?.full_name ?? ''}</Text>
          <Line icon="chatbox-ellipses-outline" text={a.message} />
          {!!a.content && <Line icon="document-text-outline" text={a.content} />}
          {can.moderate && (
            <View style={styles.actions}>
              <Button title="Negar" variant="secondary" onPress={() => decideAppeal(a, false)} style={{ flex: 1 }} />
              <Button title="Aceitar" variant="primary" onPress={() => decideAppeal(a, true)} style={{ flex: 1 }} />
            </View>
          )}
        </Card>
      ))}
    </View>
  );

  const removalStatus = (q: RemovalRequest) =>
    q.status === 'pending'
      ? { label: 'Em análise', tone: 'guest' as const }
      : q.status === 'approved'
        ? { label: q.kind === 'exclusao_conta' ? 'Conta excluída' : 'Aprovado · suspenso', tone: 'danger' as const }
        : { label: 'Negado', tone: 'muted' as const };

  const mensagens = (
    <View style={{ gap: space(1.5) }}>
      {feedback.length === 0 ? (
        <EmptyState icon="chatbubbles-outline" title="Nenhuma mensagem" text="Sugestões, dúvidas e problemas enviados em Conta › Fale conosco aparecem aqui." />
      ) : (
        feedback.map((f) => (
          <Card key={f.id}>
            <View style={styles.rowBetween}>
              <Text style={[type.body, { color: c.text, fontFamily: font.semibold, flex: 1 }]}>{nameOf(f.user_id)}</Text>
              <Badge label={FEEDBACK_KINDS.find((k) => k.key === f.kind)?.label ?? ''} tone={f.kind === 'problema' ? 'danger' : f.kind === 'elogio' ? 'member' : 'muted'} />
            </View>
            <Line icon={f.target === 'platform' ? 'key-outline' : 'people-outline'} text={`${f.target === 'platform' ? 'Só para o administrador geral' : 'Para a equipe'} · ${when(f.created_at)}`} />
            <Text style={[type.body, { color: c.text, fontSize: 15, lineHeight: 22 }]}>{f.message}</Text>
            {!!f.reply && (
              <View style={{ backgroundColor: c.accentSoft, borderRadius: radius.sm, padding: space(1.25), gap: 2 }}>
                <Text style={[type.caption, { color: c.accent }]}>Resposta de {f.replied_by_name ?? 'administração'}{f.reply_seen ? ' · lida' : ''}</Text>
                <Text style={[type.body, { color: c.text, fontSize: 15 }]}>{f.reply}</Text>
              </View>
            )}
            <View style={styles.actions}>
              {f.status !== 'closed' && <Button title="Encerrar" variant="secondary" onPress={() => closeFeedback(f)} style={{ flex: 1 }} />}
              <Button title={f.reply ? 'Mudar resposta' : 'Responder'} icon="chatbubble-ellipses-outline" onPress={() => answer(f)} style={{ flex: 1 }} />
            </View>
          </Card>
        ))
      )}
    </View>
  );

  const pedidos = (
    <View style={{ gap: space(1.5) }}>
      {removals.length === 0 ? (
        <EmptyState
          icon="file-tray-outline"
          title="Nenhum pedido"
          text={
            can.del
              ? 'Pedidos de remoção feitos pelos auxiliares e pedidos de exclusão de conta chegam aqui para você decidir.'
              : 'Para tirar alguém do app, vá em Pessoas e toque em "Pedir remoção".'
          }
        />
      ) : (
        removals.map((q) => {
          const st = removalStatus(q);
          return (
            <Card key={q.id}>
              <View style={styles.rowBetween}>
                <Text style={[type.body, { color: c.text, fontFamily: font.semibold, flex: 1 }]}>{nameOf(q.member_id)}</Text>
                <Badge label={st.label} tone={st.tone} />
              </View>
              <Line
                icon={q.kind === 'exclusao_conta' ? 'trash-outline' : 'person-outline'}
                text={q.kind === 'exclusao_conta' ? `Pediu para excluir a própria conta · ${when(q.created_at)}` : `Pedido por ${nameOf(q.requested_by)} · ${when(q.created_at)}`}
              />
              {q.kind === 'exclusao_conta' && q.status === 'pending' && !!q.due_at && (
                <Line icon="alarm-outline" text={`Prazo para atender: ${new Date(q.due_at).toLocaleDateString('pt-BR')} (LGPD e lojas)`} />
              )}
              <Line icon="chatbox-ellipses-outline" text={q.reason} />
              {!!q.decided_at && <Line icon="checkmark-done-outline" text={`Decidido por ${nameOf(q.decided_by)} · ${when(q.decided_at)}${q.decision_note ? ` — ${q.decision_note}` : ''}`} />}
              {can.del && q.status === 'pending' && (
                <View style={styles.actions}>
                  <Button title="Negar" variant="secondary" onPress={() => decide(q, false)} style={{ flex: 1 }} />
                  <Button title={q.kind === 'exclusao_conta' ? 'Excluir conta' : 'Suspender'} color={c.danger} onPress={() => decide(q, true)} style={{ flex: 1 }} />
                </View>
              )}
            </Card>
          );
        })
      )}
    </View>
  );

  const inviteStatus = (i: Invite) =>
    i.used_by ? `Usado por ${nameOf(i.used_by)}` : i.revoked ? 'Cancelado' : new Date(i.expires_at) < new Date() ? 'Vencido' : 'Aguardando';

  const personActions = (m: Member) => {
    const self = m.user_id === member?.user_id;
    const items: ReactNode[] = [];
    if (m.kind === 'guest' && m.status === 'approved' && can.approve) items.push(<LinkBtn key="g" label="Tornar membro" onPress={() => promoteGuest(m)} />);
    if (self || m.role === 'super_admin') return items;
    items.push(<LinkBtn key="tel" label="Ver celular" onPress={() => showPhone(m)} tone="muted" />);
    if (isSuperAdmin && m.status === 'approved' && m.kind === 'member') {
      items.push(<LinkBtn key="a" label={m.role === 'member' ? 'Nomear auxiliar' : 'Tirar da administração'} onPress={() => changeRole(m)} tone={m.role === 'member' ? 'accent' : 'danger'} />);
      if (m.role === 'assistant') items.push(<LinkBtn key="p" label="Permissões" onPress={() => setPermsOf(m)} />);
    }
    if (m.role === 'assistant' && !isSuperAdmin) return items;   // auxiliar não mexe em outro auxiliar
    if (can.del) {
      items.push(
        m.status === 'approved' ? (
          <LinkBtn key="s" label="Suspender" onPress={() => suspend(m)} tone="muted" />
        ) : m.status === 'suspended' ? (
          <LinkBtn key="r" label="Reativar" onPress={() => setMemberStatus(m, 'approved')} />
        ) : null
      );
      if (m.role === 'member' || isSuperAdmin) items.push(<LinkBtn key="x" label="Excluir cadastro" onPress={() => deleteMember(m)} tone="danger" />);
    } else if (m.status === 'approved') {
      items.push(
        hasPendingRemoval(m.user_id) ? (
          <Text key="pr" style={[type.caption, { color: c.goldText }]}>
            Remoção pedida
          </Text>
        ) : (
          <LinkBtn key="pr" label="Pedir remoção" onPress={() => askRemoval(m)} tone="muted" />
        )
      );
    }
    if (m.status === 'rejected' && can.approve) items.push(<LinkBtn key="ap" label="Aprovar" onPress={() => setMemberStatus(m, 'approved')} />);
    return items;
  };

  const pessoas = (
    <View style={{ gap: space(3) }}>
      {roleNotice}
      <View style={{ gap: space(1) }}>
        <SectionTitle>Pessoas ({people.length})</SectionTitle>
        {people.map((m) => (
          <View key={m.user_id} style={[styles.person, { borderBottomColor: c.border }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Text style={[type.body, { color: c.text, fontSize: 15, opacity: m.status === 'approved' ? 1 : 0.55 }]}>{m.full_name}</Text>
                {m.role !== 'member' && <Badge label={ROLE_LABEL[m.role]} tone={m.role === 'super_admin' ? 'admin' : 'member'} />}
                {m.kind === 'guest' && <Badge label="Convidado" tone="guest" />}
                {m.founder && <Badge label="Fundador" tone="muted" />}
              </View>
              <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>
                {m.kind === 'guest' ? `Convidado por ${nameOf(m.invited_by)}` : `Desde ${new Date(m.created_at ?? Date.now()).toLocaleDateString('pt-BR')}`}
                {m.status !== 'approved' ? ` · ${m.status === 'suspended' ? 'suspenso' : 'recusado'}` : ''}
                {m.role === 'assistant' ? ` · pode: ${PERM_LABEL.filter((p) => hasPerm({ ...m, status: 'approved' }, p.key)).map((p) => p.label.toLowerCase()).join(', ') || 'nada marcado'}` : ''}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 6 }}>{personActions(m)}</View>
          </View>
        ))}
      </View>

      <View style={{ gap: space(1) }}>
        <SectionTitle>Convites ({invites.length})</SectionTitle>
        {invites.length === 0 && <Text style={[type.caption, { color: c.textMuted }]}>Nenhum convite ainda.</Text>}
        {invites.map((i) => (
          <View key={i.id} style={[styles.person, { borderBottomColor: c.border }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[type.body, { color: c.text, fontSize: 15 }]}>
                {formatCode(i.code)}
                {i.invitee_name ? ` · ${i.invitee_name}` : ''}
              </Text>
              <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>
                De {nameOf(i.inviter_id)} · {inviteStatus(i)}
              </Text>
            </View>
            {!i.used_by && !i.revoked && (
              <LinkBtn
                label="Cancelar"
                tone="danger"
                onPress={async () => {
                  await supabase.rpc('revoke_invite', { p_id: i.id });
                  load();
                }}
              />
            )}
          </View>
        ))}
      </View>
    </View>
  );

  const registro = (
    <View style={{ gap: space(1) }}>
      <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>
        Auditoria: tudo o que os administradores e o robô fazem fica registrado aqui, com data e hora. Ninguém consegue apagar nem alterar.
      </Text>
      {logs.length === 0 && <EmptyState icon="time-outline" title="Nada registrado ainda" text="As aprovações, recusas, permissões e alertas aparecem aqui." />}
      {logs.map((l) => (
        <View key={l.id} style={[styles.person, { borderBottomColor: c.border, alignItems: 'flex-start' }]}>
          <Text style={[type.caption, { color: c.textMuted, width: 78, fontFamily: font.regular }]}>{dateTime(l.created_at)}</Text>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[type.body, { color: l.action.startsWith('alerta') ? c.danger : c.text, fontSize: 14.5, lineHeight: 20 }]}>
              <Text style={{ fontFamily: font.semibold }}>{l.actor_name ?? 'Sistema'}</Text> {l.action}{' '}
              <Text style={{ fontFamily: font.semibold }}>{l.target_name}</Text>
            </Text>
            {!!l.details && <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>“{l.details}”</Text>}
          </View>
        </View>
      ))}
    </View>
  );

  const setC = (k: keyof PlatformSettings, v: string | boolean) => setCfg((x) => ({ ...x, [k]: v }));
  const config = (
    <View style={{ gap: space(3) }}>
      <Pressable onPress={() => router.push('/mensagens-prontas')} accessibilityRole="button">
        <Card>
          <View style={styles.rowBetween}>
            <Ionicons name="chatbox-ellipses-outline" size={22} color={c.accent} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[type.body, { color: c.text, fontFamily: font.semibold }]}>Mensagens prontas</Text>
              <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>Convite, boas-vindas com vídeo e compartilhar perfil</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
          </View>
        </Card>
      </Pressable>

      <View style={{ gap: space(1.25) }}>
        <SectionTitle>Links da plataforma</SectionTitle>
        <Field label="Vídeo de boas-vindas (como usar o app)" value={cfg.welcome_video_url ?? ''} onChangeText={(v) => setC('welcome_video_url', v)} autoCapitalize="none" keyboardType="url" placeholder="https://youtu.be/..." help="Vai na mensagem de boas-vindas pelo WhatsApp." />
        <Field label="Palavras do Pai (aba Bíblia)" value={cfg.bible_url ?? ''} onChangeText={(v) => setC('bible_url', v)} autoCapitalize="none" keyboardType="url" placeholder="https://..." help="Com link, a aba Bíblia abre o Palavras do Pai. Sem link, abre a Bíblia do próprio app." />
        <Field label="Instagram" value={cfg.instagram ?? ''} onChangeText={(v) => setC('instagram', v)} autoCapitalize="none" placeholder="@talentosdopai" />
        <Field label="YouTube" value={cfg.youtube ?? ''} onChangeText={(v) => setC('youtube', v)} autoCapitalize="none" placeholder="@talentosdopai ou link" />
        <Field label="Facebook" value={cfg.facebook ?? ''} onChangeText={(v) => setC('facebook', v)} autoCapitalize="none" placeholder="talentosdopai ou link" />
        <Field label="WhatsApp" value={cfg.whatsapp ?? ''} onChangeText={(v) => setC('whatsapp', v)} keyboardType="phone-pad" placeholder="(62) 99999-9999" />
        <Field label="Site" value={cfg.website ?? ''} onChangeText={(v) => setC('website', v)} autoCapitalize="none" keyboardType="url" placeholder="talentosdopai.netlify.app" />
      </View>

      <View style={{ gap: space(1.25) }}>
        <SectionTitle>Segurança</SectionTitle>
        <AdminMfa required onVerified={() => setMfaOk(true)} />
        <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular, lineHeight: 18 }]}>
          O segundo fator é obrigatório para todos os administradores: sem o código do autenticador, nenhuma ação de administração funciona.
        </Text>
      </View>

      <View style={{ gap: space(1.25) }}>
        <SectionTitle>Liberação pelo robô</SectionTitle>
        <View style={[styles.switchRow, { backgroundColor: c.surface }]}>
          <Switch value={cfg.auto_approve !== false} onValueChange={(v) => setC('auto_approve', v)} trackColor={{ true: c.accent }} />
          <Text style={[type.body, { color: c.text, flex: 1, fontSize: 15 }]}>
            Liberar automaticamente: entradas com maioridade confirmada pelo celular e perfis sem termos suspeitos
          </Text>
        </View>
        <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular, lineHeight: 18 }]}>
          O que o robô retém (idade não confirmada, texto suspeito, perfil que estava oculto) continua vindo para cá. A pessoa recebe o motivo no app e por e-mail.
        </Text>
      </View>

      {isSuperAdmin && (
        <View style={{ gap: space(1.25) }}>
          <SectionTitle>Publicidade por profissão</SectionTitle>
          <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular, lineHeight: 18 }]}>
            Regras de cada área conforme o conselho profissional. Hoje o app aplica o selo de desconto; os demais itens ficam prontos para os
            recursos futuros. Promessa de resultado vem sempre desligada.
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(1) }}>
            {CATEGORIES.map((k) => (
              <Chip key={k.key} label={k.label.split(' ')[0]} active={adCat === k.key} onPress={() => setAdCat(k.key)} />
            ))}
          </ScrollView>
          <Text style={[type.body, { color: c.text, fontFamily: font.semibold }]}>{categoryLabel(adCat)}</Text>
          {AD_FIELDS.map(([field, label]) => {
            const rule = adRules[adCat];
            const on = rule ? rule[field] !== false : field !== 'allow_result_promises';
            return (
              <View key={field} style={[styles.switchRow, { backgroundColor: c.surface }]}>
                <Switch
                  value={on}
                  onValueChange={async (v) => {
                    const { error } = await supabase.rpc('set_ad_rule', { p_category: adCat, p_field: field, p_value: v });
                    if (error) return showAlert('Não foi possível', error.message);
                    setAdRules((r) => ({ ...r, [adCat]: { ...(r[adCat] ?? {}), category: adCat, [field]: v } }));
                  }}
                  trackColor={{ true: c.accent }}
                />
                <Text style={[type.body, { color: c.text, flex: 1, fontSize: 15 }]}>{label}</Text>
              </View>
            );
          })}
          {!!adRules[adCat]?.note && <Line icon="information-circle-outline" text={String(adRules[adCat]?.note)} />}
        </View>
      )}
      <Button title="Salvar configurações" icon="save-outline" onPress={saveSettings} />

      <View style={{ gap: space(1) }}>
        <SectionTitle>Boas-vindas aos convidados</SectionTitle>
        <Field
          label="Mensagem na tela inicial dos convidados"
          value={welcome}
          onChangeText={setWelcome}
          multiline
          maxLength={400}
          placeholder="Ex.: Que alegria ter você aqui! Encontre profissionais de confiança."
        />
        {welcome.trim() !== savedWelcome.trim() && <Button title="Salvar mensagem" variant="secondary" onPress={saveWelcome} />}
      </View>
    </View>
  );

  const body = { entradas, perfis, robo, denuncias, mensagens, pedidos, pessoas, registro, config }[tab];

  // auxiliar: aceita o termo de confidencialidade antes de ver qualquer dado
  if (member?.role === 'assistant' && !member.confidentiality_accepted_at) {
    return (
      <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
        <ScrollView contentContainerStyle={{ padding: space(2.5), gap: space(2.5) }}>
          <Text style={[type.title, { color: c.text }]}>Termo de confidencialidade</Text>
          <Text style={[type.body, { color: c.text, fontSize: 15, lineHeight: 23 }]}>{CONFIDENTIALITY}</Text>
          <Button title="Li e aceito" icon="checkmark" onPress={acceptConfidentiality} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // segundo fator exigido e ainda não confirmado nesta sessão
  if (!mfaOk) {
    return (
      <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
        <ScrollView contentContainerStyle={{ padding: space(2.5), gap: space(2.5) }}>
          <Text style={[type.title, { color: c.text }]}>Administração</Text>
          <AdminMfa required onVerified={() => { setMfaOk(true); load(); }} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingHorizontal: space(2.5), paddingTop: space(2), gap: space(1.5) }}>
        <PageTop />
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={[type.title, { color: c.text }]}>Administração</Text>
            <Text style={[type.caption, { color: c.goldText }]}>{member ? ROLE_LABEL[member.role] : ''}</Text>
          </View>
          <Pressable
            onPress={() => router.push(canSendAnnouncements(member) ? '/novo-aviso' : '/avisos')}
            accessibilityRole="button"
            accessibilityLabel="Enviar aviso"
            style={[styles.seg, { backgroundColor: c.accentSoft, flexDirection: 'row', gap: 6 }]}
          >
            <Ionicons name="megaphone-outline" size={17} color={c.accent} />
            <Text style={{ color: c.accent, fontFamily: font.semibold, fontSize: 14 }}>Aviso</Text>
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(1) }}>
          {tabs
            .filter((t) => t.show)
            .map((t) => (
              <Pressable
                key={t.key}
                onPress={() => setTab(t.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === t.key }}
                style={[styles.seg, { backgroundColor: tab === t.key ? c.accent : c.surface }]}
              >
                <Text style={{ color: tab === t.key ? c.onAccent : c.text, fontFamily: font.semibold, fontSize: 14 }}>{t.label}</Text>
                {!!t.count && (
                  <View style={[styles.count, { backgroundColor: tab === t.key ? c.gold : c.accent }]}>
                    <Text style={{ color: tab === t.key ? '#1F3A2A' : c.onAccent, fontFamily: font.bold, fontSize: 11 }}>{t.count}</Text>
                  </View>
                )}
              </Pressable>
            ))}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: space(2.5), paddingBottom: space(6), gap: space(2) }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={c.accent}
            onRefresh={async () => {
              setRefreshing(true);
              await after();
              setRefreshing(false);
            }}
          />
        }
      >
        {loading ? <ActivityIndicator color={c.accent} style={{ marginTop: space(4) }} /> : body}
      </ScrollView>

      <TextPrompt prompt={prompt} onClose={() => setPrompt(null)} />

      {/* permissões do auxiliar */}
      <Modal visible={!!permsOf} animationType="slide" transparent onRequestClose={() => setPermsOf(null)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: c.bg }]}>
            <View style={styles.rowBetween}>
              <Text style={[type.title, { color: c.text, fontSize: 20, flex: 1 }]}>O que {firstName(permsOf?.full_name)} pode fazer</Text>
              <Pressable onPress={() => setPermsOf(null)} hitSlop={12} accessibilityLabel="Fechar">
                <Ionicons name="close" size={26} color={c.text} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ gap: space(1.25), paddingVertical: space(2) }}>
              {permsOf &&
                PERM_LABEL.map((p) => {
                  const on = hasPerm({ ...permsOf, status: 'approved' }, p.key);
                  return (
                    <View key={p.key} style={[styles.switchRow, { backgroundColor: c.surface }]}>
                      <Switch value={on} onValueChange={(v) => savePerm(permsOf, p.key, v)} trackColor={{ true: c.accent }} />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[type.body, { color: c.text, fontSize: 15, fontFamily: font.semibold }]}>{p.label}</Text>
                        <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>{p.help}</Text>
                      </View>
                    </View>
                  );
                })}
              <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>
                Cada mudança vale na hora e fica no Registro. O auxiliar nunca mexe no administrador geral nem em outros auxiliares.
              </Text>
            </ScrollView>
            <View style={[styles.actions, { paddingBottom: space(3) }]}>
              <Button title="Pronto" onPress={() => setPermsOf(null)} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/** Pede um texto curto (motivo, observação). O Alert nativo não tem campo de texto no Android nem na web. */
function TextPrompt({ prompt, onClose }: { prompt: PromptConfig | null; onClose: () => void }) {
  const c = useColors();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  if (!prompt) return null;
  const close = () => {
    setText('');
    setError('');
    onClose();
  };
  return (
    <Modal transparent animationType="fade" visible onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.backdrop, { justifyContent: 'center', padding: space(3) }]}>
        <View style={[styles.promptBox, { backgroundColor: c.card }]}>
          <Text style={[type.body, { color: c.text, fontFamily: font.bold, fontSize: 17 }]}>{prompt.title}</Text>
          <Field
            label={prompt.label}
            value={text}
            onChangeText={(v) => {
              setText(v);
              setError('');
            }}
            placeholder={prompt.placeholder}
            multiline
            maxLength={500}
            autoFocus
            error={error}
          />
          <View style={styles.actions}>
            <Button title="Cancelar" variant="secondary" onPress={close} style={{ flex: 1 }} />
            <Button
              title={prompt.confirm}
              color={prompt.danger ? c.danger : undefined}
              onPress={() => {
                if (prompt.required && text.trim().length < 3) {
                  setError('Escreva o motivo.');
                  return;
                }
                prompt.onDone(text.trim());
                close();
              }}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  seg: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, minHeight: 38, borderRadius: radius.pill },
  count: { minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space(2), gap: space(1) },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(1) },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  actions: { flexDirection: 'row', gap: space(1.5), marginTop: space(0.5) },
  person: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), paddingVertical: space(1.25), borderBottomWidth: StyleSheet.hairlineWidth },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { maxHeight: '92%', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: space(2.5), paddingTop: space(2.5) },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), padding: space(1.5), borderRadius: radius.md },
  promptBox: { borderRadius: radius.lg, padding: space(2.5), gap: space(1.5) },
  imgCard: { width: 150, borderWidth: 1.5, borderRadius: radius.md, padding: space(1), gap: 4 },
  img: { width: '100%', height: 110, borderRadius: radius.sm },
});
