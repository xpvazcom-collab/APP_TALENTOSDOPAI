import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * BÍBLIA
 * Texto: tradução João Ferreira de Almeida (domínio público), servida por bible-api.com.
 * Os capítulos lidos ficam guardados no aparelho, para abrir sem internet depois.
 * "Abrir no app Bíblia" leva ao YouVersion (bible.com) na NVI.
 */

export type Book = { id: string; name: string; chapters: number; testament: 'AT' | 'NT' };

// id = código usado pela bible-api e pelo YouVersion
const RAW: [string, string, number][] = [
  ['GEN', 'Gênesis', 50], ['EXO', 'Êxodo', 40], ['LEV', 'Levítico', 27], ['NUM', 'Números', 36], ['DEU', 'Deuteronômio', 34],
  ['JOS', 'Josué', 24], ['JDG', 'Juízes', 21], ['RUT', 'Rute', 4], ['1SA', '1 Samuel', 31], ['2SA', '2 Samuel', 24],
  ['1KI', '1 Reis', 22], ['2KI', '2 Reis', 25], ['1CH', '1 Crônicas', 29], ['2CH', '2 Crônicas', 36], ['EZR', 'Esdras', 10],
  ['NEH', 'Neemias', 13], ['EST', 'Ester', 10], ['JOB', 'Jó', 42], ['PSA', 'Salmos', 150], ['PRO', 'Provérbios', 31],
  ['ECC', 'Eclesiastes', 12], ['SNG', 'Cânticos', 8], ['ISA', 'Isaías', 66], ['JER', 'Jeremias', 52], ['LAM', 'Lamentações', 5],
  ['EZK', 'Ezequiel', 48], ['DAN', 'Daniel', 12], ['HOS', 'Oseias', 14], ['JOL', 'Joel', 3], ['AMO', 'Amós', 9],
  ['OBA', 'Obadias', 1], ['JON', 'Jonas', 4], ['MIC', 'Miqueias', 7], ['NAM', 'Naum', 3], ['HAB', 'Habacuque', 3],
  ['ZEP', 'Sofonias', 3], ['HAG', 'Ageu', 2], ['ZEC', 'Zacarias', 14], ['MAL', 'Malaquias', 4],
  ['MAT', 'Mateus', 28], ['MRK', 'Marcos', 16], ['LUK', 'Lucas', 24], ['JHN', 'João', 21], ['ACT', 'Atos', 28],
  ['ROM', 'Romanos', 16], ['1CO', '1 Coríntios', 16], ['2CO', '2 Coríntios', 13], ['GAL', 'Gálatas', 6], ['EPH', 'Efésios', 6],
  ['PHP', 'Filipenses', 4], ['COL', 'Colossenses', 4], ['1TH', '1 Tessalonicenses', 5], ['2TH', '2 Tessalonicenses', 3],
  ['1TI', '1 Timóteo', 6], ['2TI', '2 Timóteo', 4], ['TIT', 'Tito', 3], ['PHM', 'Filemom', 1], ['HEB', 'Hebreus', 13],
  ['JAS', 'Tiago', 5], ['1PE', '1 Pedro', 5], ['2PE', '2 Pedro', 3], ['1JN', '1 João', 5], ['2JN', '2 João', 1],
  ['3JN', '3 João', 1], ['JUD', 'Judas', 1], ['REV', 'Apocalipse', 22],
];
export const BOOKS: Book[] = RAW.map(([id, name, chapters], i) => ({ id, name, chapters, testament: i < 39 ? 'AT' : 'NT' }));
export const bookOf = (id: string) => BOOKS.find((b) => b.id === id);

export type Verse = { verse: number; text: string };

const memory = new Map<string, Verse[]>();
const KEY = (book: string, ch: number) => `biblia-almeida-${book}-${ch}`;

/** Um capítulo inteiro (do aparelho, se já foi lido; senão, da internet). */
export async function fetchChapter(book: string, chapter: number): Promise<Verse[]> {
  const k = KEY(book, chapter);
  const hit = memory.get(k);
  if (hit) return hit;
  try {
    const saved = await AsyncStorage.getItem(k);
    if (saved) {
      const v = JSON.parse(saved) as Verse[];
      memory.set(k, v);
      return v;
    }
  } catch {}
  const res = await fetch(`https://bible-api.com/data/almeida/${book}/${chapter}`);
  if (!res.ok) throw new Error('Não foi possível carregar o capítulo');
  const json = (await res.json()) as { verses: { verse: number; text: string }[] };
  const verses = json.verses.map((v) => ({ verse: v.verse, text: v.text.replace(/\s+/g, ' ').trim() }));
  memory.set(k, verses);
  try {
    await AsyncStorage.setItem(k, JSON.stringify(verses));
  } catch {}
  return verses;
}

export type Ref = { book: string; chapter: number; from?: number; to?: number };

/** "Provérbios 16:3" ou "Colossenses 3:23-24" ou "Salmos 23" */
export function refLabel(r: Ref) {
  const name = bookOf(r.book)?.name ?? r.book;
  if (!r.from) return `${name} ${r.chapter}`;
  return `${name} ${r.chapter}:${r.from}${r.to && r.to !== r.from ? `-${r.to}` : ''}`;
}

export async function fetchRef(r: Ref) {
  const all = await fetchChapter(r.book, r.chapter);
  return r.from ? all.filter((v) => v.verse >= r.from! && v.verse <= (r.to ?? r.from!)) : all;
}

export const youVersionUrl = (book: string, chapter: number) => `https://www.bible.com/pt/bible/129/${book}.${chapter}.NVI`;

// ---------- Versículo do dia para empreendedores ----------
// Referências e reflexões originais do Talentos do Pai; o texto do versículo vem da Almeida.
type Daily = Ref & { reflection: string };
const d = (book: string, chapter: number, from: number, to: number | undefined, reflection: string): Daily => ({ book, chapter, from, to, reflection });

export const DAILY: Daily[] = [
  d('PRO', 16, 3, undefined, 'Antes de entregar o projeto ao cliente, entregue-o a Deus. Planejar com Ele dá firmeza ao que você constrói.'),
  d('COL', 3, 23, 24, 'Seu cliente é importante, mas você trabalha para um Senhor maior. Capriche como quem serve a Cristo.'),
  d('PRO', 22, 29, undefined, 'Excelência abre portas que propaganda nenhuma abre. Invista no seu ofício.'),
  d('MAT', 6, 33, undefined, 'Prioridades certas organizam a agenda, o caixa e o coração.'),
  d('DEU', 8, 18, undefined, 'A capacidade de gerar resultados é dom de Deus. Lembre-se de quem te deu a força.'),
  d('PRO', 21, 5, undefined, 'Planejamento vence a pressa. Faça as contas antes de dar o passo.'),
  d('LUK', 14, 28, 30, 'Todo bom empreendimento começa com orçamento. Calcule o custo antes de começar a obra.'),
  d('ECC', 9, 10, undefined, 'O que estiver à sua frente hoje, faça por inteiro. Meio esforço gera meio resultado.'),
  d('PRO', 10, 4, undefined, 'Constância é o capital mais subestimado do empreendedor.'),
  d('PSA', 90, 17, undefined, 'Peça a Deus que confirme a obra das suas mãos: o contrato, a entrega, a equipe.'),
  d('PRO', 3, 9, 10, 'Honre a Deus com o primeiro do que entra, não com o que sobra.'),
  d('PRO', 11, 25, undefined, 'Quem ajuda os outros a crescer também cresce. Generosidade é estratégia do Reino.'),
  d('2CO', 9, 7, undefined, 'Dar com alegria é sinal de que o dinheiro serve você, e não o contrário.'),
  d('PRO', 13, 11, undefined, 'Riqueza sólida se constrói pouco a pouco. Desconfie do lucro fácil.'),
  d('PRO', 27, 23, 24, 'Conheça os números do seu negócio como o pastor conhece as ovelhas.'),
  d('JAS', 4, 13, 15, 'Faça planos, mas com humildade: "se o Senhor quiser" é a melhor cláusula de qualquer contrato.'),
  d('PHP', 4, 13, undefined, 'Nos dias difíceis do negócio, a força vem de Cristo, não da planilha.'),
  d('PHP', 4, 19, undefined, 'Deus conhece as suas necessidades antes do fim do mês.'),
  d('JOS', 1, 9, undefined, 'Coragem para lançar, negociar e recomeçar: Deus vai com você.'),
  d('PRO', 15, 22, undefined, 'Grandes decisões pedem bons conselheiros. Não empreenda sozinho.'),
  d('PRO', 24, 27, undefined, 'Primeiro a base, depois a vitrine. Estruture o negócio antes de expandir.'),
  d('1PE', 4, 10, undefined, 'Seu talento é presente de Deus para servir aos outros. Use-o bem.'),
  d('MAT', 5, 16, undefined, 'Seu trabalho bem feito é testemunho. Que vejam as boas obras e glorifiquem ao Pai.'),
  d('GAL', 6, 9, undefined, 'Não desanime de fazer o certo. A colheita tem tempo.'),
  d('PRO', 11, 1, undefined, 'Honestidade na balança é inegociável: preço justo, medida certa, palavra cumprida.'),
  d('LUK', 16, 10, undefined, 'Quem é fiel no pequeno contrato está pronto para o grande.'),
  d('PRO', 14, 23, undefined, 'Trabalho produz resultado; conversa demais só produz falta.'),
  d('ECC', 11, 6, undefined, 'Semeie em mais de um campo. Diversificar também é sabedoria bíblica.'),
  d('ISA', 41, 10, undefined, 'Medo de crise? Deus sustenta com a destra da sua justiça.'),
  d('PSA', 37, 5, undefined, 'Entregue o caminho, confie e siga trabalhando. Ele fará.'),
  d('JER', 29, 11, undefined, 'Os planos de Deus para você são de paz e de futuro.'),
  d('PRO', 19, 21, undefined, 'Faça muitos planos, mas deixe o conselho de Deus ter a palavra final.'),
  d('MAT', 25, 21, undefined, 'Fidelidade com os talentos recebidos traz mais responsabilidade e mais alegria.'),
  d('ROM', 12, 11, undefined, 'Zelo e fervor: trabalhe com dedicação e com o coração aceso.'),
  d('1TH', 4, 11, 12, 'Viver de forma tranquila, cuidar do próprio trabalho e não depender de ninguém é um bom testemunho.'),
  d('PRO', 6, 6, 8, 'A formiga não tem chefe e faz a reserva no tempo certo. Tenha disciplina e reserva.'),
  d('HAB', 2, 2, 3, 'Escreva a visão de forma clara. Meta escrita é meta lembrada.'),
  d('NEH', 2, 20, undefined, 'Diante de quem duvida, levante-se e construa. O Deus dos céus dá êxito.'),
  d('PRO', 31, 16, 17, 'A mulher virtuosa avalia, compra e planta. Empreender com sabedoria é bíblico.'),
  d('MAT', 7, 12, undefined, 'Atenda o cliente como você gostaria de ser atendido.'),
  d('PRO', 16, 9, undefined, 'Você traça a rota; Deus dirige os passos.'),
  d('PSA', 127, 1, undefined, 'Sem Deus no projeto, o esforço é em vão. Comece por Ele.'),
  d('GEN', 2, 15, undefined, 'Trabalhar e cuidar fazem parte do propósito original de Deus para nós.'),
  d('ACT', 20, 35, undefined, 'Há mais alegria em dar do que em receber. Que o seu negócio também abençoe.'),
  d('PRO', 4, 23, undefined, 'Guarde o coração no meio das metas, da pressão e da concorrência.'),
  d('1CO', 10, 31, undefined, 'Até o que parece comum, o atendimento, a nota, a entrega, pode ser feito para a glória de Deus.'),
  d('PRO', 12, 24, undefined, 'A diligência leva à liderança.'),
  d('MIC', 6, 8, undefined, 'Justiça, bondade e humildade também valem no balcão e no contrato.'),
];

const dayOfYear = (date = new Date()) => {
  const start = new Date(date.getFullYear(), 0, 0);
  return Math.floor((date.getTime() - start.getTime()) / 864e5);
};
export const dailyVerse = (date = new Date()) => DAILY[(dayOfYear(date) + date.getFullYear()) % DAILY.length];

// ---------- Planos de estudo ----------
export type PlanDay = { title: string; refs: Ref[] };
export type Plan = { id: string; title: string; description: string; icon: 'briefcase-outline' | 'book-outline' | 'heart-outline' | 'people-outline' | 'leaf-outline' | 'sunny-outline'; days: PlanDay[] };

const ch = (book: string, chapter: number, from?: number, to?: number): Ref => ({ book, chapter, from, to });

export const PLANS: Plan[] = [
  {
    id: 'empreender-7',
    title: 'Empreender com propósito',
    description: '7 dias sobre trabalho, planejamento e fidelidade, para quem tem um negócio ou presta serviço.',
    icon: 'briefcase-outline',
    days: [
      { title: 'O trabalho é ideia de Deus', refs: [ch('GEN', 2, 4, 15)] },
      { title: 'Planos nas mãos do Senhor', refs: [ch('PRO', 16, 1, 9)] },
      { title: 'Trabalhar como para Cristo', refs: [ch('COL', 3, 17, 24)] },
      { title: 'Os talentos', refs: [ch('MAT', 25, 14, 30)] },
      { title: 'Calcular o custo', refs: [ch('LUK', 14, 25, 33)] },
      { title: 'Excelência e reputação', refs: [ch('PRO', 22, 1, 29)] },
      { title: 'Semear com coragem', refs: [ch('ECC', 11, 1, 6)] },
    ],
  },
  {
    id: 'proverbios-31',
    title: 'Provérbios em 31 dias',
    description: 'Um capítulo de Provérbios por dia: sabedoria prática para a vida, a família e os negócios.',
    icon: 'sunny-outline',
    days: Array.from({ length: 31 }, (_, i) => ({ title: `Provérbios ${i + 1}`, refs: [ch('PRO', i + 1)] })),
  },
  {
    id: 'generosidade-7',
    title: 'Generosidade e mordomia',
    description: '7 dias sobre dinheiro, contentamento e a alegria de dar.',
    icon: 'heart-outline',
    days: [
      { title: 'Dar com alegria', refs: [ch('2CO', 9, 6, 15)] },
      { title: 'Provem-me nisto', refs: [ch('MAL', 3, 6, 12)] },
      { title: 'Deem, e será dado', refs: [ch('LUK', 6, 27, 38)] },
      { title: 'Mais bem-aventurado é dar', refs: [ch('ACT', 20, 32, 35)] },
      { title: 'Contentamento', refs: [ch('1TI', 6, 6, 19)] },
      { title: 'Honrar com as primícias', refs: [ch('PRO', 3, 1, 10)] },
      { title: 'Tesouros no céu', refs: [ch('MAT', 6, 19, 34)] },
    ],
  },
  {
    id: 'lideranca-5',
    title: 'Liderança servidora',
    description: '5 dias para quem lidera equipes, ministérios ou a própria casa.',
    icon: 'people-outline',
    days: [
      { title: 'Jesus lava os pés', refs: [ch('JHN', 13, 1, 17)] },
      { title: 'O maior é o que serve', refs: [ch('MRK', 10, 35, 45)] },
      { title: 'Neemias: oração e ação', refs: [ch('NEH', 2, 1, 20)] },
      { title: 'Pastorear com exemplo', refs: [ch('1PE', 5, 1, 11)] },
      { title: 'O sentimento de Cristo', refs: [ch('PHP', 2, 1, 11)] },
    ],
  },
  {
    id: 'sermao-monte-3',
    title: 'Sermão do Monte',
    description: '3 dias nos capítulos 5 a 7 de Mateus, o coração do ensino de Jesus.',
    icon: 'book-outline',
    days: [
      { title: 'Bem-aventuranças, sal e luz', refs: [ch('MAT', 5)] },
      { title: 'Oração, jejum e tesouros', refs: [ch('MAT', 6)] },
      { title: 'A casa sobre a rocha', refs: [ch('MAT', 7)] },
    ],
  },
  {
    id: 'salmos-confianca-7',
    title: 'Salmos de confiança',
    description: '7 salmos para dias de pressão, incerteza ou recomeço.',
    icon: 'leaf-outline',
    days: [23, 27, 37, 46, 91, 121, 139].map((n) => ({ title: `Salmo ${n}`, refs: [ch('PSA', n)] })),
  },
];
export const planOf = (id: string) => PLANS.find((p) => p.id === id);
