import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { showAlert } from '../lib/alert';
import { useAuth } from '../lib/auth';
import { supabase, type Professional, type Review } from '../lib/supabase';
import { font, radius, space, type, useColors } from '../lib/theme';
import { RatingBadge, ratingText, Stars, StarsInput } from './Stars';
import { Button, Field, SectionTitle } from './ui';

const when = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });

/**
 * Avaliações do profissional: resumo (atendimento e qualidade), lista de comentários e o botão para avaliar.
 * Uma avaliação por pessoa; dá para mudar depois. O administrador pode ocultar uma avaliação ofensiva.
 */
export function ReviewsSection({ pro, onChanged }: { pro: Professional; onChanged: () => void }) {
  const c = useColors();
  const { member, isAdmin } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [open, setOpen] = useState(false);
  const [service, setService] = useState(0);
  const [quality, setQuality] = useState(0);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const isOwner = pro.user_id === member?.user_id;
  const mine = reviews.find((r) => r.user_id === member?.user_id);

  const load = useCallback(async () => {
    const [{ data }, { data: authors }] = await Promise.all([
      supabase.from('reviews').select('*').eq('professional_id', pro.id).order('updated_at', { ascending: false }),
      supabase.rpc('review_authors', { p_professional: pro.id }),
    ]);
    setReviews((data as Review[]) ?? []);
    setNames(Object.fromEntries(((authors as { user_id: string; first_name: string }[]) ?? []).map((a) => [a.user_id, a.first_name])));
  }, [pro.id]);

  useEffect(() => {
    load();
  }, [load]);

  function startRating() {
    setService(mine?.service ?? 0);
    setQuality(mine?.quality ?? 0);
    setComment(mine?.comment ?? '');
    setOpen(true);
  }

  async function save() {
    if (!service || !quality) return showAlert('Faltam as estrelas', 'Dê uma nota para o atendimento e outra para a qualidade do serviço.');
    setSaving(true);
    const row = { service, quality, comment: comment.trim() || null };
    const { error } = mine
      ? await supabase.from('reviews').update(row).eq('professional_id', pro.id).eq('user_id', member!.user_id)
      : await supabase.from('reviews').insert({ ...row, professional_id: pro.id, user_id: member!.user_id });
    setSaving(false);
    if (error) return showAlert('Não foi possível salvar', error.message.includes('próprio') ? 'Você não pode avaliar o próprio perfil.' : 'Tente de novo.');
    setOpen(false);
    await load();
    onChanged();
    showAlert('Obrigado!', 'Sua avaliação ajuda a comunidade a escolher com confiança.');
  }

  function toggleHidden(r: Review) {
    showAlert(r.hidden ? 'Mostrar esta avaliação de novo?' : 'Ocultar esta avaliação?', r.hidden ? 'Ela volta a contar na média.' : 'Ela deixa de aparecer e não conta mais na média. Use para comentários ofensivos ou falsos.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: r.hidden ? 'Mostrar' : 'Ocultar',
        style: r.hidden ? 'default' : 'destructive',
        onPress: async () => {
          await supabase.from('reviews').update({ hidden: !r.hidden }).eq('professional_id', r.professional_id).eq('user_id', r.user_id);
          await load();
          onChanged();
        },
      },
    ]);
  }

  const visible = reviews.filter((r) => !r.hidden || isAdmin);
  const withText = visible.filter((r) => r.comment || r.hidden);
  const count = pro.rating_count ?? 0;

  return (
    <View style={{ gap: space(1.5) }}>
      <SectionTitle>Avaliações</SectionTitle>
      {count > 0 ? (
        <View style={[styles.summary, { backgroundColor: c.surface }]}>
          <View style={{ alignItems: 'center', minWidth: 84 }}>
            <Text style={{ fontFamily: font.display, fontSize: 36, color: c.text }}>{ratingText(pro.rating_avg)}</Text>
            <Stars value={pro.rating_avg ?? 0} size={14} />
            <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular, marginTop: 2 }]}>
              {count} {count === 1 ? 'avaliação' : 'avaliações'}
            </Text>
          </View>
          <View style={{ flex: 1, gap: space(1) }}>
            <Criterion label="Atendimento" value={pro.rating_service ?? 0} />
            <Criterion label="Qualidade do serviço" value={pro.rating_quality ?? 0} />
          </View>
        </View>
      ) : (
        <Text style={[type.body, { color: c.textMuted, fontSize: 15 }]}>Ainda sem avaliações. Já contratou? Seja o primeiro a avaliar.</Text>
      )}

      {(showAll ? withText : withText.slice(0, 3)).map((r) => (
        <View key={r.user_id} style={[styles.review, { borderColor: c.border, opacity: r.hidden ? 0.55 : 1 }]}>
          <View style={styles.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Stars value={(r.service + r.quality) / 2} size={13} />
              <Text style={[type.caption, { color: c.text }]}>{r.user_id === member?.user_id ? 'Você' : names[r.user_id] ?? 'Irmão'}</Text>
            </View>
            <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>{when(r.updated_at)}</Text>
          </View>
          {!!r.comment && <Text style={[type.body, { color: c.text, fontSize: 15, lineHeight: 21 }]}>{r.comment}</Text>}
          {r.hidden && <Text style={[type.caption, { color: c.danger }]}>Oculta pelo administrador</Text>}
          {isAdmin && r.user_id !== member?.user_id && (
            <Pressable onPress={() => toggleHidden(r)} hitSlop={8} style={{ alignSelf: 'flex-start' }}>
              <Text style={[type.caption, { color: c.textMuted }]}>{r.hidden ? 'Mostrar de novo' : 'Ocultar avaliação'}</Text>
            </Pressable>
          )}
        </View>
      ))}
      {withText.length > 3 && !showAll && (
        <Pressable onPress={() => setShowAll(true)} hitSlop={8}>
          <Text style={[type.caption, { color: c.accent }]}>Ver todos os {withText.length} comentários</Text>
        </Pressable>
      )}

      {!isOwner && (
        <Button title={mine ? 'Mudar minha avaliação' : 'Avaliar este profissional'} icon="star-outline" variant="secondary" onPress={startRating} />
      )}

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: c.bg }]}>
            <View style={styles.rowBetween}>
              <Text style={[type.title, { color: c.text, fontSize: 20, flex: 1 }]}>Avaliar {pro.display_name}</Text>
              <Pressable onPress={() => setOpen(false)} hitSlop={12} accessibilityLabel="Fechar">
                <Ionicons name="close" size={26} color={c.text} />
              </Pressable>
            </View>
            <StarsInput label="Atendimento (pontualidade, educação, comunicação)" value={service} onChange={setService} />
            <StarsInput label="Qualidade do serviço" value={quality} onChange={setQuality} />
            <Field
              label="Comentário (opcional)"
              value={comment}
              onChangeText={setComment}
              multiline
              maxLength={300}
              placeholder="Conte como foi, com respeito e verdade."
              help={`${comment.length}/300 · Aparece com o seu primeiro nome.`}
            />
            <Button title="Salvar avaliação" icon="star" onPress={save} loading={saving} />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function Criterion({ label, value }: { label: string; value: number }) {
  const c = useColors();
  return (
    <View style={{ gap: 4 }}>
      <View style={styles.rowBetween}>
        <Text style={[type.caption, { color: c.text, fontFamily: font.regular }]}>{label}</Text>
        <Text style={[type.caption, { color: c.text }]}>{ratingText(value)}</Text>
      </View>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: c.border, overflow: 'hidden' }}>
        <View style={{ width: `${(value / 5) * 100}%`, height: 6, backgroundColor: c.gold }} />
      </View>
    </View>
  );
}

export { RatingBadge };

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', gap: space(2), padding: space(2), borderRadius: radius.md },
  review: { gap: 6, paddingVertical: space(1.25), borderBottomWidth: StyleSheet.hairlineWidth },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(1) },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: space(2.5), gap: space(2), paddingBottom: space(4) },
});
