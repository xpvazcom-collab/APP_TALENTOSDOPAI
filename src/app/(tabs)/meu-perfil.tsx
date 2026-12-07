import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PageTop } from '../../components/HeaderLogo';
import { Avatar, ProfessionalCard } from '../../components/ProfessionalCard';
import { BannerMaker } from '../../components/BannerMaker';
import { Button, Chip, Field, Notice, SectionTitle } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { shareOnWhatsApp } from '../../lib/invite';
import { appLinkHttps, fillTemplate, useTemplates } from '../../lib/messages';
import { categoryLabel, CATEGORIES, IMAGE_SPECS, MAX_BANNERS, SPECIALTIES } from '../../lib/constants';
import { AVAILABILITY, MAX_SERVICES, PERSON_TYPES, SERVICE_MODES, serviceOptions, servicesOf, suggest, UFS } from '../../lib/taxonomy';
import { PROFESSIONAL_DECLARATION } from '../../lib/legal';
import { addressByCep, cepsByStreet, formatAddress, maskCep, onlyDigits, type CepAddress } from '../../lib/cep';
import { mapsUrl } from '../../lib/maps';
import { firstBlockedReason } from '../../lib/moderation';
import { appeal } from '../../lib/appeal';
import { isValidEmail, isValidPhone, maskPhone, normalizeUrl, openUrl } from '../../lib/format';
import { pickImage, removeImages, requestImageCheck, signedUrls, uploadImage, type PickedImage } from '../../lib/images';
import { supabase, type Professional } from '../../lib/supabase';
import { font, radius, space, type, useColors } from '../../lib/theme';
import { showAlert } from '../../lib/alert';

type ImageSlot = { path?: string; picked?: PickedImage; url: string };

type Form = {
  display_name: string;
  profession: string;
  category: string;
  specialty: string;
  registration: string;
  services: string[];
  person_type: 'pessoa' | 'empresa';
  service_mode: 'presencial' | 'online' | 'ambos';
  availability: string[];
  description: string;
  state: string;
  city: string;
  neighborhood: string;
  cep: string;
  street: string;
  address_number: string;
  complement: string;
  /** mostrar rua e número no perfil (com o botão Como chegar) */
  show_address: boolean;
  discount_pct: number;
  whatsapp: string;
  phone: string;
  email: string;
  instagram: string;
  linkedin: string;
  website: string;
  consent: boolean;
  declaration: boolean;
};

const STEPS = ['Quem sou', 'O que faço', 'Contatos', 'Prévia'];
const OTHER = '__outra__';

const emptyForm = (name = '', phone = ''): Form => ({
  display_name: name,
  profession: '',
  category: '',
  specialty: '',
  registration: '',
  services: [],
  person_type: 'pessoa',
  service_mode: 'presencial',
  availability: [],
  description: '',
  state: '',
  city: '',
  neighborhood: '',
  cep: '',
  street: '',
  address_number: '',
  complement: '',
  show_address: false,
  discount_pct: 0,
  whatsapp: phone ? maskPhone(phone) : '',
  phone: '',
  email: '',
  instagram: '',
  linkedin: '',
  website: '',
  consent: false,
  declaration: false,
});

export default function MyProfile() {
  const c = useColors();
  const router = useRouter();
  const { member, session } = useAuth();
  const template = useTemplates();
  const userId = session?.user.id ?? '';

  const [loading, setLoading] = useState(true);
  const [pro, setPro] = useState<Professional | null>(null);
  const [editing, setEditing] = useState(false);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>(emptyForm());
  const [photo, setPhoto] = useState<ImageSlot | null>(null);
  const [banners, setBanners] = useState<ImageSlot[]>([]);
  const [criarBanner, setCriarBanner] = useState(false);
  const [serviceDraft, setServiceDraft] = useState('');
  // endereço pelo CEP (ou CEP pela rua)
  // regra de publicidade da categoria (ex.: advocacia não anuncia desconto — Provimento 205/2021 da OAB)
  const [adRules, setAdRules] = useState<Record<string, { allow_discount: boolean }>>({});
  useEffect(() => {
    supabase.from('ad_rules').select('category, allow_discount').then(({ data }) =>
      setAdRules(Object.fromEntries(((data as { category: string; allow_discount: boolean }[]) ?? []).map((r) => [r.category, r])))
    );
  }, []);
  const [rejectedImage, setRejectedImage] = useState<{ path: string; reason: string | null } | null>(null);
  const [cepState, setCepState] = useState<'idle' | 'loading' | 'error' | 'notfound'>('idle');
  const [findCep, setFindCep] = useState(false);
  const [streetQuery, setStreetQuery] = useState('');
  const [streetResults, setStreetResults] = useState<CepAddress[] | null>(null);
  const [searchingStreet, setSearchingStreet] = useState(false);
  const [profSearch, setProfSearch] = useState('');
  const [errors, setErrors] = useState<Partial<Record<keyof Form | 'photo', string>>>({});
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState<{ views_30d: number; contacts_30d: number } | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  // cada passo começa do topo
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [step]);

  const load = useCallback(async () => {
    // o próprio perfil vem completo (com WhatsApp, telefone e e-mail) pela função my_professional
    const { data } = await supabase.rpc('my_professional');
    const p = (data as Professional) ?? null;
    // última imagem recusada nos últimos 30 dias (para avisar e permitir pedir revisão)
    Promise.resolve()
      .then(() =>
        supabase
      .from('image_reviews')
      .select('path, reason, checked_at')
      .eq('user_id', userId)
      .eq('status', 'rejected')
      .gt('created_at', new Date(Date.now() - 30 * 864e5).toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      )
      .then(({ data: img }) => setRejectedImage((img?.[0] as { path: string; reason: string | null }) ?? null))
      .catch(() => setRejectedImage(null)); // aviso opcional: uma falha aqui nunca impede a tela de abrir
    setPro(p);
    if (p?.status === 'published') supabase.rpc('my_profile_stats').then(({ data: st }) => setStats((st as { views_30d: number; contacts_30d: number }) ?? null));
    if (p) {
      const urls = await signedUrls([p.photo_path, ...p.banner_paths]);
      setPhoto(p.photo_path ? { path: p.photo_path, url: urls[p.photo_path] ?? '' } : null);
      setBanners(p.banner_paths.map((path) => ({ path, url: urls[path] ?? '' })));
      setForm({
        display_name: p.display_name,
        profession: p.profession,
        category: p.category,
        specialty: p.specialty ?? (p.profession ? OTHER : ''),
        registration: p.registration ?? '',
        services: servicesOf(p),
        person_type: p.person_type ?? 'pessoa',
        service_mode: p.service_mode ?? 'presencial',
        availability: p.availability ?? [],
        description: p.description ?? '',
        state: p.state ?? '',
        city: p.city ?? '',
        neighborhood: p.neighborhood ?? '',
        cep: p.cep ?? '',
        street: p.street ?? '',
        address_number: p.address_number ?? '',
        complement: p.complement ?? '',
        show_address: !!p.address,
        discount_pct: p.discount_pct ?? 0,
        whatsapp: maskPhone(p.whatsapp),
        phone: p.phone ? maskPhone(p.phone) : '',
        email: p.email,
        instagram: p.instagram ?? '',
        linkedin: p.linkedin ?? '',
        website: p.website ?? '',
        consent: p.consent,
        declaration: !!p.terms_accepted_at,
      });
    } else {
      setForm(emptyForm(member?.full_name, session?.user.phone ?? member?.phone ?? ''));
    }
    setLoading(false);
  }, [userId, member?.full_name, member?.phone, session?.user.phone]);

  useEffect(() => {
    load();
  }, [load]);

  // ao voltar para esta aba, atualiza o status (ex.: o admin aprovou enquanto você navegava)
  const editingRef = useRef(editing);
  editingRef.current = editing;
  const loadRef = useRef(load);
  loadRef.current = load;
  useFocusEffect(
    useCallback(() => {
      if (!editingRef.current) loadRef.current();
    }, [])
  );

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const specialtyOptions = SPECIALTIES[form.category] ?? [];
  const discountAllowed = adRules[form.category]?.allow_discount !== false;
  const fullAddress = formatAddress(form);

  function applyAddress(a: CepAddress) {
    setForm((f) => ({ ...f, cep: maskCep(a.cep), street: a.street || f.street, neighborhood: a.neighborhood || f.neighborhood, city: a.city, state: a.state }));
    setStreetResults(null);
    setFindCep(false);
    setCepState('idle');
  }

  async function onCepChange(v: string) {
    const masked = maskCep(v);
    set('cep', masked);
    if (onlyDigits(masked).length !== 8) return setCepState('idle');
    setCepState('loading');
    try {
      const a = await addressByCep(masked);
      if (!a) return setCepState('notfound');
      applyAddress(a);
    } catch {
      setCepState('error');
    }
  }

  async function searchStreet() {
    if (!form.state || form.city.trim().length < 3 || streetQuery.trim().length < 3) {
      return showAlert('Complete a busca', 'Escolha o estado e digite a cidade e pelo menos 3 letras da rua.');
    }
    setSearchingStreet(true);
    try {
      setStreetResults(await cepsByStreet(form.state, form.city, streetQuery));
    } catch {
      showAlert('Não foi possível buscar', 'Verifique sua internet e tente de novo.');
    } finally {
      setSearchingStreet(false);
    }
  }

  /** Ao trocar de profissão, tira os serviços da lista antiga (os digitados pela pessoa ficam). */
  const keepServices = (f: Form, category: string, specialty: string) => {
    const old = new Set(serviceOptions(f.category, f.specialty));
    const next = new Set(serviceOptions(category, specialty));
    return f.services.filter((x) => !old.has(x) || next.has(x));
  };

  function chooseCategory(key: string) {
    if (key === form.category) return;
    setForm((f) => ({
      ...f,
      category: key,
      specialty: '',
      services: keepServices(f, key, ''),
      // limpa o título só se ele veio de uma especialidade sugerida
      profession: Object.values(SPECIALTIES).some((list) => list.includes(f.profession)) ? '' : f.profession,
    }));
    setErrors((e) => ({ ...e, category: undefined, specialty: undefined }));
  }

  function chooseSpecialty(value: string) {
    setForm((f) => {
      const wasSuggested = !f.profession || f.profession === f.specialty || specialtyOptions.includes(f.profession);
      return { ...f, services: keepServices(f, f.category, value), specialty: value, profession: value !== OTHER && wasSuggested ? value : value === OTHER && wasSuggested ? '' : f.profession };
    });
    setErrors((e) => ({ ...e, specialty: undefined, profession: undefined }));
  }

  /** Escolher pela busca: já define área e profissão. */
  function pickSuggestion(category: string, profession: string) {
    setForm((f) => {
      const wasSuggested = !f.profession || f.profession === f.specialty || Object.values(SPECIALTIES).some((l) => l.includes(f.profession));
      return { ...f, category, specialty: profession, services: keepServices(f, category, profession), profession: wasSuggested ? profession : f.profession };
    });
    setErrors((e) => ({ ...e, category: undefined, specialty: undefined, profession: undefined }));
    setProfSearch('');
  }

  function toggleService(v: string) {
    setForm((f) => {
      const has = f.services.includes(v);
      if (!has && f.services.length >= MAX_SERVICES) return f;
      return { ...f, services: has ? f.services.filter((x) => x !== v) : [...f.services, v] };
    });
    setErrors((e) => ({ ...e, services: undefined }));
  }

  function addService() {
    const v = serviceDraft.trim();
    if (!v || form.services.length >= MAX_SERVICES) return;
    if (!form.services.some((a) => a.toLowerCase() === v.toLowerCase())) set('services', [...form.services, v]);
    setServiceDraft('');
  }

  function validate(s: number) {
    const e: typeof errors = {};
    if (s === 0) {
      if (form.display_name.trim().length < 2) e.display_name = 'Digite seu nome ou nome comercial.';
      if (!photo) e.photo = 'Adicione uma foto sua.';
      if (!form.category) e.category = 'Procure sua profissão ou escolha uma área.';
      else if ((SPECIALTIES[form.category] ?? []).length > 0 && form.specialty === '') e.specialty = 'Escolha sua profissão ou toque em "Outra".';
      if (!form.profession.trim()) e.profession = 'Digite como você quer aparecer.';
    }
    if (s === 1) {
      if (form.services.length === 0) e.services = 'Marque ou escreva pelo menos uma especialidade ou serviço.';
      const bad = firstBlockedReason(form.description, form.services.join(' '), form.complement, form.street);
      if (bad) e.description = bad;
      if (form.show_address && (!form.street.trim() || !form.address_number.trim())) e.address_number = 'Para mostrar o endereço, preencha a rua e o número.';
    }
    if (s === 2) {
      if (!isValidPhone(form.whatsapp)) e.whatsapp = 'WhatsApp com DDD.';
      if (form.phone && !isValidPhone(form.phone)) e.phone = 'Telefone com DDD.';
      if (!isValidEmail(form.email)) e.email = 'E-mail inválido.';
      if (!form.consent) e.consent = 'É preciso autorizar a exibição do perfil.';
      const bad = firstBlockedReason(form.instagram, form.website);
      if (bad) e.website = bad;
      if (!form.declaration) e.declaration = 'É preciso aceitar a declaração de responsabilidade.';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function next() {
    if (validate(step)) {
      setStep((s) => Math.min(s + 1, STEPS.length - 1));
      return;
    }
    // texto barrado pelo robô: explica e oferece a revisão humana
    const blocked = step === 1 ? firstBlockedReason(form.description, form.services.join(' '), form.complement, form.street) : step === 2 ? firstBlockedReason(form.instagram, form.website) : null;
    if (blocked) {
      showAlert('O robô barrou um texto', `${blocked} Se achar que é engano, peça revisão a um administrador.`, [
        { text: 'Corrigir', style: 'cancel' },
        { text: 'Pedir revisão', onPress: () => appeal('texto_recusado', { content: [form.description, form.services.join(', '), form.street, form.complement, form.instagram, form.website].filter(Boolean).join(' | ') }) },
      ]);
      return;
    }
    // os campos com problema podem estar fora da tela: diz o que falta
    showAlert('Falta completar', 'Confira os campos marcados em vermelho nesta etapa.');
  }

  async function choosePhoto() {
    const img = await pickImage('photo');
    if (img) {
      setPhoto({ picked: img, url: img.uri });
      setErrors((e) => ({ ...e, photo: undefined }));
      warnIfSmall(img.originalWidth, 'photo');
    }
  }

  async function addBanner() {
    if (banners.length >= MAX_BANNERS) return;
    const img = await pickImage('banner');
    if (img) {
      setBanners((b) => [...b, { picked: img, url: img.uri }]);
      warnIfSmall(img.originalWidth, 'banner');
    }
  }

  function warnIfSmall(width: number, kind: 'photo' | 'banner') {
    const spec = IMAGE_SPECS[kind];
    if (width && width < spec.minWidth) {
      showAlert(
        'Imagem pequena',
        `Esta imagem tem ${width} px de largura e pode ficar sem nitidez. O ideal é ${spec.ideal} (${spec.ratio}). Você pode manter ou trocar.`
      );
    }
  }

  async function save() {
    if (![0, 1, 2].every(validate)) {
      showAlert('Faltam informações', 'Volte aos passos anteriores e confira os campos marcados.');
      return;
    }
    setSaving(true);
    try {
      const oldPaths = pro ? [pro.photo_path, ...pro.banner_paths].filter(Boolean) as string[] : [];

      let photoPath = photo?.path ?? null;
      if (photo?.picked) photoPath = await uploadImage(userId, photo.picked, 'foto');

      const bannerPaths: string[] = [];
      for (let i = 0; i < banners.length; i++) {
        const b = banners[i];
        bannerPaths.push(b.picked ? await uploadImage(userId, b.picked, `banner${i + 1}`) : (b.path as string));
      }

      const payload = {
        user_id: userId,
        display_name: form.display_name.trim(),
        photo_path: photoPath,
        banner_paths: bannerPaths,
        profession: form.profession.trim(),
        category: form.category,
        specialty: form.specialty && form.specialty !== OTHER ? form.specialty : null,
        registration: form.registration.trim() || null,
        services: form.services,
        activities: form.services.slice(0, 5), // compatibilidade com versões antigas do app
        person_type: form.person_type,
        service_mode: form.service_mode,
        availability: form.availability,
        description: form.description.trim() || null,
        state: form.state || null,
        city: form.city.trim() || null,
        neighborhood: form.neighborhood.trim() || null,
        cep: form.cep || null,
        street: form.show_address ? form.street.trim() || null : null,
        address_number: form.show_address ? form.address_number.trim() || null : null,
        complement: form.show_address ? form.complement.trim() || null : null,
        // endereço completo só aparece se a pessoa escolher mostrar; o mapa é montado a partir dele
        address: form.show_address && form.street.trim() ? fullAddress : null,
        maps_url: null,
        discount_pct: discountAllowed ? form.discount_pct : 0,
        whatsapp: form.whatsapp,
        phone: form.phone || null,
        email: form.email.trim().toLowerCase(),
        instagram: form.instagram.trim().replace(/^@/, '') || null,
        linkedin: form.linkedin.trim() ? normalizeUrl(form.linkedin) : null,
        website: form.website.trim() ? normalizeUrl(form.website) : null,
        consent: form.consent,
        visible_to_guests: true,
        show_congregation: false,
        terms_accepted_at: new Date().toISOString(),
        status: 'pending' as const,
      };

      const { error } = pro
        ? await supabase.from('professionals').update(payload).eq('id', pro.id)
        : await supabase.from('professionals').insert(payload);
      if (error) throw error;

      // apaga do armazenamento as imagens que foram trocadas ou removidas
      const keep = new Set([photoPath, ...bannerPaths]);
      await removeImages(oldPaths.filter((p) => !keep.has(p)));
      // imagens novas passam pelo robô de moderação antes de aparecer para os outros
      if (photo?.picked || banners.some((x) => x.picked)) requestImageCheck();

      setEditing(false);
      setStep(0);
      await load();
      const { data: now } = await supabase.rpc('my_professional');
      const st = (now as Professional | null)?.status;
      if (st === 'published') showAlert('Perfil publicado!', 'O robô conferiu tudo e o seu perfil já aparece para a comunidade. As imagens novas aparecem assim que forem liberadas.');
      else showAlert('Perfil em análise', 'O robô encontrou algo para conferir. O motivo aparece aqui no app e foi enviado para o seu e-mail. Revise o texto ou toque em "Pedir revisão".');
    } catch (err) {
      const msg = (err as { message?: string })?.message ?? '';
      if (/Revise|Por segurança/.test(msg)) {
        showAlert('Não foi possível salvar', `${msg} Se achar que é engano, peça revisão a um administrador.`, [
          { text: 'Corrigir', style: 'cancel' },
          { text: 'Pedir revisão', onPress: () => appeal('texto_recusado', { content: [form.display_name, form.description, form.services.join(', ')].filter(Boolean).join(' | ') }) },
        ]);
      } else showAlert('Não foi possível salvar', 'Verifique sua internet e tente de novo.');
    } finally {
      setSaving(false);
    }
  }

  /** O membro não apaga dados sozinho: pede ao administrador (chega em Admin › Mensagens). */
  function askRemoveProfile() {
    showAlert('Pedir para retirar seu perfil?', 'O administrador recebe o pedido e retira o perfil profissional. Sua conta continua ativa.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Enviar pedido',
        onPress: async () => {
          const { error } = await supabase.rpc('send_feedback', { p_message: 'Peço para retirar o meu perfil profissional do app.', p_kind: 'outro', p_target: 'platform' });
          if (error) return showAlert('Não foi possível', 'Tente de novo.');
          showAlert('Pedido enviado', 'Você vê a resposta em Conta › Fale conosco.');
        },
      },
    ]);
  }

  async function deleteProfile() {
    if (!pro) return;
    showAlert('Excluir perfil profissional?', 'Seu perfil, foto e banners serão apagados. Sua conta continua ativa.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('professionals').delete().eq('id', pro.id);
          await removeImages([pro.photo_path ?? '', ...pro.banner_paths]);
          await load();
        },
      },
    ]);
  }

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={c.accent} />
      </SafeAreaView>
    );
  }

  // ---------- Visão do perfil já cadastrado ----------
  if (pro && !editing) {
    const notice = {
      draft: { tone: 'info', icon: 'create-outline', text: 'Rascunho: termine e envie para análise.' },
      pending: { tone: 'warning', icon: 'time-outline', text: `Em análise: o administrador vai revisar seu perfil.${pro.moderation_note ? ' O robô de moderação encontrou termos para conferir na descrição, nos serviços ou nos contatos. Revise o texto ou peça revisão.' : ''}` },
      published: { tone: 'success', icon: 'checkmark-circle-outline', text: 'Publicado: a comunidade Talentos do Pai já encontra você.' },
      rejected: { tone: 'danger', icon: 'alert-circle-outline', text: `Não aprovado${pro.reject_reason ? `: ${pro.reject_reason}` : ''}. Corrija e envie de novo.` },
      hidden: { tone: 'danger', icon: 'eye-off-outline', text: `Perfil oculto${pro.moderation_note ? `: ${pro.moderation_note}` : ' pelo administrador.'} Se achar que houve engano, toque em "Pedir revisão".` },
    }[pro.status] as Parameters<typeof Notice>[0];
    return (
      <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
        <ScrollView contentContainerStyle={{ padding: space(2.5), gap: space(2) }}>
          <PageTop />
          <Text style={[type.title, { color: c.text }]}>Meu perfil</Text>
          <Notice {...notice} />
          <ProfessionalCard pro={pro} photoUrl={photo?.url} onPress={() => router.push({ pathname: '/profissional/[id]', params: { id: pro.id } })} />
          {pro.status === 'published' && !!stats && (
            <View style={[styles.stats, { backgroundColor: c.accentSoft }]}>
              <Ionicons name="trending-up-outline" size={20} color={c.accent} />
              <Text style={[type.caption, { color: c.text, flex: 1, fontFamily: font.regular, lineHeight: 18 }]}>
                Nos últimos 30 dias, seu perfil foi visto <Text style={{ fontFamily: font.bold }}>{stats.views_30d}</Text> vezes e{' '}
                <Text style={{ fontFamily: font.bold }}>{stats.contacts_30d}</Text> pessoas chamaram você no WhatsApp. Continue brilhando!
              </Text>
            </View>
          )}
          <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>Toque no cartão para ver como os outros usuários veem seu perfil.</Text>
          {pro.status === 'published' && (
            <Button
              title="Compartilhar meu perfil"
              icon="logo-whatsapp"
              variant="secondary"
              onPress={() =>
                shareOnWhatsApp(
                  fillTemplate(template('compartilhar_perfil'), { nome: pro.display_name, profissao: pro.profession, link_app: appLinkHttps() })
                )
              }
            />
          )}
          {!!rejectedImage && (
            <Notice
              tone="danger"
              icon="image-outline"
              text={`Uma imagem sua foi recusada${rejectedImage.reason ? `: ${rejectedImage.reason}` : ''}. Envie outra em Editar perfil ou peça revisão.`}
            />
          )}
          {!!rejectedImage && (
            <Button title="Pedir revisão da imagem" icon="chatbox-ellipses-outline" variant="secondary" onPress={() => appeal('imagem_recusada', { ref: rejectedImage.path, content: rejectedImage.reason })} />
          )}
          {pro.status === 'pending' && !!pro.moderation_note && (
            <Button title="Pedir revisão" icon="chatbox-ellipses-outline" variant="secondary" onPress={() => appeal('texto_recusado', { ref: pro.id, content: [pro.description, (pro.services ?? []).join(', ')].filter(Boolean).join(' | ') })} />
          )}
          {pro.status === 'hidden' && (
            <Button title="Pedir revisão" icon="chatbox-ellipses-outline" variant="secondary" onPress={() => appeal('perfil_oculto', { ref: pro.id, content: pro.moderation_note })} />
          )}
          <Button title="Editar perfil" icon="create-outline" onPress={() => { setEditing(true); setStep(0); }} />
          {member?.role === 'super_admin' ? (
            <Button title="Excluir perfil profissional" variant="danger" onPress={deleteProfile} />
          ) : (
            <Button title="Pedir para retirar meu perfil" variant="ghost" onPress={askRemoveProfile} />
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ---------- Formulário em 3 passos + prévia ----------
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: space(2.5), paddingTop: space(2), gap: space(1.5) }}>
          <PageTop />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={[type.title, { color: c.text }]}>{pro ? 'Editar perfil' : 'Criar meu perfil'}</Text>
            {pro && (
              <Pressable onPress={() => { setEditing(false); load(); }} hitSlop={12}>
                <Text style={[type.body, { color: c.accent }]}>Cancelar</Text>
              </Pressable>
            )}
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }} accessibilityLabel={`Passo ${step + 1} de ${STEPS.length}`}>
            {STEPS.map((s, i) => (
              <View key={s} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= step ? c.accent : c.border }} />
            ))}
          </View>
          <Text style={[type.caption, { color: c.textMuted }]}>
            Passo {step + 1} de {STEPS.length} · {STEPS[step]}
          </Text>
        </View>

        <ScrollView ref={scrollRef} contentContainerStyle={{ padding: space(2.5), gap: space(2.5) }} keyboardShouldPersistTaps="handled">
          {step === 0 && (
            <>
              <View style={{ alignItems: 'center', gap: space(1) }}>
                <Pressable onPress={choosePhoto} accessibilityLabel="Escolher foto">
                  <Avatar uri={photo?.url} name={form.display_name || '?'} size={112} />
                  <View style={[styles.camera, { backgroundColor: c.accent, borderColor: c.bg }]}>
                    <Ionicons name="camera" size={18} color={c.onAccent} />
                  </View>
                </Pressable>
                <Text style={[type.caption, { color: errors.photo ? c.danger : c.textMuted }]}>
                  {errors.photo ?? 'Sua foto (obrigatória)'}
                </Text>
                <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular, textAlign: 'center' }]}>
                  Quadrada, rosto bem iluminado · ideal {IMAGE_SPECS.photo.ideal}
                </Text>
              </View>

              <View style={{ gap: space(1) }}>
                <SectionTitle>Banners ou propaganda (até {MAX_BANNERS})</SectionTitle>
                {banners.map((b, i) => (
                  <View key={i} style={[styles.banner, { backgroundColor: c.surface }]}>
                    <Image source={{ uri: b.url }} style={StyleSheet.absoluteFill} contentFit="cover" />
                    <Pressable
                      onPress={() => setBanners((list) => list.filter((_, j) => j !== i))}
                      style={styles.removeBanner}
                      accessibilityLabel={`Remover banner ${i + 1}`}
                      hitSlop={8}
                    >
                      <Ionicons name="close" size={18} color="#fff" />
                    </Pressable>
                  </View>
                ))}
                {banners.length < MAX_BANNERS && (
                  <View style={{ flexDirection: 'row', gap: space(1) }}>
                    <Pressable onPress={addBanner} style={[styles.banner, styles.addBanner, { borderColor: c.border, flex: 1, width: undefined }]}>
                      <Ionicons name="images-outline" size={24} color={c.accent} />
                      <Text style={[type.caption, { color: c.accent }]}>Enviar imagem pronta</Text>
                    </Pressable>
                    <Pressable onPress={() => setCriarBanner(true)} style={[styles.banner, styles.addBanner, { borderColor: c.accent, flex: 1, width: undefined }]} accessibilityRole="button">
                      <Ionicons name="color-wand-outline" size={24} color={c.accent} />
                      <Text style={[type.caption, { color: c.accent }]}>Criar banner com uma frase</Text>
                    </Pressable>
                  </View>
                )}
                <BannerMaker
                  visible={criarBanner}
                  onClose={() => setCriarBanner(false)}
                  onDone={(img) => setBanners((b) => (b.length < MAX_BANNERS ? [...b, { picked: img, url: img.uri }] : b))}
                  profissao={form.profession || form.specialty || ''}
                  cidade={form.city}
                />
                <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>
                  Propaganda do seu trabalho, loja ou serviço, no topo do seu perfil. Tamanho ideal: {IMAGE_SPECS.banner.ideal} (proporção{' '}
                  {IMAGE_SPECS.banner.ratio}), JPG ou PNG. Deixe textos e logotipo no centro: as bordas podem ser cortadas em telas
                  diferentes.
                </Text>
              </View>

              <Field label="Nome de exibição" required value={form.display_name} onChangeText={(v) => set('display_name', v)} placeholder="Ex.: Ana Lima ou Lima Reformas" maxLength={60} error={errors.display_name} />
              <View style={{ gap: space(1) }}>
                <Text style={[type.caption, { color: c.text }]}>Você é</Text>
                <View style={{ flexDirection: 'row', gap: space(1) }}>
                  {PERSON_TYPES.map((t) => (
                    <Chip key={t.key} label={t.label} icon={t.icon} active={form.person_type === t.key} onPress={() => set('person_type', t.key as Form['person_type'])} />
                  ))}
                </View>
              </View>

              {/* Níveis 1 e 2: área e profissão — pela busca ou pela lista */}
              <View style={{ gap: space(1) }}>
                <Text style={[type.caption, { color: c.text }]}>
                  Profissão ou atividade <Text style={{ color: c.danger }}>*</Text>
                </Text>
                {!!form.category && !!form.specialty && form.specialty !== OTHER ? (
                  <View style={[styles.picked, { backgroundColor: c.accentSoft, borderColor: c.border }]}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[type.body, { color: c.text, fontFamily: font.semibold }]}>{form.specialty}</Text>
                      <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>{categoryLabel(form.category)}</Text>
                    </View>
                    <Pressable onPress={() => setForm((f) => ({ ...f, specialty: '' }))} hitSlop={10} accessibilityRole="button">
                      <Text style={[type.caption, { color: c.accent }]}>Trocar</Text>
                    </Pressable>
                  </View>
                ) : (
                  <>
                    <Field
                      label="Procure pelo nome ou pelo serviço"
                      value={profSearch}
                      onChangeText={setProfSearch}
                      placeholder="Ex.: eletricista, bolo, ar-condicionado"
                      autoCorrect={false}
                    />
                    {suggest(profSearch, 8).map((sg) => (
                      <Pressable
                        key={sg.category + sg.profession}
                        onPress={() => pickSuggestion(sg.category, sg.profession)}
                        accessibilityRole="button"
                        style={({ pressed }) => [styles.suggestion, { borderColor: c.border, backgroundColor: pressed ? c.surface : c.card }]}
                      >
                        <Ionicons name="briefcase-outline" size={18} color={c.accent} />
                        <View style={{ flex: 1 }}>
                          <Text style={[type.body, { color: c.text, fontSize: 15 }]}>{sg.profession}</Text>
                          <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>
                            {categoryLabel(sg.category)}
                            {sg.via ? ` · ${sg.via}` : ''}
                          </Text>
                        </View>
                        <Ionicons name="add-circle-outline" size={20} color={c.accent} />
                      </Pressable>
                    ))}
                    <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>Ou escolha pela área:</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1) }}>
                      {CATEGORIES.map((cat) => (
                        <Chip key={cat.key} label={cat.label} icon={cat.icon} active={form.category === cat.key} onPress={() => chooseCategory(cat.key)} />
                      ))}
                    </View>
                    {errors.category && <Text style={[type.caption, { color: c.danger }]}>{errors.category}</Text>}

                    {!!form.category && (
                      <View style={[styles.subPanel, { backgroundColor: c.accentSoft }]}>
                        <Text style={[type.caption, { color: c.text }]}>
                          Profissões em {categoryLabel(form.category)} <Text style={{ color: c.danger }}>*</Text>
                        </Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1) }}>
                          {specialtyOptions.map((sp) => (
                            <Chip key={sp} label={sp} active={form.specialty === sp} onPress={() => chooseSpecialty(sp)} />
                          ))}
                          <Chip label="Outra" icon="add" active={form.specialty === OTHER} onPress={() => chooseSpecialty(OTHER)} />
                        </View>
                        {errors.specialty && <Text style={[type.caption, { color: c.danger }]}>{errors.specialty}</Text>}
                      </View>
                    )}
                  </>
                )}
              </View>

              {!!form.category && (
                <Field
                  label="Título profissional"
                  required
                  value={form.profession}
                  onChangeText={(v) => set('profession', v)}
                  placeholder={form.specialty === OTHER || specialtyOptions.length === 0 ? 'Ex.: Consultor de energia solar' : 'Ex.: Advogada trabalhista'}
                  error={errors.profession}
                  help="É o que aparece embaixo do seu nome. Ajuste como preferir."
                />
              )}

              <Field label="Registro profissional" value={form.registration} onChangeText={(v) => set('registration', v)} placeholder="Ex.: CREA 12345/D, OAB 6789" />
            </>
          )}

          {step === 1 && (
            <>
              {/* Nível 3: especialidades e serviços (vários) */}
              <View style={{ gap: space(1) }}>
                <Text style={[type.caption, { color: c.text }]}>
                  Especialidades e serviços ({form.services.length}/{MAX_SERVICES}) <Text style={{ color: c.danger }}>*</Text>
                </Text>
                <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>
                  Marque tudo o que você faz. Cada item faz você aparecer em mais buscas, sem precisar de outro cadastro.
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1) }}>
                  {[...serviceOptions(form.category, form.specialty), ...form.services.filter((x) => !serviceOptions(form.category, form.specialty).includes(x))].map((sv) => (
                    <Chip key={sv} label={sv} icon={form.services.includes(sv) ? 'checkmark' : undefined} active={form.services.includes(sv)} onPress={() => toggleService(sv)} />
                  ))}
                </View>
                <Field
                  label="Outro serviço"
                  value={serviceDraft}
                  onChangeText={setServiceDraft}
                  placeholder="Ex.: Laudo de vizinhança"
                  onSubmitEditing={addService}
                  returnKeyType="done"
                  submitBehavior="submit"
                  editable={form.services.length < MAX_SERVICES}
                  error={errors.services}
                />
                <Button title="Adicionar" variant="secondary" icon="add" onPress={addService} disabled={!serviceDraft.trim() || form.services.length >= MAX_SERVICES} />
              </View>

              <View style={{ gap: space(1) }}>
                <Text style={[type.caption, { color: c.text }]}>Como você atende</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1) }}>
                  {SERVICE_MODES.map((m) => (
                    <Chip key={m.key} label={m.label} active={form.service_mode === m.key} onPress={() => set('service_mode', m.key as Form['service_mode'])} />
                  ))}
                </View>
              </View>

              <View style={{ gap: space(1) }}>
                <Text style={[type.caption, { color: c.text }]}>Quando você atende</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1) }}>
                  {AVAILABILITY.map((a) => (
                    <Chip
                      key={a.key}
                      label={a.label}
                      active={form.availability.includes(a.key)}
                      onPress={() => set('availability', form.availability.includes(a.key) ? form.availability.filter((x) => x !== a.key) : [...form.availability, a.key])}
                    />
                  ))}
                </View>
              </View>

              <Field
                label="Sobre você e seu trabalho"
                value={form.description}
                onChangeText={(v) => set('description', v)}
                placeholder="Conte em poucas linhas o que você faz, há quanto tempo e onde atende."
                multiline
                maxLength={500}
                help={`${form.description.length}/500`}
              />
              {discountAllowed ? (
                <View style={{ gap: space(1) }}>
                <Text style={[type.caption, { color: c.text }]}>Desconto para quem vem do Talentos do Pai (opcional)</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1) }}>
                  {[0, 5, 10, 15, 20].map((d) => (
                    <Chip key={d} label={d === 0 ? 'Sem desconto' : `${d}%`} icon={d ? 'pricetag-outline' : undefined} active={form.discount_pct === d} onPress={() => set('discount_pct', d)} />
                  ))}
                </View>
                {form.discount_pct > 0 && (
                  <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>
                    Seu perfil ganha o selo "{form.discount_pct}% OFF Talentos do Pai", e quem chamar no WhatsApp já pede o desconto. A oferta é sua: combine as condições com o cliente.
                  </Text>
                )}
              </View>
              ) : (
                <Notice tone="info" icon="information-circle-outline" text="Na sua área, as regras do conselho profissional não permitem anunciar desconto. Por isso o selo de desconto não aparece." />
              )}

              <View style={{ gap: space(1.25) }}>
                <Text style={[type.caption, { color: c.text }]}>Onde você atende</Text>
                <Field
                  label="CEP"
                  value={form.cep}
                  onChangeText={onCepChange}
                  keyboardType="number-pad"
                  placeholder="00000-000"
                  maxLength={9}
                  help={
                    cepState === 'loading'
                      ? 'Buscando o endereço…'
                      : cepState === 'notfound'
                        ? 'CEP não encontrado. Confira os números ou busque pela rua.'
                        : cepState === 'error'
                          ? 'Não foi possível buscar agora. Preencha o endereço abaixo.'
                          : 'Digite o CEP e o endereço é preenchido sozinho.'
                  }
                />
                <Button title={findCep ? 'Fechar busca' : 'Não sei o CEP: buscar pela rua'} variant="ghost" icon="search-outline" onPress={() => setFindCep((v) => !v)} />
                {findCep && (
                  <View style={[styles.subPanel, { backgroundColor: c.surface }]}>
                    <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>Escolha o estado, digite a cidade e o nome da rua.</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(1) }} keyboardShouldPersistTaps="handled">
                      {UFS.map((uf) => (
                        <Chip key={uf} label={uf} active={form.state === uf} onPress={() => set('state', uf)} />
                      ))}
                    </ScrollView>
                    <Field label="Cidade" value={form.city} onChangeText={(v) => set('city', v)} placeholder="Ex.: Goiânia" />
                    <Field label="Rua" value={streetQuery} onChangeText={setStreetQuery} placeholder="Ex.: Avenida Portugal" />
                    <Button title="Buscar CEP" icon="search" variant="secondary" loading={searchingStreet} onPress={searchStreet} />
                    {streetResults?.length === 0 && (
                      <Text style={[type.caption, { color: c.textMuted }]}>Nada encontrado. Confira o estado, a cidade e o nome da rua.</Text>
                    )}
                    {streetResults?.map((r) => (
                      <Pressable
                        key={r.cep + r.street + r.neighborhood}
                        onPress={() => applyAddress(r)}
                        style={({ pressed }) => [styles.cepRow, { borderColor: c.border, opacity: pressed ? 0.7 : 1 }]}
                        accessibilityRole="button"
                      >
                        <Text style={[type.body, { color: c.text, fontSize: 15 }]}>{r.street}</Text>
                        <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>
                          {r.neighborhood} · CEP {r.cep}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}
                <Field label="Rua" value={form.street} onChangeText={(v) => set('street', v)} placeholder="Preenchida pelo CEP" />
                <View style={{ flexDirection: 'row', gap: space(1.5) }}>
                  <View style={{ flex: 1 }}>
                    <Field label="Número" value={form.address_number} onChangeText={(v) => set('address_number', v)} placeholder="Ex.: 1148" error={errors.address_number} />
                  </View>
                  <View style={{ flex: 1.4 }}>
                    <Field label="Complemento" value={form.complement} onChangeText={(v) => set('complement', v)} placeholder="Ex.: Sala 2501" />
                  </View>
                </View>
                <Field label="Bairro" value={form.neighborhood} onChangeText={(v) => set('neighborhood', v)} placeholder="Ex.: Setor Marista" />
                <View style={{ flexDirection: 'row', gap: space(1.5) }}>
                  <View style={{ flex: 2 }}>
                    <Field label="Cidade" value={form.city} onChangeText={(v) => set('city', v)} placeholder="Ex.: Goiânia" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field label="UF" value={form.state} onChangeText={(v) => set('state', v.toUpperCase().slice(0, 2))} autoCapitalize="characters" placeholder="GO" />
                  </View>
                </View>
                <View style={[styles.consent, { backgroundColor: c.surface, borderColor: 'transparent' }]}>
                  <Switch value={form.show_address} onValueChange={(v) => set('show_address', v)} trackColor={{ true: c.accent }} />
                  <Text style={[type.body, { color: c.text, flex: 1, fontSize: 15 }]}>
                    Tenho loja, consultório ou escritório: mostrar rua e número no perfil, com o botão Como chegar.
                  </Text>
                </View>
                {form.show_address && !!form.street.trim() && (
                  <View style={{ gap: 4 }}>
                    <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>{fullAddress}</Text>
                    <Button title="Ver no Google Maps" variant="ghost" icon="navigate-outline" onPress={() => openUrl(mapsUrl(null, fullAddress))} />
                  </View>
                )}
                {!form.show_address && (
                  <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>
                    Sem essa opção, o perfil mostra só o bairro e a cidade.
                  </Text>
                )}
              </View>
            </>
          )}

          {step === 2 && (
            <>
              <Field label="WhatsApp" required value={form.whatsapp} onChangeText={(v) => set('whatsapp', maskPhone(v))} keyboardType="phone-pad" placeholder="(62) 99999-9999" error={errors.whatsapp} help="Já preenchido com o celular do seu login." />
              <Field label="Telefone" value={form.phone} onChangeText={(v) => set('phone', maskPhone(v))} keyboardType="phone-pad" placeholder="(62) 3333-3333" error={errors.phone} />
              <Field label="E-mail" required value={form.email} onChangeText={(v) => set('email', v)} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="voce@email.com" error={errors.email} />
              <Field label="Instagram" value={form.instagram} onChangeText={(v) => set('instagram', v)} autoCapitalize="none" placeholder="@seuperfil" />
              <Field label="LinkedIn" value={form.linkedin} onChangeText={(v) => set('linkedin', v)} autoCapitalize="none" keyboardType="url" placeholder="linkedin.com/in/seunome" />
              <Field label="Site" value={form.website} onChangeText={(v) => set('website', v)} autoCapitalize="none" keyboardType="url" placeholder="www.seusite.com.br" />

              <View style={[styles.consent, { backgroundColor: c.surface, borderColor: errors.consent ? c.danger : 'transparent' }]}>
                <Switch value={form.consent} onValueChange={(v) => set('consent', v)} trackColor={{ true: c.accent }} />
                <Text style={[type.body, { color: c.text, flex: 1, fontSize: 15 }]}>
                  Autorizo mostrar meu perfil e meus contatos aos usuários do Talentos do Pai, conforme a{' '}
                  <Text style={{ color: c.accent }} onPress={() => router.push('/privacidade')}>
                    Política de Privacidade
                  </Text>
                  . Minhas fotos passam por uma análise automática de segurança antes de aparecer.
                </Text>
              </View>
              {errors.consent && <Text style={[type.caption, { color: c.danger }]}>{errors.consent}</Text>}

              <View style={[styles.consent, { backgroundColor: c.surface, borderColor: errors.declaration ? c.danger : 'transparent' }]}>
                <Switch value={form.declaration} onValueChange={(v) => set('declaration', v)} trackColor={{ true: c.accent }} />
                <Text style={[type.body, { color: c.text, flex: 1, fontSize: 15 }]}>
                  {PROFESSIONAL_DECLARATION}{' '}
                  <Text style={{ color: c.accent }} onPress={() => router.push('/termos')}>
                    Ler os Termos de uso
                  </Text>
                </Text>
              </View>
              {errors.declaration && <Text style={[type.caption, { color: c.danger }]}>{errors.declaration}</Text>}

            </>
          )}

          {step === 3 && (
            <>
              <Text style={[type.body, { color: c.textMuted }]}>É assim que os usuários verão você na busca:</Text>
              <ProfessionalCard pro={{ ...form, activities: form.services }} photoUrl={photo?.url} preview />
              <Notice tone="info" icon="shield-checkmark-outline" text="Depois de enviar, o administrador revisa e publica seu perfil." />
            </>
          )}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: c.border, backgroundColor: c.bg }]}>
          {step > 0 && <Button title="Voltar" variant="secondary" onPress={() => setStep((s) => s - 1)} style={{ flex: 1 }} />}
          {step < STEPS.length - 1 ? (
            <Button title="Continuar" onPress={next} style={{ flex: 2 }} />
          ) : (
            <Button title="Enviar para análise" icon="send" onPress={save} loading={saving} style={{ flex: 2 }} />
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  subPanel: { gap: space(1), padding: space(1.5), borderRadius: radius.md },
  picked: { flexDirection: 'row', alignItems: 'center', gap: space(1), padding: space(1.5), borderRadius: radius.md, borderWidth: 1 },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), padding: space(1.5), borderRadius: radius.md, borderWidth: 1 },
  camera: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
  },
  banner: { width: '100%', aspectRatio: 3, borderRadius: radius.md, overflow: 'hidden' },
  addBanner: { borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 4 },
  removeBanner: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  consent: { flexDirection: 'row', gap: space(1.5), padding: space(2), borderRadius: radius.md, alignItems: 'center', borderWidth: 1.5 },
  cepRow: { borderTopWidth: 1, paddingVertical: space(1.25), gap: 2 },
  stats: { flexDirection: 'row', alignItems: 'center', gap: space(1.25), padding: space(1.5), borderRadius: radius.md },
  footer: { flexDirection: 'row', gap: space(1.5), padding: space(2), borderTopWidth: StyleSheet.hairlineWidth },
});
