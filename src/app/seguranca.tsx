import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import type { ComponentProps } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/ui';
import { font, radius, space, type, useColors } from '../lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const ITEMS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'lock-closed-outline', title: 'Conexão protegida', text: 'Tudo o que o app envia e recebe trafega com criptografia (HTTPS/TLS), como nos bancos.' },
  { icon: 'server-outline', title: 'Dados guardados com criptografia', text: 'O banco de dados e as imagens ficam gravados com criptografia AES-256, num provedor com certificação internacional de segurança.' },
  { icon: 'people-outline', title: 'Só quem foi aprovado vê', text: 'Os perfis aparecem apenas para usuários aprovados. Não há perfis públicos na internet.' },
  { icon: 'eye-off-outline', title: 'Celular protegido', text: 'Nem toda a equipe vê o seu celular completo: para quem não tem permissão, ele aparece mascarado (•••• 4321).' },
  { icon: 'hardware-chip-outline', title: 'Robô de moderação', text: 'Textos com palavrões e dados como CPF ou cartão são barrados. Imagens passam por análise automática antes de aparecer.' },
  { icon: 'key-outline', title: 'Administração protegida', text: 'Todo administrador precisa do segundo código do aplicativo autenticador, e tudo o que faz fica registrado.' },
  { icon: 'pulse-outline', title: 'Contra cópia da base', text: 'Os contatos dos profissionais saem um a um, com limite por hora. Quem abre perfis demais em pouco tempo é barrado e o administrador é avisado.' },
  { icon: 'time-outline', title: 'Registros de acesso', text: 'Como manda o Marco Civil da Internet, o app guarda IP, data e hora de cada uso por 6 meses. Só o administrador geral consulta, com motivo registrado.' },
  { icon: 'person-circle-outline', title: 'Só para maiores de 18', text: 'O app consulta a faixa de idade informada pelo sistema do celular (Apple ou Google), sem pedir documento ou selfie.' },
  { icon: 'flag-outline', title: 'Denúncia com protocolo', text: 'Cada denúncia recebe um número de protocolo. Casos graves saem do ar na hora, até um administrador analisar. Quem tiver algo recusado pode pedir revisão.' },
  { icon: 'cloud-done-outline', title: 'Backup semanal', text: 'Uma cópia de segurança criptografada é feita toda semana.' },
  { icon: 'trash-outline', title: 'Seus direitos', text: 'Você corrige os seus dados no app e pode pedir a exclusão da conta a qualquer momento (atendida em até 15 dias).' },
];

/** Termos de Uso, item 12.8 */
const GOLPE = [
  '1. Pagou com cartão? Peça o bloqueio e a contestação da compra ao banco emissor.',
  '2. Pagou por Pix? Peça ao seu banco, o quanto antes, a devolução pelo MED (Mecanismo Especial de Devolução do Banco Central).',
  '3. Comunique a fraude ao banco e registre boletim de ocorrência (em Goiás, pela Delegacia Virtual).',
  '4. Denuncie o perfil no app (botão Denunciar) para que ele saia do ar e os registros sejam preservados para as autoridades.',
];

/** Explica em linguagem simples como o app protege os dados. */
export default function Seguranca() {
  const c = useColors();
  const router = useRouter();
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space(2.5), gap: space(2), paddingBottom: space(6) }}>
      <Text style={[type.body, { color: c.text, fontSize: 15, lineHeight: 23 }]}>
        Cuidamos dos seus dados como gostaríamos que cuidassem dos nossos, seguindo a Lei Geral de Proteção de Dados (LGPD). Veja como:
      </Text>
      {ITEMS.map((i) => (
        <View key={i.title} style={[styles.item, { backgroundColor: c.surface }]}>
          <Ionicons name={i.icon} size={22} color={c.accent} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[type.body, { color: c.text, fontFamily: font.semibold }]}>{i.title}</Text>
            <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular, lineHeight: 18 }]}>{i.text}</Text>
          </View>
        </View>
      ))}
      <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular, lineHeight: 18 }]}>
        Nenhum sistema é 100% imune a ataques. Se acontecer um incidente que possa trazer risco a você, avisaremos você e a Autoridade Nacional de
        Proteção de Dados (ANPD) no prazo da lei.
      </Text>
      <Text style={{ fontFamily: 'Fraunces_600SemiBold', fontSize: 18, color: c.text }}>Se você cair num golpe</Text>
      {GOLPE.map((t) => (
        <Text key={t} style={[type.body, { color: c.text, fontSize: 15, lineHeight: 22 }]}>
          {t}
        </Text>
      ))}
      <Text style={[type.caption, { color: c.textMuted, fontFamily: font.regular, lineHeight: 18 }]}>
        O Talentos do Pai não garante a recuperação dos valores pagos. O Talentos do Pai nunca pede senha, código de acesso ou pagamento para aprovar perfis.
      </Text>
      <Button title="Política de Privacidade" variant="secondary" icon="document-text-outline" onPress={() => router.push('/privacidade')} />
      <Button title="Termos de Uso" variant="ghost" icon="document-outline" onPress={() => router.push('/termos')} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), padding: space(1.75), borderRadius: radius.md },
});
