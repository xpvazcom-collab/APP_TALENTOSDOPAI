/**
 * Robô de moderação de textos (o mesmo que roda no banco, em supabase/schema.sql).
 * No aparelho ele avisa na hora; no banco ele impede de salvar mesmo que alguém burle o app.
 * "block" impede de salvar; "review" manda o perfil (ou a avaliação) para o administrador ver antes.
 */
const BLOCK = [
  'buceta', 'boceta', 'xoxota', 'xereca', 'xota', 'piroca', 'caralho', 'porra', 'foder', 'fode', 'fodase', 'foda se',
  'puta', 'puto', 'putaria', 'putinha', 'vadia', 'vagabunda', 'piranha', 'merda', 'bosta', 'cu', 'cuzao', 'arrombado',
  'arrombada', 'punheta', 'siririca', 'boquete', 'viado', 'sapatao', 'traveco', 'desgracado', 'otario', 'babaca',
  'escroto', 'corno', 'porno', 'pornografia', 'nudes', 'nude',
];
const REVIEW = [
  'chupeta', 'broxa', 'veado', 'bicha', 'pelada', 'pelado', 'sexo', 'sexual', 'erotico', 'erotica', 'acompanhante',
  'pinto', 'pau', 'rola', 'pica', 'peitos', 'bunda', 'safada', 'safado', 'tesao', 'gostosa', 'gostoso',
];

const FROM = 'áàâãäéèêëíìîïóòôõöúùûüçñ013457@$';
const TO = 'aaaaaeeeeiiiiooooouuuucnoieastas';

/** Minúsculas, sem acento, números trocados por letras, letras separadas juntas e repetições reduzidas. */
export function modNormalize(t: string) {
  let s = '';
  for (const ch of (t ?? '').toLowerCase()) {
    const i = FROM.indexOf(ch);
    s += i >= 0 ? TO[i] : ch;
  }
  return s
    .replace(/([a-z])[.\-_*]+(?=[a-z])/g, '$1')
    .replace(/\b([a-z]) (?=[a-z]\b)/g, '$1')
    .replace(/([a-z])\1+/g, '$1');
}

const spaced = (t: string) => ` ${modNormalize(t).replace(/[^a-z]+/g, ' ').trim()} `;
const hit = (text: string, words: string[]) => {
  const v = spaced(text);
  return words.some((w) => v.includes(` ${modNormalize(w)} `));
};

export type ModerationResult = null | 'block' | 'review' | 'cpf' | 'cartao' | 'banco';

export function moderationCheck(text?: string | null): ModerationResult {
  if (!text || !text.trim()) return null;
  if (/\d{3}\.\d{3}\.\d{3}-\d{2}/.test(text) || /cpf[^0-9a-z]{0,5}[0-9]/i.test(text)) return 'cpf';
  if (/\d{4}[ .-]?\d{4}[ .-]?\d{4}[ .-]?\d{4}/.test(text)) return 'cartao';
  if (/ag[eê]ncia[^0-9]{0,6}[0-9]/i.test(text) && /conta[^0-9]{0,12}[0-9]/i.test(text)) return 'banco';
  if (hit(text, BLOCK)) return 'block';
  if (hit(text, REVIEW)) return 'review';
  return null;
}

const MESSAGES: Record<Exclude<ModerationResult, null | 'review'>, string> = {
  block: 'Revise o texto: há palavras não permitidas no Talentos do Pai.',
  cpf: 'Por segurança, não publique número de CPF.',
  cartao: 'Por segurança, não publique número de cartão.',
  banco: 'Por segurança, não publique dados de conta bancária.',
};

/** Mensagem para mostrar quando o texto não pode ser salvo (ou null se pode). */
export function firstBlockedReason(...texts: (string | null | undefined)[]) {
  for (const t of texts) {
    const r = moderationCheck(t);
    if (r && r !== 'review') return MESSAGES[r];
  }
  return null;
}

/** true se algum texto tem termo duvidoso (vai para revisão do administrador). */
export function needsReview(...texts: (string | null | undefined)[]) {
  return texts.some((t) => moderationCheck(t) === 'review');
}
