import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, EmptyState } from '../components/ui';
import { showAlert } from '../lib/alert';
import { audienceText, canSendAnnouncements, isForMe, notifyAnnouncementsChanged, type Announcement } from '../lib/announcements';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { font, radius, space, type, useColors } from '../lib/theme';

/** "Hoje, 14:30", "Ontem, 09:10" ou "12/10, 18:00". */
function when(iso: string) {
  const d = new Date(iso);
  const hm = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const today = new Date();
  const yesterday = new Date(Date.now() - 864e5);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (same(d, today)) return `Hoje, ${hm}`;
  if (same(d, yesterday)) return `Ontem, ${hm}`;
  return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}, ${hm}`;
}

export default function Avisos() {
  const c = useColors();
  const router = useRouter();
  const { member, isSuperAdmin, isAdmin } = useAuth();
  const [items, setItems] = useState<Announcement[]>([]);
  const [unread, setUnread] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const canSend = canSendAnnouncements(member);

  const load = useCallback(async () => {
    const [{ data }, { data: reads }] = await Promise.all([
      supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(100),
      supabase.from('announcement_reads').select('announcement_id'),
    ]);
    const list = (data as Announcement[]) ?? [];
    const read = new Set(((reads as { announcement_id: string }[]) ?? []).map((r) => r.announcement_id));
    const fresh = list.filter((a) => a.sender_id !== member?.user_id && !read.has(a.id) && isForMe(a, member));
    setItems(list);
    setUnread(new Set(fresh.map((a) => a.id)));
    setLoading(false);
    // abriu a caixa: marca como lido (o destaque continua até sair da tela)
    if (fresh.length) {
      await Promise.all(fresh.map((a) => supabase.rpc('mark_announcement_read', { p_id: a.id })));
      notifyAnnouncementsChanged();
    }
  }, [member]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  function remove(a: Announcement) {
    showAlert('Apagar este aviso?', 'Ele some da caixa de Avisos de todos que receberam.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('announcements').delete().eq('id', a.id);
          notifyAnnouncementsChanged();
          load();
        },
      },
    ]);
  }

  return (
    <ScrollView
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={{ padding: space(2.5), paddingBottom: space(6), gap: space(2) }}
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
    >
      {canSend && <Button title="Novo aviso" icon="megaphone-outline" onPress={() => router.push('/novo-aviso')} />}

      {loading ? (
        <ActivityIndicator color={c.accent} style={{ marginTop: space(4) }} />
      ) : items.length === 0 ? (
        <EmptyState
          icon="notifications-outline"
          title="Nenhum aviso por enquanto"
          text={canSend ? 'Envie um aviso para todos ou só para um grupo: administradores, membros ou convidados.' : 'Os avisos do Talentos do Pai aparecem aqui.'}
        />
      ) : (
        items.map((a) => {
          const mine = a.sender_id === member?.user_id;
          const isNew = unread.has(a.id);
          return (
            <View
              key={a.id}
              style={[styles.card, { backgroundColor: c.card, borderColor: isNew ? c.gold : c.border, borderLeftWidth: isNew ? 4 : 1 }]}
            >
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                  {isNew && <View style={[styles.dot, { backgroundColor: c.gold }]} />}
                  <Text style={[type.caption, { color: c.goldText }]} numberOfLines={1}>
                    {mine ? 'Você enviou' : a.sender_name ?? 'Talentos do Pai'}
                  </Text>
                </View>
                <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>{when(a.created_at)}</Text>
              </View>
              <Text style={[type.body, { color: c.text, fontFamily: font.semibold, fontSize: 17 }]}>{a.title}</Text>
              <Text style={[type.body, { color: c.text, fontSize: 15, lineHeight: 22 }]}>{a.body}</Text>
              {(mine || isAdmin) && (
                <View style={[styles.meta, { borderTopColor: c.border }]}>
                  <Ionicons name="paper-plane-outline" size={14} color={c.textMuted} />
                  <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular, flex: 1 }]}>
                    Para: {audienceText(a)}
                    {mine ? ` · ${a.recipients} ${a.recipients === 1 ? 'pessoa' : 'pessoas'}` : ''}
                  </Text>
                  {(mine || isSuperAdmin) && (
                    <Pressable onPress={() => remove(a)} hitSlop={10} accessibilityLabel="Apagar aviso">
                      <Ionicons name="trash-outline" size={18} color={c.textMuted} />
                    </Pressable>
                  )}
                </View>
              )}
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.md, padding: space(2), gap: space(1) },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(1) },
  dot: { width: 8, height: 8, borderRadius: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space(1), marginTop: 2 },
});
