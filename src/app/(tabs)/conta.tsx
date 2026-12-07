import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useState, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PageTop } from '../../components/HeaderLogo';
import { Avatar } from '../../components/ProfessionalCard';
import { Button, Chip, Field, Notice, SectionTitle } from '../../components/ui';
import { FOUNDER_TEXT } from '../../lib/legal';
import { useAuth } from '../../lib/auth';
import { useUnseenReplies } from '../../lib/feedback';
import { socialLinks, usePlatformSettings } from '../../lib/settings';
import { OTHER_APPS, SUPPORT_EMAIL } from '../../lib/constants';
import { maskPhone, openUrl } from '../../lib/format';
import { listMyImages, removeImages } from '../../lib/images';
import { resetDemo } from '../../lib/demo';
import { ROLE_LABEL, SHOW_DEMO_HINTS, supabase } from '../../lib/supabase';
import { font, radius, space, type, useColors } from '../../lib/theme';
import { showAlert } from '../../lib/alert';

type IconName = ComponentProps<typeof Ionicons>['name'];

function Row({ icon, label, onPress, danger, badge }: { icon: IconName; label: string; onPress: () => void; danger?: boolean; badge?: number }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]} accessibilityRole="button">
      <Ionicons name={icon} size={22} color={danger ? c.danger : c.text} />
      <Text style={[type.body, { color: danger ? c.danger : c.text, flex: 1 }]}>{label}</Text>
      {!!badge && (
        <View style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: c.gold, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#1F3A2A', fontFamily: font.bold, fontSize: 12 }}>{badge}</Text>
        </View>
      )}
      {!danger && <Ionicons name="chevron-forward" size={18} color={c.textMuted} />}
    </Pressable>
  );
}

export default function Account() {
  const c = useColors();
  const router = useRouter();
  const { member, isGuest, session, signOut, refreshMember } = useAuth();
  const unseenReplies = useUnseenReplies(member?.user_id);
  const settings = usePlatformSettings();
  const social = socialLinks(settings);

  const [name, setName] = useState(member?.full_name ?? '');
  const [savingName, setSavingName] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [marketing, setMarketing] = useState(!!member?.marketing_opt_in);

  async function saveName() {
    if (!member || name.trim().length < 2) return;
    setSavingName(true);
    await supabase.from('members').update({ full_name: name.trim() }).eq('user_id', member.user_id);
    await refreshMember();
    setSavingName(false);
  }

  // Exclusão da conta: o administrador geral apaga na hora; os demais pedem (o administrador atende em até 15 dias)
  const isSuper = member?.role === 'super_admin' && member.status === 'approved';
  const [deletionDue, setDeletionDue] = useState<string | null>(null);
  useEffect(() => {
    if (!member?.user_id || isSuper) return;
    supabase
      .from('removal_requests')
      .select('due_at, status, kind')
      .eq('member_id', member.user_id)
      .eq('kind', 'exclusao_conta')
      .eq('status', 'pending')
      .maybeSingle()
      .then(({ data }) => setDeletionDue((data as { due_at: string } | null)?.due_at ?? null));
  }, [member?.user_id, isSuper]);

  function confirmDelete() {
    if (!isSuper) {
      showAlert(
        'Pedir a exclusão da conta?',
        'O administrador vai apagar o seu cadastro, perfil profissional, fotos, banners, avaliações e favoritos em até 15 dias. Até lá você continua com acesso.',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Pedir exclusão',
            style: 'destructive',
            onPress: async () => {
              setDeleting(true);
              const { error } = await supabase.rpc('request_account_deletion', { p_reason: null });
              setDeleting(false);
              if (error) return showAlert('Não foi possível', `Tente de novo ou escreva para ${SUPPORT_EMAIL}.`);
              setDeletionDue(new Date(Date.now() + 15 * 864e5).toISOString());
              showAlert('Pedido enviado', 'Sua conta será excluída em até 15 dias. Você receberá a confirmação quando for concluído.');
            },
          },
        ]
      );
      return;
    }
    showAlert(
      'Excluir sua conta?',
      'Seu cadastro, perfil profissional, fotos, banners e favoritos serão apagados para sempre. Esta ação não pode ser desfeita.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir conta',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              if (session) await removeImages(await listMyImages(session.user.id));
              const { error } = await supabase.rpc('delete_my_account');
              if (error) throw error;
              await signOut();
            } catch {
              setDeleting(false);
              showAlert('Não foi possível excluir', `Tente de novo ou escreva para ${SUPPORT_EMAIL}.`);
            }
          },
        },
      ]
    );
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: space(2.5), gap: space(3) }}>
        <PageTop />
        <Text style={[type.title, { color: c.text }]}>Conta</Text>

        <View style={[styles.card, { backgroundColor: c.surface }]}>
          <Avatar name={member?.full_name ?? '?'} size={56} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[type.body, { color: c.text, fontFamily: font.semibold }]}>{member?.full_name}</Text>
            <Text style={[type.caption, { color: c.textMuted }]}>{maskPhone(session?.user.phone ?? '')}</Text>
            <Text style={[type.caption, { color: c.accent }]}>{member ? ROLE_LABEL[member.role] === 'Membro' && isGuest ? 'Convidado' : ROLE_LABEL[member.role] : ''}</Text>
          </View>
        </View>

        <View style={{ gap: space(1.5) }}>
          <SectionTitle>Seus dados</SectionTitle>
          <Field label="Nome" value={name} onChangeText={setName} />
          {name.trim() !== member?.full_name && (
            <Button title="Salvar nome" variant="secondary" onPress={saveName} loading={savingName} />
          )}
        </View>

        <View style={{ gap: space(1) }}>
          <SectionTitle>Preferências</SectionTitle>
          <View style={[styles.card, { backgroundColor: c.surface, paddingVertical: space(1.5) }]}>
            <Switch
              value={marketing}
              onValueChange={async (v) => {
                setMarketing(v);
                const { error } = await supabase.rpc('set_marketing', { p_on: v });
                if (error) setMarketing(!v);
                else refreshMember();
              }}
              trackColor={{ true: c.accent }}
            />
            <Text style={[type.caption, { color: c.text, flex: 1, fontFamily: font.regular, lineHeight: 18 }]}>
              Receber novidades e comunicações promocionais (opcional; pode desligar quando quiser)
            </Text>
          </View>
          {!!member?.founder && (
            <Notice tone="success" icon="ribbon-outline" text={`Profissional Fundador: ${FOUNDER_TEXT[1]}`} />
          )}
          <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular }]}>
            Termos e Política aceitos: versão {member?.terms_version ?? '—'}.
          </Text>
        </View>

        {!isGuest && (
          <View>
            <SectionTitle>Comunidade</SectionTitle>
            <Row icon="heart-circle-outline" label="Convidar pessoas de confiança" onPress={() => router.push('/convites')} />
          </View>
        )}

        <View>
          <SectionTitle>Conheça também</SectionTitle>
          {OTHER_APPS.map((app) => (
            <Row key={app.name} icon={app.icon} label={`${app.name} · ${app.text}`} onPress={() => openUrl(app.url)} />
          ))}
        </View>

        <View>
          <SectionTitle>Ajuda e privacidade</SectionTitle>
          <Row icon="document-text-outline" label="Termos de uso" onPress={() => router.push('/termos')} />
          <Row icon="lock-closed-outline" label="Política de privacidade" onPress={() => router.push('/privacidade')} />
          <Row icon="chatbubbles-outline" label="Fale conosco" badge={unseenReplies} onPress={() => router.push('/fale-conosco')} />
          <Row icon="shield-checkmark-outline" label="Segurança e privacidade" onPress={() => router.push('/seguranca')} />
          <Row icon="information-circle-outline" label="Sobre o Talentos do Pai" onPress={() => router.push('/sobre')} />
          <Row icon="mail-outline" label="E-mail de suporte" onPress={() => openUrl(`mailto:${SUPPORT_EMAIL}`)} />
        </View>

        {social.length > 0 && (
          <View style={{ gap: space(1) }}>
            <SectionTitle>Acompanhe nossas redes</SectionTitle>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(1) }}>
              {social.map((l) => (
                <Chip key={l.key} label={l.label} icon={l.icon} onPress={() => openUrl(l.url)} />
              ))}
            </View>
          </View>
        )}

        <View style={{ gap: space(1) }}>
          <Button title="Sair" variant="secondary" icon="log-out-outline" onPress={signOut} />
          {deletionDue ? (
            <Text style={[type.caption, { color: c.goldText, textAlign: 'center' }]}>
              Exclusão da conta pedida. Será concluída até {new Date(deletionDue).toLocaleDateString('pt-BR')}.
            </Text>
          ) : (
            <Button title={isSuper ? 'Excluir minha conta' : 'Pedir exclusão da conta'} variant="danger" onPress={confirmDelete} loading={deleting} />
          )}
          {SHOW_DEMO_HINTS && <Button title="Recomeçar demonstração" variant="ghost" icon="refresh" onPress={resetDemo} />}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space(2), padding: space(2), borderRadius: radius.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(2), minHeight: 52 },
});
