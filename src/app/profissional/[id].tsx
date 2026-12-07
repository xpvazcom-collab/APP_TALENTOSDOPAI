import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '../../components/ProfessionalCard';
import { ReviewsSection } from '../../components/Reviews';
import { RatingBadge } from '../../components/Stars';
import { Button, Chip, EmptyState } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { categoryLabel, REPORT_CATEGORIES } from '../../lib/constants';
import { instagramUrl, maskPhone, onlyDigits, openUrl, toE164, whatsappUrl } from '../../lib/format';
import { signedUrls } from '../../lib/images';
import { NO_LIABILITY_SHORT, SAFETY_CONTINUE, SAFETY_TEXT, SAFETY_TITLE } from '../../lib/legal';

/** perfis cujo aviso de segurança já foi mostrado nesta sessão do app */
const warnedPros = new Set<string>();
import { mapsUrl } from '../../lib/maps';
import { AVAILABILITY, labelOf, placeText, SERVICE_MODES, servicesOf } from '../../lib/taxonomy';
import { PRO_COLS, supabase, type Professional } from '../../lib/supabase';
import { font, radius, space, type, useColors } from '../../lib/theme';
import { showAlert } from '../../lib/alert';

type IconName = ComponentProps<typeof Ionicons>['name'];

function ContactButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.contact, { backgroundColor: c.surface, opacity: pressed ? 0.7 : 1 }]}
    >
      <Ionicons name={icon} size={22} color={c.accent} />
      <Text style={[type.caption, { color: c.text }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function ProfessionalScreen() {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { member } = useAuth();

  const [pro, setPro] = useState<Professional | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [favorite, setFavorite] = useState(false);
  const [slide, setSlide] = useState(0);

  const isOwner = !!pro && pro.user_id === member?.user_id;

  useEffect(() => {
    (async () => {
      const [{ data }, { data: fav }] = await Promise.all([
        supabase.from('professionals').select(PRO_COLS).eq('id', id).maybeSingle(),
        supabase.from('favorites').select('professional_id').eq('professional_id', id).eq('user_id', member?.user_id ?? '').maybeSingle(),
      ]);
      let p = (data as unknown as Professional) ?? null;
      // WhatsApp, telefone e e-mail vêm só pela função (com limite por hora, contra cópia da base)
      if (p) {
        const { data: ct, error: ctErr } = await supabase.rpc('professional_contacts', { p_id: p.id });
        if (ctErr) showAlert('Aguarde um pouco', ctErr.message);
        p = { ...p, ...((ct as Partial<Professional>) ?? {}) } as Professional;
      }
      setPro(p);
      // visita: conta para o relatório do profissional e para o alerta de segurança (só números)
      if (p && p.user_id !== member?.user_id) supabase.rpc('log_profile_event', { p_professional: p.id, p_kind: 'view' }).then(() => {});
      setFavorite(!!fav);
      if (p) setUrls(await signedUrls([p.photo_path, ...p.banner_paths]));
      setLoading(false);
    })();
  }, [id, member?.user_id]);

  /** Depois de avaliar: recarrega só as estrelas do perfil. */
  async function refreshRating() {
    const { data } = await supabase.from('professionals').select('rating_avg, rating_service, rating_quality, rating_count').eq('id', id).maybeSingle();
    if (data) setPro((p) => (p ? { ...p, ...(data as Partial<Professional>) } : p));
  }

  async function toggleFavorite() {
    if (!member || !pro) return;
    const next = !favorite;
    setFavorite(next);
    const { error } = next
      ? await supabase.from('favorites').insert({ user_id: member.user_id, professional_id: pro.id })
      : await supabase.from('favorites').delete().eq('user_id', member.user_id).eq('professional_id', pro.id);
    if (error) setFavorite(!next);
  }

  /** Documento 04: aviso "Contrate com segurança" antes do primeiro contato com cada profissional nesta sessão. */
  function safeContact(go: () => void) {
    if (!pro || isOwner || warnedPros.has(pro.id)) return go();
    showAlert(SAFETY_TITLE, SAFETY_TEXT.join('\n'), [
      { text: 'Cancelar', style: 'cancel' },
      { text: SAFETY_CONTINUE, onPress: () => { warnedPros.add(pro.id); go(); } },
    ]);
  }

  function report() {
    if (!pro || !member) return;
    showAlert('Denunciar perfil', 'Qual o motivo? Casos graves saem do ar na hora, até um administrador analisar.', [
      ...REPORT_CATEGORIES.map((cat) => ({
        text: cat.label,
        onPress: async () => {
          const { data, error } = await supabase.rpc('submit_report', { p_professional: pro.id, p_category: cat.key, p_details: null });
          if (error) return showAlert('Não foi possível enviar', error.message);
          const r = data as { protocol: string; hidden: boolean };
          showAlert(
            'Denúncia registrada',
            `Protocolo ${r.protocol}. ${r.hidden ? 'Por segurança, o perfil saiu do ar até a análise.' : 'Um administrador vai analisar.'} Se houver crime, procure também a polícia.`
          );
        },
      })),
      { text: 'Cancelar', style: 'cancel' as const },
    ]);
  }

  function block() {
    if (!pro || !member) return;
    showAlert('Bloquear este perfil?', 'Você não verá mais este profissional na busca.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Bloquear',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('blocks').insert({ user_id: member.user_id, professional_id: pro.id });
          await supabase.from('favorites').delete().eq('user_id', member.user_id).eq('professional_id', pro.id);
          router.back();
        },
      },
    ]);
  }

  // botões flutuando sobre o banner (voltar e favoritar)
  const topBar = (
    <View style={[styles.topBar, { top: insets.top + space(1) }]} pointerEvents="box-none">
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        hitSlop={12}
        accessibilityLabel="Voltar"
        style={[styles.headerBtn, { backgroundColor: c.bg }]}
      >
        <Ionicons name="chevron-back" size={22} color={c.text} />
      </Pressable>
      {pro && !isOwner && (
        <Pressable
          onPress={toggleFavorite}
          hitSlop={12}
          accessibilityLabel={favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
          style={[styles.headerBtn, { backgroundColor: c.bg }]}
        >
          <Ionicons name={favorite ? 'heart' : 'heart-outline'} size={22} color={favorite ? c.danger : c.text} />
        </Pressable>
      )}
    </View>
  );

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }}>
        <ActivityIndicator color={c.accent} />
      </View>
    );
  }

  if (!pro) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: c.bg }}>
        {topBar}
        <EmptyState icon="person-remove-outline" title="Perfil indisponível" text="Este perfil foi removido ou ainda não foi publicado." />
      </View>
    );
  }

  const banners = pro.banner_paths.map((p) => urls[p]).filter(Boolean);
  const bannerHeight = Math.round(width / 3); // proporção 3:1, sem cortar a propaganda
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    setSlide(Math.round(e.nativeEvent.contentOffset.x / width));

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}>
        {/* Carrossel de banners */}
        <View style={{ paddingTop: insets.top, backgroundColor: c.accentSoft }}>
        <View style={{ height: bannerHeight }}>
          {banners.length > 0 && (
            <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onScroll}>
              {banners.map((u, i) => (
                <Image key={i} source={{ uri: u }} style={{ width, height: bannerHeight }} contentFit="cover" transition={250} accessibilityLabel={`Banner ${i + 1} de ${banners.length}`} />
              ))}
            </ScrollView>
          )}
          {banners.length > 1 && (
            <View style={styles.dots}>
              {banners.map((_, i) => (
                <View key={i} style={[styles.dot, { backgroundColor: i === slide ? '#fff' : 'rgba(255,255,255,0.5)', width: i === slide ? 18 : 6 }]} />
              ))}
            </View>
          )}
        </View>
        </View>

        <View style={{ paddingHorizontal: space(2.5), paddingTop: space(2.5), gap: space(2.5) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
            <Avatar uri={pro.photo_path ? urls[pro.photo_path] : undefined} name={pro.display_name} size={88} />
            <View style={{ gap: 4, flex: 1 }}>
              <Text style={[type.title, { color: c.text, fontSize: 22 }]}>{pro.display_name}</Text>
              <Text style={[type.body, { color: c.textMuted }]}>
                {pro.profession}
                {pro.registration ? ` · ${pro.registration}` : ''}
              </Text>
              <RatingBadge avg={pro.rating_avg} count={pro.rating_count} size={14} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Text style={[type.caption, { color: c.accent }]}>
                  {categoryLabel(pro.category)}
                  {pro.specialty && pro.specialty !== pro.profession ? ` › ${pro.specialty}` : ''}
                </Text>
                {!!placeText(pro) && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Ionicons name="location-outline" size={14} color={c.textMuted} />
                    <Text style={[type.caption, { color: c.textMuted }]}>{placeText(pro)}</Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          {servicesOf(pro).length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1) }}>
              {servicesOf(pro).map((a) => (
                <Chip key={a} label={a} />
              ))}
            </View>
          )}

          {/* profissional ou empresa, como atende e quando */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1.5) }}>
            {pro.person_type === 'empresa' && <InfoTag icon="business-outline" text="Empresa" />}
            {!!pro.service_mode && <InfoTag icon={pro.service_mode === 'online' ? 'videocam-outline' : 'walk-outline'} text={`Atendimento ${labelOf(SERVICE_MODES, pro.service_mode).toLowerCase()}`} />}
            {(pro.availability ?? []).length > 0 && <InfoTag icon="time-outline" text={(pro.availability ?? []).map((k) => labelOf(AVAILABILITY, k)).filter(Boolean).join(' · ')} />}
          </View>

          {(pro.discount_pct ?? 0) > 0 && (
            <View style={[styles.congBadge, { backgroundColor: c.gold }]}>
              <Ionicons name="pricetag" size={15} color="#1F3A2A" />
              <Text style={[type.caption, { color: '#1F3A2A', fontFamily: font.bold }]}>{pro.discount_pct}% OFF para quem vem do Talentos do Pai</Text>
            </View>
          )}

          {!!pro.description && <Text style={[type.body, { color: c.text, lineHeight: 24 }]}>{pro.description}</Text>}

          {!!pro.address && (
            <Pressable
              onPress={() => openUrl(mapsUrl(pro.maps_url, pro.address))}
              accessibilityRole="button"
              accessibilityLabel="Como chegar"
              style={({ pressed }) => [styles.mapCard, { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.8 : 1 }]}
            >
              <View style={[styles.mapIcon, { backgroundColor: c.accent }]}>
                <Ionicons name="location" size={20} color={c.onAccent} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[type.caption, { color: c.textMuted }]}>Endereço</Text>
                <Text selectable style={[type.body, { color: c.text, fontSize: 15 }]}>
                  {pro.address || 'Ver localização no mapa'}
                </Text>
              </View>
              <View style={{ alignItems: 'center' }}>
                <Ionicons name="navigate-outline" size={20} color={c.accent} />
                <Text style={[type.caption, { color: c.accent, fontSize: 11 }]}>Como chegar</Text>
              </View>
            </Pressable>
          )}

          <View style={styles.contacts}>
            {pro.phone && <ContactButton icon="call-outline" label="Ligar" onPress={() => safeContact(() => openUrl(`tel:${onlyDigits(toE164(pro.phone!))}`))} />}
            {!pro.phone && <ContactButton icon="call-outline" label="Ligar" onPress={() => safeContact(() => openUrl(`tel:${onlyDigits(toE164(pro.whatsapp))}`))} />}
            <ContactButton icon="mail-outline" label="E-mail" onPress={() => safeContact(() => openUrl(`mailto:${pro.email}`))} />
            {pro.instagram && <ContactButton icon="logo-instagram" label="Instagram" onPress={() => openUrl(instagramUrl(pro.instagram!))} />}
            {pro.linkedin && <ContactButton icon="logo-linkedin" label="LinkedIn" onPress={() => openUrl(pro.linkedin!)} />}
            {pro.website && <ContactButton icon="globe-outline" label="Site" onPress={() => openUrl(pro.website!)} />}
          </View>

          <ReviewsSection pro={pro} onChanged={refreshRating} />

          <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>
            WhatsApp {maskPhone(pro.whatsapp)}
            {pro.phone ? ` · Tel. ${maskPhone(pro.phone)}` : ''} · {pro.email}
          </Text>

          <View style={[styles.disclaimer, { borderColor: c.border }]}>
            <Ionicons name="information-circle-outline" size={18} color={c.textMuted} />
            <Text style={[type.caption, { color: c.textMuted, fontFamily: 'Montserrat_400Regular', flex: 1, lineHeight: 18 }]}>
              {NO_LIABILITY_SHORT}{' '}
              <Text style={{ color: c.accent }} onPress={() => router.push('/termos')}>
                Termos de uso
              </Text>
            </Text>
          </View>

          {!isOwner && (
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: space(3), paddingTop: space(1) }}>
              <Pressable onPress={report} hitSlop={10}>
                <Text style={[type.caption, { color: c.textMuted }]}>Denunciar</Text>
              </Pressable>
              <Pressable onPress={block} hitSlop={10}>
                <Text style={[type.caption, { color: c.textMuted }]}>Bloquear</Text>
              </Pressable>
            </View>
          )}
        </View>
      </ScrollView>

      {topBar}

      {/* WhatsApp sempre à mão */}
      <View style={[styles.sticky, { paddingBottom: insets.bottom + space(1.5), backgroundColor: c.bg, borderTopColor: c.border }]}>
        <Button title="Chamar no WhatsApp" icon="logo-whatsapp" color={c.whatsapp} onPress={() => safeContact(() => {
            if (!isOwner) supabase.rpc('log_profile_event', { p_professional: pro.id, p_kind: 'contact' }).then(() => {});
            openUrl(whatsappUrl(pro.whatsapp, pro.display_name, pro.discount_pct ?? 0));
          })} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  disclaimer: { flexDirection: 'row', gap: space(1), padding: space(1.5), borderRadius: radius.md, borderWidth: 1 },
  congBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill },
  mapCard: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), padding: space(1.5), borderRadius: radius.md, borderWidth: 1 },
  mapIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  topBar: { position: 'absolute', left: space(2), right: space(2), flexDirection: 'row', justifyContent: 'space-between' },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  dots: { position: 'absolute', bottom: 10, alignSelf: 'center', flexDirection: 'row', gap: 6 },
  dot: { height: 6, borderRadius: 3 },
  contacts: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1) },
  contact: { flexGrow: 1, flexBasis: '30%', minHeight: 72, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 6, padding: space(1) },
  sticky: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space(2.5), paddingTop: space(1.5), borderTopWidth: StyleSheet.hairlineWidth },
});

function InfoTag({ icon, text }: { icon: ComponentProps<typeof Ionicons>['name']; text: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <Ionicons name={icon} size={15} color={c.goldText} />
      <Text style={[type.caption, { color: c.textMuted }]}>{text}</Text>
    </View>
  );
}
