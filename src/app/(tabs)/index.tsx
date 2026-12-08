import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ProfessionalCard, ProfessionalCardSkeleton } from '../../components/ProfessionalCard';
import { Button, Chip, EmptyState, webNoOutline } from '../../components/ui';
import { VerseCard } from '../../components/VerseCard';
import { useUnreadAnnouncements } from '../../lib/announcements';
import { useAuth } from '../../lib/auth';
import { CATEGORIES, categoryLabel, SPECIALTIES } from '../../lib/constants';
import { ConteOQuePrecisa } from '../../components/ConteOQuePrecisa';
import { AVAILABILITY, categoryKey, matchesQuery, norm, PERSON_TYPES, searchText, SERVICE_MODES, servicesOf, suggest } from '../../lib/taxonomy';
import { signedUrls } from '../../lib/images';
import { supabase, type Professional } from '../../lib/supabase';
import { font, radius, space, type, useColors } from '../../lib/theme';

type Row = Pick<
  Professional,
  | 'id' | 'display_name' | 'profession' | 'category' | 'specialty' | 'city' | 'activities' | 'photo_path'
  | 'services' | 'state' | 'neighborhood' | 'person_type' | 'service_mode' | 'availability'
  | 'rating_avg' | 'rating_count' | 'discount_pct'
>;
type SortKey = 'name' | 'profession' | 'city' | 'rating';

const SORTS: [SortKey, string][] = [
  ['name', 'Nome (A–Z)'],
  ['profession', 'Profissão (A–Z)'],
  ['city', 'Cidade (A–Z)'],
  ['rating', 'Melhor avaliados'],
];


/** Primeiro nome, pulando títulos como "Pr." ou "Dra.". */
const firstName = (full?: string | null) =>
  (full ?? '').split(' ').find((w) => w && !/^(pr|pra|dr|dra|ev|pb|presb|dc|diac)\.?$/i.test(w)) ?? '';

/** Especialidade de um perfil: a escolhida na lista ou, em perfis antigos, a profissão escrita. */
const specialtyOf = (r: Row) => r.specialty || r.profession;

export default function Search() {
  const c = useColors();
  const router = useRouter();
  const { member, churchName, churchInfo, isGuest } = useAuth();
  const scheme = useColorScheme();
  const unread = useUnreadAnnouncements(!!member);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [specialty, setSpecialty] = useState<string | null>(null); // nível 2: profissão
  const [service, setService] = useState<string | null>(null); // nível 3: especialidade/serviço
  const [uf, setUf] = useState<string | null>(null);
  const [city, setCity] = useState<string | null>(null);
  const [hood, setHood] = useState<string | null>(null);
  const [mode, setMode] = useState<'presencial' | 'online' | null>(null);
  const [ptype, setPtype] = useState<string | null>(null);
  const [avail, setAvail] = useState<string | null>(null);
  const [minStars, setMinStars] = useState<number | null>(null);
  const [onlyDiscount, setOnlyDiscount] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>('name');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [conteOpen, setConteOpen] = useState(false);

  const [rows, setRows] = useState<Row[]>([]);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const reqId = useRef(0);

  // Busca todos os publicados uma vez; filtros e texto rodam no aparelho (instantâneo).
  const load = useCallback(async () => {
    const id = ++reqId.current;
    const [{ data }, { data: blocked }] = await Promise.all([
      supabase
        .from('professionals')
        .select('id, display_name, profession, category, specialty, city, activities, photo_path, services, state, neighborhood, person_type, service_mode, availability, rating_avg, rating_count, discount_pct')
        .eq('status', 'published')
        .order('display_name')
        .limit(500),
      supabase.from('blocks').select('professional_id').eq('user_id', member?.user_id ?? ''),
    ]);
    if (id !== reqId.current) return;
    const hidden = new Set((blocked ?? []).map((b) => b.professional_id));
    const list = ((data as Row[]) ?? []).filter((r) => !hidden.has(r.id)).map((r) => ({ ...r, category: categoryKey(r.category) }));
    setRows(list);
    setPhotos(await signedUrls(list.map((r) => r.photo_path)));
    setLoading(false);
  }, [member?.user_id]);

  useEffect(() => {
    load();
  }, [load]);

  // ao voltar para a aba (ex.: depois de bloquear alguém), atualiza
  const latestLoad = useRef(load);
  latestLoad.current = load;
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      latestLoad.current();
    }, [])
  );

  // ---------- filtros ----------
  // texto de busca de cada perfil (nome, profissão, serviços e sinônimos), calculado uma vez
  const haystack = useMemo(() => new Map(rows.map((r) => [r.id, searchText(r)])), [rows]);
  const matchesText = useCallback((r: Row) => matchesQuery(haystack.get(r.id) ?? '', query), [haystack, query]);

  const same = (a?: string | null, b?: string | null) => norm(a ?? '') === norm(b ?? '');
  /** Todos os filtros, menos o que for pedido em "skip" (para contar as opções de cada filtro). */
  const passes = useCallback(
    (r: Row, skip: string[] = []) =>
      matchesText(r) &&
      (skip.includes('category') || !category || r.category === category) &&
      (skip.includes('specialty') || !specialty || same(specialtyOf(r), specialty)) &&
      (skip.includes('service') || !service || servicesOf(r).some((x) => same(x, service))) &&
      (skip.includes('uf') || !uf || r.state === uf) &&
      (skip.includes('city') || !city || same(r.city, city)) &&
      (skip.includes('hood') || !hood || same(r.neighborhood, hood)) &&
      (skip.includes('mode') || !mode || r.service_mode === mode || r.service_mode === 'ambos') &&
      (skip.includes('ptype') || !ptype || (r.person_type ?? 'pessoa') === ptype) &&
      (skip.includes('avail') || !avail || (r.availability ?? []).includes(avail)) &&
      (skip.includes('stars') || !minStars || ((r.rating_count ?? 0) > 0 && (r.rating_avg ?? 0) >= minStars)) &&
      (!onlyDiscount || (r.discount_pct ?? 0) > 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [matchesText, category, specialty, service, uf, city, hood, mode, ptype, avail, minStars, onlyDiscount]
  );

  const filtered = useMemo(() => {
    const field = (r: Row) => (sortBy === 'name' ? r.display_name : sortBy === 'profession' ? r.profession : r.city ?? '');
    const byRating = (a: Row, b: Row) =>
      (b.rating_avg ?? 0) - (a.rating_avg ?? 0) || (b.rating_count ?? 0) - (a.rating_count ?? 0) || a.display_name.localeCompare(b.display_name, 'pt-BR');
    return rows.filter((r) => passes(r)).sort((a, b) => (sortBy === 'rating' ? byRating(a, b) : field(a).localeCompare(field(b), 'pt-BR')));
  }, [rows, passes, sortBy]);

  /** Opções de um filtro com quantos profissionais cada uma tem (respeitando os outros filtros). */
  const countBy = useCallback(
    (skip: string[], values: (r: Row) => (string | null | undefined)[]) => {
      const counts = new Map<string, [string, number]>();
      for (const r of rows) {
        if (!passes(r, skip)) continue;
        for (const v of new Set(values(r).map((x) => x?.trim()).filter((x): x is string => !!x))) {
          const k = norm(v);
          const cur = counts.get(k);
          counts.set(k, [cur?.[0] ?? v, (cur?.[1] ?? 0) + 1]);
        }
      }
      return [...counts.values()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'));
    },
    [rows, passes]
  );

  const categoryCounts = useMemo(() => Object.fromEntries(countBy(['category', 'specialty', 'service'], (r) => [r.category])), [countBy]);
  const specialtyCounts = useMemo(() => (category ? countBy(['specialty', 'service'], (r) => [specialtyOf(r)]) : []), [countBy, category]);
  const serviceCounts = useMemo(() => (specialty ? countBy(['service'], (r) => servicesOf(r)) : []), [countBy, specialty]);
  const ufCounts = useMemo(() => countBy(['uf', 'city', 'hood'], (r) => [r.state]), [countBy]);
  const cityCounts = useMemo(() => countBy(['city', 'hood'], (r) => [r.city]), [countBy]);
  const hoodCounts = useMemo(() => (city ? countBy(['hood'], (r) => [r.neighborhood]) : []), [countBy, city]);

  /** Sugestões enquanto digita: profissões com alguém cadastrado (ex.: "ar-condicionado" → Técnico em Ar-Condicionado). */
  const suggestions = useMemo(() => {
    if (norm(query).length < 3 || specialty) return [];
    return suggest(query, 12)
      .filter((sg) => rows.some((r) => r.category === sg.category && same(specialtyOf(r), sg.profession)))
      .slice(0, 4);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, rows, specialty]);

  const activeFilters =
    [category, specialty, service, uf, city, hood, mode, ptype, avail, minStars, onlyDiscount].filter(Boolean).length + Number(sortBy !== 'name');

  function pickCategory(key: string | null) {
    setCategory((cur) => (cur === key ? null : key));
    setSpecialty(null);
    setService(null);
  }
  function pickSpecialty(v: string | null) {
    setSpecialty((cur) => (cur === v ? null : v));
    setService(null);
  }
  function pickSuggestion(cat: string, prof: string) {
    setCategory(cat);
    setSpecialty(prof);
    setService(null);
    setQuery('');
  }
  function clearFilters() {
    setCategory(null);
    setSpecialty(null);
    setService(null);
    setUf(null);
    setCity(null);
    setHood(null);
    setMode(null);
    setPtype(null);
    setAvail(null);
    setMinStars(null);
    setOnlyDiscount(false);
    setSortBy('name');
  }

  // ---------- cabeçalho ----------
  const header = (
    <View style={{ gap: space(2), paddingBottom: space(1) }}>
      <View style={styles.brandRow}>
        <View style={[styles.brandPlate, { backgroundColor: c.brandPlate }]}>
          <Image source={require('../../../assets/brand-horizontal.jpg')} style={styles.brandImg} contentFit="contain" accessibilityLabel="Talentos do Pai" />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1), flexShrink: 1 }}>
          <Pressable
            onPress={() => router.push('/favoritos')}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Favoritos"
            style={[styles.bell, { backgroundColor: c.surface }]}
          >
            <Ionicons name="heart-outline" size={21} color={c.accent} />
          </Pressable>
          <Pressable
            onPress={() => router.push('/avisos')}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={unread > 0 ? `Avisos, ${unread} novo(s)` : 'Avisos'}
            style={[styles.bell, { backgroundColor: c.surface }]}
          >
            <Ionicons name={unread > 0 ? 'notifications' : 'notifications-outline'} size={21} color={c.accent} />
            {unread > 0 && (
              <View style={[styles.bellBadge, { backgroundColor: c.gold, borderColor: c.bg }]}>
                <Text style={{ color: '#1F3A2A', fontFamily: font.bold, fontSize: 10.5 }}>{unread > 9 ? '9+' : unread}</Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>

      <View style={{ gap: 4 }}>
        <Text style={[type.title, { color: c.text }]}>Olá, {firstName(member?.full_name) || 'bem-vindo(a)'}!</Text>
        <Text style={[type.body, { color: c.textMuted, fontSize: 15 }]}>
          {isGuest ? 'Encontre profissionais de confiança da nossa comunidade.' : 'Encontre os talentos da sua comunidade.'}
        </Text>
      </View>

      {!query && !category && <VerseCard compact />}

      {/* boas-vindas ao convidado */}
      {isGuest && (
        <View style={[styles.welcome, { backgroundColor: c.accentSoft, borderColor: c.border }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="heart-outline" size={18} color={c.goldText} />
            <Text style={[type.caption, { color: c.goldText }]}>
              {churchInfo?.inviter_name ? `Você foi indicado(a) por ${churchInfo.inviter_name.split(' ')[0]}` : 'Você é nosso convidado'}
            </Text>
          </View>
          {!!churchInfo?.welcome_message && <Text style={[type.body, { color: c.text, fontSize: 15, lineHeight: 22 }]}>{churchInfo.welcome_message}</Text>}
          <Text style={[styles.verse, { color: c.textMuted }]}>“Cada um exerça o dom que recebeu para servir aos outros.” 1 Pedro 4:10</Text>
        </View>
      )}

      <View style={styles.searchRow}>
        <View style={[styles.search, { backgroundColor: c.surface }]}>
          <Ionicons name="search" size={20} color={c.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Profissão, nome ou serviço"
            placeholderTextColor={c.textMuted}
            style={[type.body, { flex: 1, color: c.text }, webNoOutline]}
            returnKeyType="search"
            clearButtonMode="while-editing"
            accessibilityLabel="Buscar profissionais"
          />
        </View>
        <Pressable
          onPress={() => setFiltersOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={activeFilters ? `Filtros, ${activeFilters} ativos` : 'Filtros'}
          style={({ pressed }) => [styles.filterBtn, { backgroundColor: activeFilters ? c.accent : c.surface, opacity: pressed ? 0.8 : 1 }]}
        >
          <Ionicons name="options-outline" size={22} color={activeFilters ? c.onAccent : c.text} />
          {activeFilters > 0 && (
            <View style={[styles.badge, { backgroundColor: c.gold }]}>
              <Text style={styles.badgeText}>{activeFilters}</Text>
            </View>
          )}
        </Pressable>
      </View>

      <Pressable
        onPress={() => setConteOpen(true)}
        accessibilityRole="button"
        style={({ pressed }) => [styles.suggestion, { borderColor: c.accent, backgroundColor: pressed ? c.surface : c.accentSoft }]}
      >
        <Ionicons name="chatbubble-ellipses-outline" size={18} color={c.accent} />
        <Text style={[type.body, { color: c.text, fontSize: 15, flex: 1 }]} numberOfLines={2}>
          Não sabe o nome do profissional? <Text style={{ color: c.accent, fontWeight: '700' }}>Conte o que você precisa</Text>
        </Text>
        <Ionicons name="mic-outline" size={18} color={c.accent} />
      </Pressable>
      <ConteOQuePrecisa
        visible={conteOpen}
        onClose={() => setConteOpen(false)}
        cidades={[...new Set(rows.map((r) => r.city ?? '').filter(Boolean))]}
        quantos={(cat, prof, cid) => rows.filter((r) => r.category === cat && same(specialtyOf(r), prof) && (!cid || same(r.city, cid))).length}
        onEscolher={(cat, prof, cid) => {
          pickSuggestion(cat, prof);
          if (cid) setCity(cid);
        }}
      />

      {suggestions.length > 0 && (
        <View style={{ gap: 6 }}>
          {suggestions.map((sg) => (
            <Pressable
              key={sg.category + sg.profession}
              onPress={() => pickSuggestion(sg.category, sg.profession)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.suggestion, { borderColor: c.border, backgroundColor: pressed ? c.surface : c.card }]}
            >
              <Ionicons name="search-outline" size={16} color={c.accent} />
              <Text style={[type.body, { color: c.text, fontSize: 15, flex: 1 }]} numberOfLines={1}>
                {sg.profession}
                <Text style={{ color: c.textMuted, fontSize: 13 }}> · {categoryLabel(sg.category)}</Text>
              </Text>
              <Ionicons name="arrow-forward" size={16} color={c.textMuted} />
            </Pressable>
          ))}
        </View>
      )}

      {/* Nível 1: categorias */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(1) }}>
        <Chip label="Todos" icon="grid-outline" active={!category} onPress={() => pickCategory(null)} />
        {CATEGORIES.filter((cat) => categoryCounts[cat.key] || category === cat.key).map((cat) => (
          <Chip
            key={cat.key}
            label={`${cat.label} · ${categoryCounts[cat.key] ?? 0}`}
            icon={cat.icon}
            active={category === cat.key}
            onPress={() => pickCategory(cat.key)}
          />
        ))}
      </ScrollView>

      {/* Nível 2: especialidades da categoria escolhida */}
      {!!category && specialtyCounts.length > 1 && (
        <View style={[styles.subPanel, { backgroundColor: c.accentSoft }]}>
          <Text style={[type.caption, { color: c.text }]}>Profissões em {categoryLabel(category)}</Text>
          <View style={styles.wrap}>
            {specialtyCounts.map(([s, n]) => (
              <Pressable
                key={s}
                onPress={() => pickSpecialty(s)}
                disabled={n === 0 && specialty !== s}
                accessibilityRole="button"
                accessibilityState={{ selected: specialty === s, disabled: n === 0 }}
                style={[
                  styles.subChip,
                  { backgroundColor: specialty === s ? c.accent : c.card, borderColor: c.border, opacity: n === 0 ? 0.45 : 1 },
                ]}
              >
                <Text style={[type.caption, { color: specialty === s ? c.onAccent : c.text }]}>{s}</Text>
                <Text style={[type.caption, { color: specialty === s ? c.onAccent : c.textMuted, fontFamily: font.regular }]}>{n}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {/* Nível 3: especialidades e serviços da profissão escolhida */}
      {!!specialty && serviceCounts.length > 0 && (
        <View style={[styles.subPanel, { backgroundColor: c.surface }]}>
          <Text style={[type.caption, { color: c.text }]}>Especialidades de {specialty}</Text>
          <View style={styles.wrap}>
            {serviceCounts.map(([sv, n]) => (
              <Pressable
                key={sv}
                onPress={() => setService(service === sv ? null : sv)}
                accessibilityRole="button"
                accessibilityState={{ selected: service === sv }}
                style={[styles.subChip, { backgroundColor: service === sv ? c.accent : c.card, borderColor: c.border }]}
              >
                <Text style={[type.caption, { color: service === sv ? c.onAccent : c.text }]}>{sv}</Text>
                <Text style={[type.caption, { color: service === sv ? c.onAccent : c.textMuted, fontFamily: font.regular }]}>{n}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      <View style={styles.resultRow}>
        <Text style={[type.caption, { color: c.textMuted }]}>
          {loading
            ? 'Buscando profissionais…'
            : `${filtered.length} ${filtered.length === 1 ? 'profissional' : 'profissionais'}${
                city ? ` em ${city}` : ''
              }`}
        </Text>
        {activeFilters > 0 && (
          <Pressable onPress={clearFilters} hitSlop={10} accessibilityRole="button">
            <Text style={[type.caption, { color: c.accent }]}>Limpar filtros</Text>
          </Pressable>
        )}
      </View>
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      {/* Painel de filtros */}
      <Modal visible={filtersOpen} animationType="slide" transparent onRequestClose={() => setFiltersOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setFiltersOpen(false)}>
          <Pressable style={[styles.sheet, { backgroundColor: c.bg }]} onPress={() => {}}>
            <View style={[styles.grabber, { backgroundColor: c.border }]} />
            <View style={styles.sheetTitle}>
              <Text style={[type.title, { color: c.text, fontSize: 20 }]}>Filtrar profissionais</Text>
              <Pressable onPress={() => setFiltersOpen(false)} hitSlop={12} accessibilityLabel="Fechar filtros">
                <Ionicons name="close" size={26} color={c.text} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ gap: space(2.5), paddingBottom: space(2) }} showsVerticalScrollIndicator={false}>
              <FilterGroup title="Área de atuação">
                <Chip label="Todas" active={!category} onPress={() => pickCategory(null)} />
                {CATEGORIES.filter((cat) => categoryCounts[cat.key] || category === cat.key).map((cat) => (
                  <Chip key={cat.key} label={`${cat.label} · ${categoryCounts[cat.key] ?? 0}`} icon={cat.icon} active={category === cat.key} onPress={() => pickCategory(cat.key)} />
                ))}
              </FilterGroup>
              {!!category && specialtyCounts.length > 0 && (
                <FilterGroup title="Profissão">
                  <Chip label="Todas" active={!specialty} onPress={() => pickSpecialty(null)} />
                  {specialtyCounts.map(([v, n]) => (
                    <Chip key={v} label={`${v} · ${n}`} active={specialty === v} onPress={() => pickSpecialty(v)} />
                  ))}
                </FilterGroup>
              )}
              {!!specialty && serviceCounts.length > 0 && (
                <FilterGroup title="Especialidade">
                  <Chip label="Todas" active={!service} onPress={() => setService(null)} />
                  {serviceCounts.map(([v, n]) => (
                    <Chip key={v} label={`${v} · ${n}`} active={service === v} onPress={() => setService(service === v ? null : v)} />
                  ))}
                </FilterGroup>
              )}
              {ufCounts.length > 0 && (
                <FilterGroup title="Estado">
                  <Chip label="Todos" active={!uf} onPress={() => { setUf(null); setCity(null); setHood(null); }} />
                  {ufCounts.map(([v, n]) => (
                    <Chip key={v} label={`${v} · ${n}`} active={uf === v} onPress={() => { setUf(uf === v ? null : v); setCity(null); setHood(null); }} />
                  ))}
                </FilterGroup>
              )}
              {cityCounts.length > 0 && (
                <FilterGroup title="Cidade">
                  <Chip label="Todas" active={!city} onPress={() => { setCity(null); setHood(null); }} />
                  {cityCounts.map(([v, n]) => (
                    <Chip key={v} label={`${v} · ${n}`} active={city === v} onPress={() => { setCity(city === v ? null : v); setHood(null); }} />
                  ))}
                </FilterGroup>
              )}
              {hoodCounts.length > 0 && (
                <FilterGroup title="Bairro">
                  <Chip label="Todos" active={!hood} onPress={() => setHood(null)} />
                  {hoodCounts.map(([v, n]) => (
                    <Chip key={v} label={`${v} · ${n}`} active={hood === v} onPress={() => setHood(hood === v ? null : v)} />
                  ))}
                </FilterGroup>
              )}
              <FilterGroup title="Tipo de atendimento">
                <Chip label="Todos" active={!mode} onPress={() => setMode(null)} />
                {SERVICE_MODES.filter((m) => m.key !== 'ambos').map((m) => (
                  <Chip key={m.key} label={m.label} active={mode === m.key} onPress={() => setMode(mode === m.key ? null : (m.key as 'presencial' | 'online'))} />
                ))}
              </FilterGroup>
              <FilterGroup title="Tipo de cadastro">
                <Chip label="Todos" active={!ptype} onPress={() => setPtype(null)} />
                {PERSON_TYPES.map((t) => (
                  <Chip key={t.key} label={t.label} icon={t.icon} active={ptype === t.key} onPress={() => setPtype(ptype === t.key ? null : t.key)} />
                ))}
              </FilterGroup>
              <FilterGroup title="Disponibilidade">
                <Chip label="Qualquer horário" active={!avail} onPress={() => setAvail(null)} />
                {AVAILABILITY.map((a) => (
                  <Chip key={a.key} label={a.label} active={avail === a.key} onPress={() => setAvail(avail === a.key ? null : a.key)} />
                ))}
              </FilterGroup>
              <FilterGroup title="Desconto">
                <Chip label="Com desconto para quem vem do app" icon="pricetag-outline" active={onlyDiscount} onPress={() => setOnlyDiscount((v) => !v)} />
              </FilterGroup>
              <FilterGroup title="Avaliação">
                <Chip label="Qualquer" active={!minStars} onPress={() => setMinStars(null)} />
                {[4.5, 4, 3].map((v) => (
                  <Chip key={v} label={`${String(v).replace('.', ',')} estrelas ou mais`} icon="star" active={minStars === v} onPress={() => setMinStars(minStars === v ? null : v)} />
                ))}
              </FilterGroup>
              <FilterGroup title="Ordenar por">
                {SORTS.map(([key, label]) => (
                  <Chip key={key} label={label} active={sortBy === key} onPress={() => setSortBy(key)} />
                ))}
              </FilterGroup>
            </ScrollView>
            <View style={[styles.sheetFooter, { borderTopColor: c.border }]}>
              <Button title="Limpar" variant="secondary" onPress={clearFilters} style={{ flex: 1 }} />
              <Button
                title={filtered.length ? `Ver ${filtered.length} ${filtered.length === 1 ? 'resultado' : 'resultados'}` : 'Nenhum resultado'}
                onPress={() => setFiltersOpen(false)}
                style={{ flex: 2 }}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <FlatList
        data={loading ? [] : filtered}
        keyExtractor={(r) => r.id}
        ListHeaderComponent={header}
        contentContainerStyle={{ padding: space(2.5), gap: space(1.5) }}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={c.accent}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
        renderItem={({ item }) => (
          <ProfessionalCard
            pro={item}
            photoUrl={item.photo_path ? photos[item.photo_path] : undefined}
            onPress={() => router.push({ pathname: '/profissional/[id]', params: { id: item.id } })}
          />
        )}
        ListFooterComponent={
          !isGuest && !loading && rows.length > 0 ? (
            <Pressable
              onPress={() => router.push('/convites')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.nudge, { borderColor: c.gold, opacity: pressed ? 0.8 : 1 }]}
            >
              <Ionicons name="heart-circle-outline" size={28} color={c.goldText} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[type.body, { color: c.text, fontFamily: 'Montserrat_600SemiBold', fontSize: 15 }]}>Indique alguém de confiança</Text>
                <Text style={[type.caption, { color: c.textMuted, fontFamily: 'Montserrat_400Regular' }]}>
                  Quanto mais amigos você indicar, mais perto fica do presente surpresa do mês.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
            </Pressable>
          ) : null
        }
        ListEmptyComponent={
          loading ? (
            <View style={{ gap: space(1.5) }}>
              {[0, 1, 2, 3].map((i) => (
                <ProfessionalCardSkeleton key={i} />
              ))}
            </View>
          ) : rows.length === 0 ? (
            <EmptyState
              icon="leaf-outline"
              title="Ainda não há profissionais"
              text={isGuest ? 'Em breve os profissionais da comunidade aparecerão aqui.' : 'Seja o primeiro: cadastre seu perfil e convide pessoas de confiança.'}
              action={isGuest ? undefined : <Button title="Cadastrar meu perfil" onPress={() => router.push('/meu-perfil')} />}
            />
          ) : (
            <EmptyState
              icon="search-outline"
              title="Ninguém encontrado"
              text="Tente outra palavra ou tire algum filtro."
              action={activeFilters ? <Button title="Limpar filtros" variant="secondary" onPress={clearFilters} /> : undefined}
            />
          )
        }
      />
    </SafeAreaView>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={{ gap: space(1) }}>
      <Text style={[type.body, { color: c.text, fontFamily: font.bold }]}>{title}</Text>
      <View style={styles.wrap}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  welcome: { borderRadius: radius.lg, borderWidth: 1, padding: space(2), gap: space(1.25) },
  verse: { fontFamily: 'Fraunces_400Regular_Italic', fontSize: 15, lineHeight: 21 },
  nudge: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), padding: space(2), borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', marginTop: space(1) },
  brandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(1) },
  brandPlate: { borderRadius: radius.sm, overflow: 'hidden' },
  brandImg: { width: 150, height: 49 },
  churchLogo: { width: 44, height: 44 },
  bell: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  bellBadge: { position: 'absolute', top: -3, right: -3, minWidth: 19, height: 19, borderRadius: 10, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  churchPill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, flexShrink: 1 },
  searchRow: { flexDirection: 'row', gap: space(1) },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space(1), paddingHorizontal: space(2), minHeight: 50, borderRadius: radius.md },
  filterBtn: { width: 50, height: 50, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 6, right: 6, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#fff', fontSize: 11, fontFamily: font.bold },
  subPanel: { gap: space(1), padding: space(1.5), borderRadius: radius.md },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: space(1), paddingHorizontal: space(1.5), minHeight: 44, borderRadius: radius.md, borderWidth: 1 },
  subChip: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 12, minHeight: 34, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1) },
  resultRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { maxHeight: '88%', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: space(2.5), paddingTop: space(1) },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: space(1) },
  sheetTitle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: space(1) },
  sheetFooter: { flexDirection: 'row', gap: space(1.5), paddingVertical: space(2), borderTopWidth: StyleSheet.hairlineWidth },
});
