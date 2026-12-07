import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Sem acentos, minúsculas, hífen vira espaço. */
export const norm = (s: string) =>
  (s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[-_/().,]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();


/**
 * CLASSIFICAÇÃO EM 3 NÍVEIS
 *   1. Categoria (ex.: Engenharia, Arquitetura e Construção)
 *   2. Profissão ou atividade (ex.: Engenheiro Civil)
 *   3. Especialidades e serviços (ex.: Projetos Estruturais, Fundações) — o profissional marca várias.
 *
 * Como ler a lista de profissões abaixo (para editar sem programador):
 *   Profissões separadas por "|".
 *   {A; B; C}  = especialidades/serviços próprios daquela profissão (nível 3).
 *   [x; y]     = palavras que as pessoas digitam na busca e que devem encontrar essa profissão (sinônimos).
 *   Cada categoria também tem "services": serviços comuns, oferecidos para qualquer profissão dela.
 * As chaves (key) nunca mudam: os perfis guardam a chave.
 */
type RawCategory = { key: string; label: string; icon: IconName; services: string; professions: string };

const RAW: RawCategory[] = [
  {
    key: 'construcao', label: 'Engenharia, Arquitetura e Construção', icon: 'construct-outline',
    services: 'Projetos; Reformas; Construção; Orçamentos; Laudos Técnicos; Consultoria; Regularização de Imóveis; Acompanhamento de Obras',
    professions: `Engenheiro Civil {Projetos Estruturais; Fundações; Perícias Judiciais; Gerenciamento de Obras; Laudos Técnicos; Regularização de Imóveis; Orçamentos de Obras; Galpões e Obras Industriais} [engenharia; obra; calculista; estrutura] |
      Engenheiro Eletricista {Projetos Elétricos; SPDA (Para-raios); Subestações; Laudos Elétricos; Energia Solar} [engenharia elétrica; elétrica] |
      Engenheiro Mecânico {Projetos Mecânicos; Climatização (HVAC); Laudos de Equipamentos; Manutenção Industrial} |
      Engenheiro Ambiental {Licenciamento Ambiental; Estudos de Impacto; Gestão de Resíduos} |
      Arquiteto {Projeto Arquitetônico; Projeto de Interiores; Aprovação na Prefeitura; Paisagismo; Modelagem 3D; Regularização} [arquitetura; planta; projeto de casa] |
      Designer de Interiores {Projeto de Interiores; Decoração; Móveis Planejados; Consultoria de Decoração} [decoração; interiores] |
      Técnico em Edificações {Desenhos Técnicos; Orçamentos; Acompanhamento de Obras} |
      Mestre de Obras {Gestão de Equipe; Construção; Reformas} [obra] |
      Pedreiro {Alvenaria; Reboco; Contrapiso; Assentamento de Pisos; Muros; Pequenas Reformas} [construção; reforma] |
      Eletricista {Instalações Elétricas; Quadro de Distribuição; Padrão de Energia; Reparos Elétricos; Iluminação; Tomadas e Interruptores} [elétrica; luz; fiação; curto-circuito; chuveiro] |
      Encanador {Vazamentos; Instalações Hidráulicas; Desentupimento; Caixa d'Água; Aquecedores} [hidráulica; bombeiro hidráulico; vazamento; cano; esgoto] |
      Pintor {Pintura Residencial; Pintura Comercial; Textura e Grafiato; Pintura de Fachada; Massa Corrida} [pintura; parede] |
      Gesseiro {Forro de Gesso; Drywall; Sancas; Molduras} [gesso; drywall; forro] |
      Azulejista {Porcelanato; Revestimentos; Pisos} [piso; azulejo; cerâmica] |
      Carpinteiro {Telhados; Estruturas de Madeira; Formas para Concreto} [madeira; telhado] |
      Marceneiro {Móveis Planejados; Móveis sob Medida; Restauração de Móveis; Cozinhas Planejadas} [móveis; marcenaria; armário] |
      Serralheiro {Portões; Grades; Estruturas Metálicas; Coberturas Metálicas} [serralheria; portão; grade; metal] |
      Vidraceiro {Box para Banheiro; Espelhos; Janelas; Fachadas de Vidro; Vidro Temperado} [vidro; box; espelho] |
      Topógrafo {Levantamento Topográfico; Georreferenciamento; Locação de Obras} [topografia] |
      Perito Judicial {Perícias de Engenharia; Avaliação de Imóveis; Assistência Técnica Judicial} [perícia; laudo] |
      Empreiteiro {Construção por Empreitada; Reformas Completas} |
      Construtora {Construção Residencial; Construção Comercial; Galpões; Incorporação} [construir casa] |
      Reformas {Reforma Residencial; Reforma Comercial; Reforma de Banheiro; Reforma de Cozinha} [reforma] |
      Terraplenagem {Movimentação de Terra; Escavação; Locação de Máquinas} [terra; máquinas; retroescavadeira] |
      Impermeabilização {Lajes; Caixas d'Água; Infiltrações; Telhados} [infiltração; goteira; umidade] |
      Energia Solar {Instalação de Placas Solares; Projeto Fotovoltaico; Manutenção de Usinas} [placa solar; fotovoltaico]`,
  },
  {
    key: 'saude', label: 'Saúde e Bem-Estar', icon: 'medkit-outline',
    services: 'Consultas; Atendimento Domiciliar; Teleconsulta; Avaliação; Acompanhamento',
    professions: `Médico {Clínico Geral; Cardiologista; Dermatologista; Pediatra; Ginecologista e Obstetra; Ortopedista; Oftalmologista; Psiquiatra; Endocrinologista; Neurologista; Urologista; Otorrinolaringologista; Geriatra; Radiologista; Médico do Trabalho} [doutor; médica; consulta médica] |
      Cirurgião-Dentista {Clínico Geral; Ortodontia (Aparelho); Implantes; Clareamento; Odontopediatria; Endodontia (Canal); Próteses; Harmonização Facial} [dentista; odontologia; dente] |
      Psicólogo {Terapia Individual; Terapia de Casal; Terapia Infantil; Orientação Vocacional; Avaliação Psicológica; Atendimento Online} [psicologia; terapia; terapeuta; ansiedade] |
      Psiquiatra {Consultas; Teleconsulta} |
      Fisioterapeuta {Ortopédica; Neurológica; Respiratória; Pilates Clínico; RPG; Domiciliar; Esportiva} [fisioterapia; fisio; coluna] |
      Nutricionista {Emagrecimento; Nutrição Esportiva; Nutrição Infantil; Reeducação Alimentar; Gestantes} [dieta; nutrição] |
      Enfermeiro {Curativos; Aplicação de Injeções; Home Care; Acompanhamento Hospitalar} [enfermagem] |
      Técnico de Enfermagem {Home Care; Curativos; Acompanhante Hospitalar} [enfermagem] |
      Fonoaudiólogo {Fala Infantil; Voz; Audição; Disfagia} [fono; fala] |
      Terapeuta Ocupacional {Autismo (TEA); Reabilitação; Integração Sensorial} [TO] |
      Farmacêutico {Atenção Farmacêutica; Manipulação} [farmácia] |
      Biomédico {Análises Clínicas; Estética Avançada} |
      Quiropraxista {Coluna; Dores Articulares} [quiropraxia] |
      Massoterapeuta {Massagem Relaxante; Drenagem Linfática; Massagem Terapêutica; Liberação Miofascial} [massagem] |
      Acupunturista {Acupuntura; Auriculoterapia} [acupuntura] |
      Cuidador de Idosos {Acompanhamento Diurno; Pernoite; Acompanhamento em Consultas} [cuidadora; idoso] |
      Personal Trainer {Treino em Casa; Emagrecimento; Hipertrofia; Terceira Idade} [personal; academia; treino] |
      Clínicas [clínica] |
      Laboratórios {Exames de Sangue; Coleta Domiciliar} [exames]`,
  },
  {
    key: 'juridico', label: 'Jurídico e Serviços Legais', icon: 'library-outline',
    services: 'Consultoria Jurídica; Processos Judiciais; Contratos; Pareceres; Audiências; Acordos',
    professions: `Advogado {Trabalhista; Civil; Criminal; Previdenciário (INSS); Empresarial; Tributário; Imobiliário; Família e Sucessões; Consumidor; Contratos; Inventário} [advocacia; advogada; processo; justiça] |
      Advogado Trabalhista {Rescisão; Reclamação Trabalhista; Defesa de Empresas} [trabalhista] |
      Advogado Civil {Contratos; Indenizações; Cobranças} |
      Advogado Criminalista {Defesa Criminal; Audiência de Custódia; Júri} [criminal] |
      Advogado Previdenciário {Aposentadoria; Benefícios do INSS; Auxílio-Doença; BPC/LOAS} [INSS; aposentadoria] |
      Advogado Empresarial {Abertura de Empresa; Contratos Societários; Recuperação Judicial} |
      Advogado Tributário {Planejamento Tributário; Defesa Fiscal} [impostos] |
      Advogado Imobiliário {Usucapião; Contratos de Compra e Venda; Locação; Regularização de Imóveis} [usucapião; escritura] |
      Advogado de Família {Divórcio; Pensão Alimentícia; Guarda; Inventário; Testamento} [divórcio; pensão] |
      Consultor Jurídico | Mediador {Mediação Familiar; Mediação Empresarial} [mediação; conciliação] |
      Árbitro {Arbitragem} | Perito Judicial {Perícias Técnicas; Assistência Técnica Judicial} [perícia] |
      Assistente Técnico {Assistência em Perícias} | Correspondente Jurídico {Audiências; Protocolos; Diligências} |
      Serviços Cartorários {Escrituras; Procurações; Reconhecimento de Firma} [cartório]`,
  },
  {
    key: 'financas', label: 'Contabilidade, Finanças e Seguros', icon: 'cash-outline',
    services: 'Consultoria; Planejamento; Declarações; Assessoria Mensal',
    professions: `Contador {Abertura de Empresa; MEI; Imposto de Renda; Contabilidade Mensal; Folha de Pagamento; Simples Nacional; Encerramento de Empresa} [contabilidade; contábil; imposto de renda; IR] |
      Técnico Contábil | Consultor Financeiro {Finanças Pessoais; Organização de Dívidas; Finanças Empresariais} [finanças; dívidas] |
      Planejador Financeiro {Aposentadoria; Investimentos; Orçamento Familiar} | Auditor {Auditoria Contábil; Auditoria Interna} |
      Perito Contábil {Cálculos Judiciais; Revisão de Contratos} | Economista {Análise Econômica; Viabilidade de Negócios} |
      Analista Financeiro | Consultor Tributário {Planejamento Tributário; Recuperação de Créditos} [impostos] |
      Assessor de Investimentos {Renda Fixa; Ações; Previdência Privada} [investimento] |
      Corretor de Seguros {Seguro de Vida; Seguro Auto; Seguro Residencial; Seguro Empresarial; Plano de Saúde} [seguro; plano de saúde] |
      Corretor de Consórcios {Consórcio de Imóveis; Consórcio de Veículos} [consórcio] |
      Consultor Empresarial | Serviços de Departamento Pessoal {Folha de Pagamento; eSocial; Admissões e Demissões} |
      Escritório de Contabilidade [contabilidade]`,
  },
  {
    key: 'tecnologia', label: 'Tecnologia e Informática', icon: 'laptop-outline',
    services: 'Desenvolvimento; Consultoria; Suporte; Manutenção; Treinamento',
    professions: `Programador {Sistemas Web; Aplicativos; Automação; Integrações} [programação; sistema; software] |
      Desenvolvedor de Software {Sistemas sob Medida; Sistemas Web; Integrações; APIs} [software; sistema] |
      Desenvolvedor de Aplicativos {Aplicativos iPhone; Aplicativos Android; Manutenção de Apps} [app; aplicativo] |
      Desenvolvedor Web {Sites Institucionais; Lojas Virtuais; Landing Pages; WordPress} [site; loja virtual] |
      Designer UX/UI {Design de Aplicativos; Design de Sites; Protótipos} |
      Analista de Sistemas | Analista de Dados {Dashboards; Power BI; Relatórios} [dados; power bi] | Cientista de Dados {Modelos Preditivos; Análise de Dados} |
      Especialista em Inteligência Artificial {Chatbots; Automação com IA; Agentes de IA} [IA; chatgpt; inteligência artificial] |
      Especialista em Segurança Digital {Testes de Segurança; Proteção de Dados (LGPD)} [segurança da informação; hacker] |
      Técnico em Informática {Formatação; Instalação de Programas; Remoção de Vírus; Montagem de Computadores} [computador; notebook; formatação] |
      Técnico em Redes {Wi-Fi; Cabeamento de Rede; Servidores} [internet; wifi; rede] |
      Suporte de TI {Suporte Remoto; Suporte a Empresas} | DevOps {Servidores na Nuvem; Implantação} |
      Especialista em Automação {Automação de Processos; n8n e Integrações; Planilhas Automatizadas} |
      Desenvolvimento de Sites {Sites; Lojas Virtuais; Hospedagem} [site] |
      Manutenção de Computadores {Notebooks; Computadores; Impressoras} [computador; notebook]`,
  },
  {
    key: 'educacao', label: 'Educação e Treinamentos', icon: 'school-outline',
    services: 'Aulas Particulares; Aulas Online; Aulas em Grupo; Cursos; Mentoria',
    professions: `Professor {Ensino Fundamental; Ensino Médio; Pré-Vestibular e ENEM; Concursos} [aula; professora] |
      Pedagogo {Alfabetização; Orientação Escolar} | Psicopedagogo {Dificuldades de Aprendizagem; TDAH; Dislexia; Avaliação Psicopedagógica} |
      Professor Particular {Matemática; Português; Física; Química; Redação; Reforço Escolar} [aula particular; reforço] |
      Professor de Inglês {Conversação; Inglês para Crianças; Inglês para Negócios; Preparatório para Provas} [inglês; idiomas] |
      Professor de Espanhol {Conversação; Espanhol para Viagem} [espanhol; idiomas] |
      Professor de Matemática {Reforço; ENEM e Vestibular; Concursos} [matemática] |
      Professor de Música {Violão; Teclado e Piano; Canto; Bateria; Violino; Música para Igreja} [aula de música; violão; piano; canto] |
      Professor de Informática {Informática Básica; Excel; Informática para Idosos} [excel; informática] |
      Instrutor Profissionalizante | Tutor Escolar {Acompanhamento de Tarefas} | Alfabetizador {Alfabetização Infantil; Alfabetização de Adultos} |
      Consultor Educacional | Palestrante {Palestras Motivacionais; Palestras em Empresas; Palestras em Igrejas} [palestra] |
      Mentor {Mentoria de Carreira; Mentoria de Negócios} | Instrutor de Cursos | Escola | Reforço Escolar [reforço]`,
  },
  {
    key: 'design', label: 'Design, Arte e Criatividade', icon: 'color-palette-outline',
    services: 'Criação; Projetos Personalizados; Encomendas',
    professions: `Designer Gráfico {Identidade Visual; Logotipo; Cartão de Visita; Panfletos; Artes para Redes Sociais; Convites} [logo; logomarca; arte; design] |
      Designer de Interiores {Projeto de Interiores; Decoração} [decoração] | Designer de Produtos | Ilustrador {Ilustração Infantil; Ilustração Digital; Caricaturas} [desenho] |
      Artista Plástico {Quadros; Murais} | Desenhista {Desenho Técnico; Retratos} | Diagramador {Livros; Revistas; E-books} [diagramação; livro] |
      Editor de Imagens {Tratamento de Fotos; Restauração de Fotos} | Designer de Marcas {Identidade Visual; Logotipo; Manual de Marca} [logo; marca] |
      Designer de Embalagens {Rótulos; Embalagens} [rótulo] | Webdesigner {Sites; Landing Pages} [site] | Artista Digital |
      Artesão {Artesanato; Peças Personalizadas; Lembrancinhas} [artesanato] | Pintor Artístico {Quadros; Murais; Pintura em Tela} |
      Escultor | Decorador {Decoração de Ambientes; Decoração de Festas} [decoração]`,
  },
  {
    key: 'marketing', label: 'Marketing, Publicidade e Comunicação', icon: 'megaphone-outline',
    services: 'Planejamento; Criação de Conteúdo; Gestão de Redes Sociais; Consultoria',
    professions: `Publicitário {Campanhas; Criação Publicitária} [propaganda; publicidade] |
      Profissional de Marketing Digital {Estratégia Digital; Lançamentos; Funis de Venda; E-mail Marketing} [marketing] |
      Social Media {Gestão de Instagram; Criação de Posts; Reels; Calendário de Conteúdo} [instagram; redes sociais] |
      Gestor de Tráfego {Anúncios no Instagram e Facebook; Google Ads; Campanhas de Vendas} [anúncios; tráfego pago; google ads] |
      Copywriter {Textos de Venda; Roteiros} | Redator {Artigos; Textos para Sites; Revisão de Textos} [texto; redação; revisão] |
      Jornalista {Reportagens; Assessoria de Comunicação} | Assessor de Imprensa | Especialista em SEO {Posicionamento no Google; SEO Local} [google] |
      Produtor de Conteúdo {Vídeos; Textos; Podcasts} | Influenciador Digital {Publicidade; Parcerias} | Consultor de Marketing |
      Especialista em Branding {Posicionamento de Marca} | Agência de Publicidade | Agência de Marketing [agência]`,
  },
  {
    key: 'audiovisual', label: 'Fotografia, Vídeo e Audiovisual', icon: 'videocam-outline',
    services: 'Cobertura de Eventos; Edição; Ensaios; Gravação',
    professions: `Fotógrafo {Casamentos; Aniversários; Ensaios; Gestantes e Newborn; Produtos; Corporativo; Imóveis} [foto; fotografia] |
      Fotógrafo de Casamentos {Pré-Wedding; Cerimônia; Making Of} [casamento] | Fotógrafo de Eventos {Aniversários; Formaturas; Eventos Corporativos} |
      Fotógrafo de Produtos {E-commerce; Cardápios; Catálogos} | Videomaker {Vídeos Institucionais; Reels; Casamentos; Clipes} [vídeo; filmagem] |
      Cinegrafista {Filmagem de Eventos; Transmissão ao Vivo} [filmagem] | Editor de Vídeo {Reels e Shorts; YouTube; Vídeos Institucionais} [edição de vídeo] |
      Operador de Drone {Imagens Aéreas; Inspeções} [drone] | Produtor Audiovisual | Técnico de Som {Sonorização; Gravação} [som] |
      Técnico de Iluminação | Locutor {Locução Comercial; Spots; URA} [locução] | Narrador | Produtor de Podcasts {Gravação; Edição} [podcast]`,
  },
  {
    key: 'imoveis', label: 'Imóveis e Administração Imobiliária', icon: 'key-outline',
    services: 'Venda; Locação; Avaliação; Administração; Consultoria',
    professions: `Corretor de Imóveis {Venda de Imóveis; Locação; Imóveis Comerciais; Galpões Logísticos; Lançamentos; Imóveis Rurais} [corretor; imobiliária; casa; apartamento; aluguel; galpão] |
      Avaliador de Imóveis {Laudo de Avaliação; Avaliação para Bancos} [avaliação] | Administrador de Imóveis {Administração de Aluguéis} |
      Consultor Imobiliário | Gestor de Condomínios | Síndico Profissional {Gestão de Condomínio; Assembleias} [síndico; condomínio] |
      Perito Avaliador | Regularização Imobiliária {Escritura; Usucapião; Averbação; Desmembramento} [escritura; regularização] |
      Administradora de Condomínios [condomínio] | Imobiliária | Incorporadora | Loteadora {Lotes; Loteamentos} [lote]`,
  },
  {
    key: 'automotivo', label: 'Automóveis e Serviços Automotivos', icon: 'car-outline',
    services: 'Manutenção; Reparos; Revisão; Atendimento a Domicílio',
    professions: `Mecânico Automotivo {Revisão; Freios; Suspensão; Motor; Troca de Óleo; Câmbio; Diagnóstico} [mecânico; carro; oficina] |
      Mecânico de Motocicletas {Revisão de Motos; Reparos} [moto] | Eletricista Automotivo {Bateria; Alternador; Partida; Faróis} [elétrica do carro; bateria] |
      Funileiro {Martelinho de Ouro; Funilaria} [lataria; amassado] | Pintor Automotivo {Pintura; Polimento} |
      Borracheiro {Conserto de Pneus; Troca de Pneus; Socorro} [pneu] | Instalador de Som Automotivo {Som; Alarmes; Películas} |
      Técnico em Ar-Condicionado Automotivo {Carga de Gás; Higienização} [ar do carro] |
      Especialista em Injeção Eletrônica {Diagnóstico; Limpeza de Bicos} | Estética Automotiva {Polimento; Vitrificação; Higienização Interna; Lavagem Detalhada} [lavagem; polimento] |
      Lava-Rápido {Lavagem Simples; Lavagem Completa} [lava jato; lavar carro] | Guincho {Reboque 24h} [reboque] | Autopeças [peças] | Oficina Mecânica [oficina]`,
  },
  {
    key: 'beleza', label: 'Beleza, Estética e Cuidados Pessoais', icon: 'sparkles-outline',
    services: 'Atendimento no Salão; Atendimento a Domicílio; Noivas; Pacotes',
    professions: `Cabeleireiro {Corte; Coloração; Mechas e Luzes; Escova; Progressiva; Penteados; Tratamentos Capilares} [cabelo; salão; cabeleireira] |
      Barbeiro {Corte Masculino; Barba; Pigmentação} [barbearia; barba] | Manicure {Unhas em Gel; Alongamento; Esmaltação} [unha] | Pedicure [pé; unha] |
      Maquiador {Maquiagem Social; Noivas; Auto Maquiagem} [maquiagem] | Designer de Sobrancelhas {Design; Henna; Micropigmentação} [sobrancelha] |
      Extensionista de Cílios {Fio a Fio; Volume Russo; Lash Lifting} [cílios] | Esteticista {Limpeza de Pele; Peeling; Drenagem; Tratamentos Corporais} [estética; pele] |
      Depilador {Cera; Laser} [depilação] | Consultor de Imagem {Coloração Pessoal; Análise de Estilo} | Personal Stylist {Compras; Guarda-Roupa} |
      Visagista | Trancista {Tranças Box Braids; Nagô} [tranças] | Massagista {Massagem Relaxante; Drenagem} [massagem] |
      Podólogo {Unha Encravada; Calos} | Salão de Beleza [salão] | Clínica de Estética [estética]`,
  },
  {
    key: 'alimentacao', label: 'Alimentação e Gastronomia', icon: 'restaurant-outline',
    services: 'Encomendas; Entrega; Eventos; Cardápio Semanal',
    professions: `Chef de Cozinha {Jantares em Casa; Consultoria de Cardápio; Aulas de Culinária} [chef] | Cozinheiro {Comida Caseira; Eventos} |
      Confeiteiro {Bolos Decorados; Bolos de Casamento; Doces Finos; Bolos de Pote; Tortas} [bolo; doces; confeitaria] |
      Padeiro {Pães Artesanais; Fermentação Natural} [pão] | Churrasqueiro {Churrasco para Eventos} [churrasco] |
      Salgadeiro {Salgados para Festas; Salgados Congelados} [salgados; coxinha] | Doceiro {Brigadeiros; Doces Finos; Docinhos para Festas} [doces; brigadeiro] |
      Pizzaiolo {Pizza em Eventos} [pizza] | Bartender {Drinks para Eventos} [drinks] | Garçom {Eventos} |
      Nutricionista de Produção | Buffet {Casamentos; Aniversários; Coffee Break; Eventos Corporativos} [buffet; festa] |
      Restaurante | Lanchonete | Padaria | Confeitaria | Marmitaria {Marmitas Fitness; Marmitas Congeladas; Entrega Diária} [marmita; quentinha] |
      Serviço de Alimentação para Eventos [coffee break]`,
  },
  {
    key: 'eventos', label: 'Eventos, Festas e Cerimonial', icon: 'gift-outline',
    services: 'Casamentos; Aniversários; Eventos Corporativos; Eventos em Igrejas; Formaturas',
    professions: `Cerimonialista {Casamentos; Assessoria do Dia; Eventos Corporativos} [cerimonial] | Organizador de Eventos {Planejamento; Produção} |
      Decorador de Festas {Festas Infantis; Casamentos; Mesas Temáticas; Balões} [decoração; balão] | Florista {Arranjos; Buquês; Decoração Floral} [flores] |
      Buffet [festa] | Confeiteiro [bolo] | Fotógrafo [foto] | DJ {Casamentos; Festas; Eventos Corporativos} [dj; música] |
      Músico {Casamentos; Cerimônias; Louvor} [música; banda] | Cantor {Casamentos; Louvor; Eventos} | Técnico de Som {Sonorização de Eventos} [som] |
      Técnico de Iluminação | Locador de Equipamentos {Som; Telão; Iluminação} [aluguel] | Locador de Mobiliário {Mesas e Cadeiras; Tendas} [aluguel de mesas] |
      Mestre de Cerimônias | Assessoria de Casamentos [casamento]`,
  },
  {
    key: 'domesticos', label: 'Serviços Domésticos e Residenciais', icon: 'home-outline',
    services: 'Diária; Mensal; Pós-Obra; Atendimento Emergencial',
    professions: `Diarista {Limpeza Residencial; Limpeza Pós-Obra; Limpeza Pesada; Passar Roupas} [faxina; limpeza] | Faxineiro {Faxina; Limpeza Pós-Obra} [faxina] |
      Empregada Doméstica | Governanta | Cozinheira {Comida Caseira} | Passadeira [passar roupa] | Lavadeira | Babá {Diurna; Noturna; Folguista} [babá] |
      Cuidador de Idosos [idoso] | Jardineiro {Manutenção de Jardins; Poda; Corte de Grama} [jardim; grama] | Piscineiro {Limpeza de Piscina; Tratamento da Água} [piscina] |
      Montador de Móveis {Montagem; Desmontagem; Instalação de Prateleiras} [montagem] |
      Marido de Aluguel {Pequenos Reparos; Instalação de Chuveiro; Instalação de Suportes de TV; Troca de Tomadas} [reparos; conserto] |
      Dedetizador {Dedetização; Descupinização; Controle de Ratos} [dedetização; cupim; barata] |
      Limpador de Estofados {Sofás; Colchões; Tapetes; Cadeiras} [sofá; estofado] | Serviços de Limpeza [limpeza] | Pequenos Reparos [conserto]`,
  },
  {
    key: 'manutencao', label: 'Manutenção e Assistência Técnica', icon: 'hammer-outline',
    services: 'Instalação; Manutenção Preventiva; Conserto; Atendimento a Domicílio; Orçamento',
    professions: `Técnico em Eletrodomésticos {Geladeiras; Máquinas de Lavar; Micro-ondas; Fogões} [geladeira; máquina de lavar; conserto] |
      Técnico em Refrigeração {Geladeiras; Freezers; Câmaras Frias; Ar-Condicionado} [refrigeração; climatização; ar-condicionado; ar condicionado] |
      Técnico em Ar-Condicionado {Instalação de Ar-Condicionado; Manutenção Preventiva; Higienização; Carga de Gás; PMOC} [ar-condicionado; ar condicionado; split; climatização; refrigeração; instalação de ar] |
      Técnico em Eletrônica {TVs; Som; Placas} [tv; televisão] | Técnico em Celulares {Troca de Tela; Bateria; Desbloqueio} [celular; iphone; tela] |
      Técnico em Computadores [computador; notebook] | Técnico em Máquinas Industriais | Técnico em Elevadores |
      Instalador de Câmeras {Câmeras de Segurança; CFTV; Acesso pelo Celular} [câmera; cftv] | Técnico em Portões Eletrônicos {Motores; Interfones} [portão eletrônico; interfone] |
      Reparador de Equipamentos | Serviços de Manutenção Predial {Elétrica; Hidráulica; Pintura} [manutenção predial; condomínio]`,
  },
  {
    key: 'transporte', label: 'Transporte, Logística e Entregas', icon: 'bus-outline',
    services: 'Fretes; Entregas; Viagens; Mudanças',
    professions: `Motorista Particular {Viagens; Aeroporto; Idosos e Crianças} [motorista; transporte] | Motorista Executivo | Motorista de Aplicativo | Motorista de Caminhão {Fretes; Cargas} [caminhão] |
      Motoboy {Entregas Rápidas; Documentos} [entrega; motoboy] | Entregador | Transportadora | Empresa de Mudanças {Mudanças Residenciais; Mudanças Comerciais; Embalagem} [mudança] |
      Serviço de Fretes {Pequenos Fretes; Carretos} [frete; carreto] | Operador Logístico | Despachante {Documentos de Veículos; Transferência; Licenciamento} [despachante; detran] |
      Agente de Cargas | Consultor Logístico | Transporte Escolar [van escolar] | Transporte Executivo`,
  },
  {
    key: 'agro', label: 'Agropecuária, Plantas e Meio Ambiente', icon: 'leaf-outline',
    services: 'Consultoria; Projetos; Laudos; Assistência Técnica',
    professions: `Agrônomo {Assistência Técnica; Receituário Agronômico; Análise de Solo} [agronomia; lavoura] | Zootecnista | Médico-Veterinário {Grandes Animais; Bovinos; Equinos} [veterinário] |
      Técnico Agrícola | Técnico Agropecuário | Consultor Rural | Perito Rural | Avaliador de Imóveis Rurais [fazenda] | Produtor Rural |
      Paisagista {Projetos de Jardim; Jardins Verticais} [jardim; paisagismo] | Jardineiro [jardim] | Engenheiro Florestal |
      Consultor Ambiental {Licenciamento; CAR} [meio ambiente] | Especialista em Irrigação [irrigação] | Especialista em Agricultura de Precisão`,
  },
  {
    key: 'pets', label: 'Animais e Serviços Veterinários', icon: 'paw-outline',
    services: 'Atendimento a Domicílio; Pacotes Mensais',
    professions: `Médico-Veterinário {Consultas; Vacinação; Cirurgias; Atendimento Domiciliar} [veterinário; vet; cachorro; gato] | Adestrador {Obediência; Correção de Comportamento} [adestramento] |
      Passeador de Cães [passeio; dog walker] | Cuidador de Animais | Tosador {Tosa Higiênica; Tosa na Tesoura} [tosa] | Banhista [banho] | Pet Sitter [pet sitter] |
      Hotel para Animais [hospedagem pet] | Clínica Veterinária | Pet Shop {Banho e Tosa; Rações} [pet shop] | Serviços de Transporte de Animais [táxi dog]`,
  },
  {
    key: 'comercio', label: 'Lojas, Comércio e Representação', icon: 'storefront-outline',
    services: 'Venda Direta; Entrega; Revenda; Atacado',
    professions: `Vendedor | Representante Comercial | Consultor de Vendas | Gestor Comercial | Comerciante | Lojista | Distribuidor | Atacadista [atacado] |
      Vendedor de Roupas [roupas] | Vendedor de Cosméticos [cosméticos; perfume] | Vendedor de Eletrônicos | Vendedor de Materiais de Construção [material de construção] |
      Comércio Eletrônico | Loja Virtual [loja online] |
      Farmácia [drogaria; remédio] | Mercado [supermercado; mercearia] | Padaria [pão; confeitaria] | Açougue [carne] | Hortifrúti [verdura; fruta; sacolão] |
      Loja de Materiais de Construção [material de construção; depósito] | Autopeças [peças de carro] | Ótica [óculos; lentes] | Papelaria [material escolar] |
      Loja de Móveis [móveis] | Loja de Calçados [sapato; tênis] | Loja de Celulares [celular; capinha] | Loja de Presentes [presente] | Floricultura [flores]`,
  },
  {
    key: 'moda', label: 'Moda, Vestuário e Confecções', icon: 'shirt-outline',
    services: 'Sob Medida; Ajustes; Confecção; Venda',
    professions: `Costureira {Ajustes de Roupas; Barras; Roupas sob Medida; Vestidos de Festa; Uniformes} [costura; conserto de roupa] | Alfaiate {Ternos sob Medida; Ajustes} [terno] |
      Estilista | Modelista | Designer de Moda | Consultor de Moda | Bordadeira {Bordado Personalizado} [bordado] | Estampador {Camisetas Personalizadas; Sublimação} [camiseta] |
      Confeccionista {Uniformes; Camisetas para Eventos} | Fabricante de Roupas | Loja de Roupas | Loja de Calçados | Loja de Acessórios | Ajustes de Roupas [conserto de roupa]`,
  },
  {
    key: 'empresarial', label: 'Administração e Serviços Empresariais', icon: 'briefcase-outline',
    services: 'Consultoria; Terceirização; Treinamentos',
    professions: `Administrador | Gestor Empresarial | Consultor de Negócios {Planejamento Estratégico; Plano de Negócios} | Secretária | Assistente Administrativo |
      Assistente Virtual {Agenda; Atendimento; Organização} | Profissional de Recursos Humanos {Recrutamento; Treinamentos} [RH] | Recrutador [vagas] |
      Analista de Processos | Consultor de Qualidade {ISO 9001} | Especialista em Licitações {Licitações Públicas} [licitação] |
      Gestor de Projetos | Consultor de Franquias [franquia] | Empresa de Terceirização [terceirização]`,
  },
  {
    key: 'turismo', label: 'Turismo, Viagens e Hospedagem', icon: 'airplane-outline',
    services: 'Pacotes; Roteiros; Reservas; Excursões',
    professions: `Agente de Viagens {Pacotes Nacionais; Pacotes Internacionais; Passagens} [viagem; passagem] | Consultor de Turismo | Guia Turístico [guia] |
      Organizador de Excursões {Excursões Religiosas; Caravanas} [excursão; caravana] | Motorista de Turismo | Gestor Hoteleiro | Hotel | Pousada |
      Agência de Viagens | Locadora de Veículos [aluguel de carro] | Turismo Rural | Turismo Religioso {Terra Santa; Caravanas para Congressos} [israel; terra santa]`,
  },
  {
    key: 'esportes', label: 'Esportes, Lazer e Atividades Físicas', icon: 'barbell-outline',
    services: 'Aulas Particulares; Aulas em Grupo; Treinos Online',
    professions: `Educador Físico | Personal Trainer {Emagrecimento; Hipertrofia; Treino em Casa; Terceira Idade} [personal; treino] | Instrutor de Pilates [pilates] |
      Professor de Natação {Bebês; Crianças; Adultos} [natação] | Professor de Dança {Dança de Salão; Ballet; Dança para Noivos} [dança] |
      Professor de Artes Marciais {Jiu-Jitsu; Karatê; Muay Thai; Judô} [luta] | Treinador Esportivo {Futebol; Vôlei; Corrida} | Preparador Físico |
      Instrutor de Yoga [yoga] | Organizador de Eventos Esportivos | Academia | Escola de Esportes [escolinha]`,
  },
  {
    key: 'industria', label: 'Indústria e Produção', icon: 'cog-outline',
    services: 'Projetos; Manutenção Industrial; Fabricação sob Encomenda',
    professions: `Engenheiro de Produção | Técnico Industrial | Mecânico Industrial | Eletricista Industrial {Painéis Elétricos; Motores} | Soldador {Solda MIG; Solda TIG; Solda Elétrica} [solda] |
      Torneiro Mecânico {Usinagem; Peças sob Medida} [torno; usinagem] | Operador de Máquinas | Técnico de Segurança do Trabalho {PGR; Treinamentos NR; Laudos} [segurança do trabalho; NR] |
      Técnico de Qualidade | Projetista Industrial | Técnico em Automação {CLP; Automação Industrial} | Fabricante | Metalúrgica [metalurgia] | Prestador de Serviços Industriais`,
  },
  {
    key: 'seguranca', label: 'Segurança e Monitoramento', icon: 'shield-outline',
    services: 'Instalação; Monitoramento 24h; Manutenção; Consultoria',
    professions: `Vigilante | Segurança Particular {Escolta; Segurança Pessoal} [segurança] | Porteiro {Portaria} [portaria] | Controlador de Acesso |
      Técnico de Segurança Eletrônica {Alarmes; Câmeras; Cerca Elétrica} [alarme; câmera; cerca elétrica] | Instalador de Alarmes [alarme] | Instalador de CFTV [câmera; cftv] |
      Técnico de Controle de Acesso {Catracas; Biometria} | Consultor de Segurança | Empresa de Monitoramento [monitoramento] | Segurança de Eventos`,
  },
  {
    key: 'energia', label: 'Energia, Sustentabilidade e Instalações', icon: 'flash-outline',
    services: 'Projeto; Instalação; Manutenção; Consultoria',
    professions: `Engenheiro Eletricista {Projetos Elétricos; Energia Solar} | Técnico em Energia Solar {Instalação; Limpeza de Placas; Manutenção} [placa solar; energia solar] |
      Instalador Fotovoltaico [placa solar] | Técnico em Eficiência Energética | Consultor Ambiental | Instalador de Carregadores Elétricos {Carregador Veicular} [carro elétrico] |
      Especialista em Automação Residencial {Casa Inteligente; Iluminação Automatizada} [automação; casa inteligente] | Técnico de Instalações Elétricas [elétrica] |
      Especialista em Refrigeração [refrigeração; ar-condicionado; ar condicionado] | Empresa de Energia Solar [energia solar]`,
  },
  {
    key: 'cultura', label: 'Cultura, Música e Entretenimento', icon: 'musical-notes-outline',
    services: 'Apresentações; Aulas; Gravações; Eventos',
    professions: `Músico {Louvor; Casamentos; Eventos; Gravações} [música; banda; louvor] | Cantor {Louvor; Casamentos; Gravações} [canto; voz] |
      Instrumentista {Violão; Teclado; Bateria; Baixo; Violino; Saxofone} [instrumento] | Professor de Música [aula de música] | Produtor Musical {Gravação; Mixagem; Masterização; Arranjos} [produção musical; gravação] |
      Compositor | Regente {Coral; Orquestra} [coral] | Ator {Teatro; Comerciais} [teatro] | Apresentador | Animador de Eventos {Festas Infantis; Recreação} [animação; recreação] |
      Artista | Produtor Cultural | Técnico de Áudio [som] | Estúdio de Gravação [estúdio]`,
  },
  {
    key: 'grafica', label: 'Gráficas, Impressão e Comunicação Visual', icon: 'print-outline',
    services: 'Criação da Arte; Impressão; Entrega; Instalação',
    professions: `Gráfica Rápida {Cartões de Visita; Panfletos; Banners; Adesivos} [gráfica; impressão] | Gráfica Digital | Gráfica Offset |
      Impressão de Cartões [cartão de visita] | Impressão de Banners [banner; faixa] | Impressão de Adesivos [adesivo] |
      Comunicação Visual {Fachadas; Letreiros; Luminosos; Placas; Envelopamento} [placa; fachada; letreiro] | Fachadas Comerciais | Letreiros | Luminosos |
      Plotagem [plotar projeto] | Impressão de Projetos | Encadernação | Plastificação | Sublimação {Canecas; Camisetas} | Serigrafia [silk] |
      Impressão 3D | Personalização de Produtos | Produção de Brindes [brindes] | Impressão de Convites [convite]`,
  },
  {
    key: 'cristaos', label: 'Serviços Cristãos e Ministeriais', icon: 'heart-outline',
    services: 'Cultos; Congressos; Retiros; Casamentos; Eventos de Igreja',
    professions: `Músico Gospel [louvor; música gospel] | Cantor Gospel [louvor] | Ministro de Louvor {Ministração; Treinamento de Equipes de Louvor} [louvor; adoração] |
      Professor de Música Cristã | Produtor de Eventos Cristãos {Congressos; Retiros; Conferências} [congresso; retiro] | Fotógrafo de Eventos Religiosos |
      Designer de Material Cristão {Artes para Cultos; Identidade Visual de Igrejas} | Editor de Vídeos Cristãos | Produtor de Conteúdo Cristão |
      Intérprete de Libras {Interpretação em Cultos; Eventos; Aulas de Libras} [libras; surdos; intérprete] |
      Conselheiro Familiar Cristão {Aconselhamento de Casais; Preparação para o Casamento} [aconselhamento; casais] |
      Livraria Evangélica [livros cristãos; bíblia] | Loja de Artigos Cristãos | Confecção de Roupas Ministeriais {Becas; Togas; Roupas de Coral} [beca; toga] |
      Decoração de Eventos Religiosos | Sonorização de Igrejas {Projeto de Som; Instalação; Treinamento de Operadores} [som da igreja; mesa de som] |
      Instalação de Equipamentos Audiovisuais para Igrejas {Telões; Transmissão ao Vivo; Câmeras} [transmissão; live; telão]`,
  },
  {
    key: 'familia', label: 'Família, Cuidados e Assistência', icon: 'people-outline',
    services: 'Atendimento Domiciliar; Diárias; Pernoite; Acompanhamento',
    professions: `Babá [babá] | Berçarista | Recreador Infantil [recreação] | Animador Infantil [festa infantil] | Cuidador Infantil | Cuidador de Crianças Especiais [autismo; TEA] |
      Fotógrafo Infantil | Organizador de Festas Infantis | Consultor de Amamentação | Consultor do Sono Infantil | Doula {Acompanhamento do Parto; Pós-Parto} [parto; gestante] |
      Escola Infantil | Creche [creche] | Brinquedoteca | Loja de Roupas Infantis | Loja de Brinquedos | Loja de Produtos para Bebês |
      Cuidador de Idosos {Diurno; Noturno; Acompanhamento em Consultas} [idoso; cuidadora] | Acompanhante Hospitalar [hospital] | Acompanhante de Idosos |
      Serviço de Home Care [home care] | Fisioterapia Domiciliar | Terapia Ocupacional | Adaptação de Residências {Barras de Apoio; Rampas; Banheiro Acessível} [acessibilidade] |
      Instalação de Barras de Apoio | Instalação de Rampas | Venda de Cadeiras de Rodas | Venda de Andadores | Transporte Adaptado [cadeirante] |
      Instituição de Longa Permanência para Idosos [casa de repouso; asilo] |
      Funerária {Plano Funerário; Assistência Funeral; Transporte Funerário; Cremação} [funeral; velório] | Plano Funerário | Floricultura Funerária [coroa de flores] |
      Marmoraria Funerária [lápide; jazigo] | Assistência Documental Funerária`,
  },
  {
    key: 'terceiro_setor', label: 'ONGs, Associações e Projetos Sociais', icon: 'hand-left-outline',
    services: 'Voluntariado; Doações; Projetos Sociais; Captação de Recursos',
    professions: `ONG [organização não governamental; instituição] | Associação [associação de moradores] | Projeto Social [projeto social; ação social] |
      Captador de Recursos [captação; editais] | Gestor de Projetos Sociais | Assistente Social [serviço social; CRESS] | Casa de Acolhimento [acolhimento; abrigo] |
      Banco de Alimentos [cesta básica] | Cooperativa [cooperativa] | Consultor do Terceiro Setor [terceiro setor; OSC]`,
  },
  {
    key: 'idiomas', label: 'Idiomas e Tradução', icon: 'language-outline',
    services: 'Aulas Particulares; Aulas Online; Tradução Juramentada; Revisão',
    professions: `Tradutor {Tradução Simples; Tradução Técnica; Legendagem} [tradução] | Tradutor Juramentado [tradução juramentada; documento] |
      Intérprete {Interpretação Simultânea; Consecutiva; Eventos} [intérprete] | Revisor de Textos [revisão; ABNT] |
      Professor de Inglês [inglês] | Professor de Espanhol [espanhol] | Professor de Francês [francês] | Professor de Italiano [italiano] |
      Professor de Alemão [alemão] | Professor de Português para Estrangeiros | Escola de Idiomas [curso de idiomas]`,
  },
  {
    key: 'documentacao', label: 'Despachantes e Documentação', icon: 'document-text-outline',
    services: 'Atendimento Presencial; Atendimento Online; Busca e Entrega',
    professions: `Despachante [despachante] | Despachante de Veículos {Transferência; Licenciamento; Placa; CNH} [detran; transferência de veículo] |
      Despachante Imobiliário {Escritura; Registro; Certidões} [cartório; escritura] | Assessoria Documental [documentos; certidão] |
      Emissão de Certidões [certidão negativa] | Assessoria para Cidadania {Cidadania Italiana; Portuguesa} [dupla cidadania] |
      Assessoria de Vistos e Passaporte [visto; passaporte]`,
  },
  {
    key: 'telecom', label: 'Internet, Telefonia e TV', icon: 'wifi-outline',
    services: 'Instalação; Manutenção; Suporte; Planos',
    professions: `Provedor de Internet [internet; fibra; wi-fi] | Instalador de Internet [instalação de internet] | Técnico de Redes {Cabeamento; Wi-Fi; Roteadores} [rede; roteador] |
      Instalador de Antenas {Antena; TV a Cabo; Parabólica} [antena] | Técnico em Telefonia [telefone; PABX] | Revendedor de Planos de Celular [chip; plano] |
      Instalador de Câmeras [CFTV; câmera de segurança]`,
  },
  { key: 'outros', label: 'Outros', icon: 'apps-outline', services: '', professions: '' },
];

/** Profissões, atividades e estabelecimentos acrescentados depois (entram no fim de cada categoria). */
const EXTRA: Record<string, string> = {
  construcao: `Calheiro {Calhas; Rufos; Condutores} [calha; rufo] | Telhadista {Telhados; Troca de Telhas; Manutenção de Telhados} [telhado; goteira] |
    Poço Artesiano {Perfuração; Manutenção de Bombas} [poço] | Construção de Piscinas [piscina] | Marmoraria {Bancadas; Pias; Escadas em Granito} [granito; mármore; bancada] |
    Calçamento e Paver [paver; bloquete; calçada] | Locação de Máquinas {Retroescavadeira; Escavadeira; Caminhões} [aluguel de máquinas] | Locação de Equipamentos [aluguel] |
    Locação de Ferramentas | Locação de Andaimes [andaime] | Locação de Betoneiras [betoneira] | Locação de Plataformas Elevatórias | Locação de Empilhadeiras [empilhadeira] |
    Locação de Geradores [gerador] | Locação de Compressores | Operador de Máquinas | Agrimensor | Engenheiro Cartógrafo | Geógrafo |
    Georreferenciamento {Georreferenciamento Rural; Levantamento Planialtimétrico; Levantamento Cadastral; Demarcação de Imóveis; Levantamento com Drone; CAR} [georreferenciamento; topografia; demarcação] |
    Geoprocessamento {Fotogrametria; Mapeamento Aéreo; Sensoriamento Remoto} | Engenharia Diagnóstica {Inspeção Predial; Laudos Prediais} [laudo predial; inspeção]`,
  saude: `Psicanalista [psicanálise; terapia] | Protético Dentário [prótese dentária] | Ótica {Óculos de Grau; Óculos de Sol; Lentes de Contato; Manutenção de Óculos} [óculos; ótica] |
    Laboratório Óptico | Técnico em Óptica | Loja de Aparelhos Auditivos [aparelho auditivo; surdez] | Fonoaudiologia Audiológica | Produtos Ortopédicos {Órteses; Próteses; Calçados Ortopédicos; Equipamentos de Mobilidade} [ortopédico]`,
  juridico: `Despachante Documentalista {Regularização de CNH; Licenciamento; Transferência de Veículos; Emplacamento} [despachante; documentos; detran] | Regularização de Empresas |
    Abertura de Empresas [abrir empresa; CNPJ] | Encerramento de Empresas | Certificação Digital [certificado digital] | Apostilamento de Documentos [apostila de haia] |
    Tradutor e Intérprete {Tradução Juramentada; Tradução Técnica; Interpretação} [tradução; tradutor] | Assessoria Documental`,
  financas: `Correspondente Bancário {Crédito Imobiliário; Financiamento de Veículos; Empréstimo Consignado} [financiamento; crédito; empréstimo]`,
  tecnologia: `Provedor de Internet [internet] | Instalador de Internet | Técnico em Fibra Óptica [fibra] | Técnico de Telecomunicações | Instalador de Antenas [antena] |
    Instalador de TV por Assinatura | Cabeamento Estruturado | Montagem de Racks | Instalação de Wi-Fi [wifi] | Telefonia Empresarial | Telefonia IP | Instalação de PABX | Manutenção de Redes`,
  educacao: `Autoescola {Primeira Habilitação; Aulas para Habilitados; Mudança de Categoria} [carteira de motorista; CNH; autoescola] | Instrutor de Trânsito [aula de direção] |
    Revisor de Textos {Revisão de TCC; Revisão de Livros; Normas ABNT} [revisão; TCC; ABNT] | Editora {Publicação de Livros; Diagramação; Registro ISBN} [publicar livro]`,
  design: `Artesanato em Madeira | Artesanato em Tecido | Crochê [crochê] | Tricô | Bordados [bordado] | Costura Criativa | Pintura Artesanal | Cerâmica Artesanal |
    Velas Artesanais [vela] | Sabonetes Artesanais [sabonete] | Personalização de Canecas [caneca] | Personalização de Camisetas | Cestas de Presentes [cesta] |
    Cestas de Café da Manhã [café da manhã] | Lembrancinhas [lembrancinha] | Presentes Corporativos | Brindes Personalizados [brinde]`,
  imoveis: `Zelador | Porteiro | Manutenção Condominial | Limpeza Condominial | Jardinagem Condominial | Gestão de Facilities [facilities] | Inspeção Predial |
    Conservação Predial | Administração de Edifícios | Aluguel por Temporada [temporada; airbnb] | Compra e Venda de Veículos [carro usado; revenda de carros]`,
  automotivo: `Película Automotiva {Insulfilm; Película de Segurança} [insulfilm; película] | Vistoria Veicular [vistoria] | Revenda de Veículos [carro usado; seminovos] | Chaveiro Automotivo [chave de carro]`,
  alimentacao: `Supermercado [mercado] | Minimercado | Mercearia | Empório | Hortifrúti [verduras; frutas] | Sacolão | Açougue [carne] | Casa de Carnes | Peixaria [peixe] |
    Distribuidora de Alimentos | Produtos Naturais | Produtos Orgânicos [orgânico] | Produtos Sem Glúten [sem glúten] | Produtos Sem Lactose | Congelados [congelados] |
    Distribuidora de Água Mineral [água; galão] | Loja de Conveniência | Food Truck [food truck]`,
  eventos: `Espaço para Eventos [salão de festas; chácara] | Aluguel de Trajes {Vestidos de Noiva; Ternos; Vestidos de Festa} [vestido de noiva; aluguel de roupa] |
    Brinquedos para Festas {Pula-Pula; Cama Elástica; Piscina de Bolinhas} [pula pula; brinquedos]`,
  domesticos: `Lavanderia {Lavagem a Seco; Passadoria} [lavanderia] | Higienização de Sofás [sofá] | Higienização de Colchões [colchão] | Lavagem de Tapetes [tapete] |
    Limpeza de Cortinas | Limpeza de Carpetes | Impermeabilização de Estofados | Limpeza Pós-Obra [pós obra] | Limpeza de Fachadas |
    Estofaria {Reforma de Estofados; Fabricação de Sofás} [estofado; sofá] | Tapeçaria | Cortinas e Persianas [cortina; persiana] | Papel de Parede |
    Desentupidora {Desentupimento; Limpeza de Fossas} [desentupir; fossa; esgoto] | Revenda de Gás [gás; botijão]`,
  manutencao: `Chaveiro {Cópia de Chaves; Abertura de Fechaduras; Fechaduras Digitais; Codificação de Chaves} [chave; fechadura] | Sapateiro [sapato] | Conserto de Bolsas e Malas [mala; bolsa] |
    Relojoeiro {Conserto de Relógios; Troca de Bateria} [relógio] | Conserto de Óculos | Reparação de Instrumentos Musicais [luthier] |
    Instalador de Ar-Condicionado [ar-condicionado; ar condicionado; split; instalação de ar-condicionado; climatização] | Refrigeração Comercial | Refrigeração Industrial | Câmara Frigorífica [câmara fria] |
    Técnico em Geladeiras [geladeira] | Técnico em Freezers | Projeto de Climatização {Sistemas VRF; Sistemas HVAC; Dutos de Ar} [climatização] |
    Exaustores e Ventilação {Ventilação Industrial; Instalação de Coifas} [exaustor; coifa] | Manutenção de Máquinas`,
  transporte: `Motorista de Ônibus | Motorista de Van [van] | Carreteiro | Transporte de Pacientes | Transporte de Pessoas com Mobilidade Reduzida [cadeirante] |
    Transporte de Cargas Refrigeradas | Transporte de Produtos Perigosos | Transporte de Máquinas [prancha] | Transporte de Animais | Transporte de Móveis |
    Frete Expresso | Fretamento [fretamento; ônibus] | Armazenagem {Centros de Distribuição; Gestão de Armazéns; Separação de Pedidos; Etiquetagem} [armazém; estoque] |
    Operador de Estoque | Marinheiro | Mecânico Naval | Eletricista Naval | Engenheiro Naval | Manutenção de Embarcações [barco] | Transporte Fluvial | Locação de Embarcações [aluguel de barco] |
    Serviços Portuários | Despachante Marítimo | Escola Náutica [arrais] | Piloto [avião] | Instrutor de Voo | Mecânico Aeronáutico | Consultoria Aeronáutica |
    Serviços com Drones {Fotografia Aérea; Inspeção; Mapeamento; Pulverização Agrícola} [drone] | Serviços Aeroagrícolas`,
  agro: `Pecuarista [gado] | Avicultor | Suinocultor | Apicultor [mel] | Piscicultor [peixe] | Horticultor [horta] | Cafeicultor [café] | Consultor em Pastagens [pasto] |
    Especialista em Nutrição Animal | Especialista em Reprodução Animal [inseminação] | Técnico em Irrigação | Recuperação de Áreas Degradadas |
    Floricultura [flores] | Viveiro de Plantas [mudas; plantas] | Produção de Mudas | Plantas Ornamentais | Vasos e Jardineiras | Grama Natural [grama] | Grama Sintética |
    Jardinagem Vertical | Poda de Árvores [poda; árvore] | Coleta de Resíduos | Coleta Seletiva | Reciclagem [reciclagem] | Comércio de Sucatas [sucata; ferro velho] |
    Coleta de Entulhos [entulho] | Locação de Caçambas [caçamba] | Limpeza de Fossas [fossa] | Tratamento de Água | Tratamento de Efluentes | Análise de Água | Saneamento`,
  pets: `Veterinário de Animais Silvestres | Veterinário de Grandes Animais | Veterinário de Equinos [cavalo] | Veterinário de Bovinos | Veterinário de Pequenos Animais |
    Veterinário Domiciliar | Fisioterapia Veterinária | Nutrição Animal | Hospedagem Pet | Creche Pet [creche para cachorro] | Adestramento Comportamental`,
  comercio: `Varejista | Distribuidor de Cosméticos | Distribuidor de Bebidas | Distribuidor de Medicamentos | Representante de Máquinas | Representante de Equipamentos |
    Consultor de E-commerce | Operador de Marketplace [mercado livre; shopee] | Franqueado | Importador [importação] | Exportador [exportação] |
    Despachante Aduaneiro | Consultor de Comércio Exterior [comex] | Agente de Cargas Internacionais | Assessoria Aduaneira | Classificação Fiscal de Mercadorias [NCM] |
    Loja de Materiais de Construção [material de construção] | Depósito de Construção | Loja de Ferragens [ferragens] | Distribuidora de Cimento | Distribuidora de Areia e Brita [areia; brita] |
    Distribuidora de Aço | Madeireira [madeira] | Loja de Tintas [tinta] | Loja de Pisos e Revestimentos [piso; porcelanato] | Loja de Materiais Elétricos |
    Loja de Materiais Hidráulicos | Loja de Ferramentas | Loja de Telhas | Loja de Portas e Janelas | Loja de Móveis [móveis] | Colchões [colchão] |
    Tapetes | Quadros Decorativos | Objetos de Decoração | Iluminação Decorativa [luminária] | Móveis para Escritório | Antiguidades |
    Livraria [livros] | Papelaria [papelaria] | Material Escolar | Material de Escritório | Sebo | Distribuidora de Livros | Suprimentos para Impressoras [toner; cartucho] |
    Artigos para Artesanato | Artigos para Festas | Joalheria [joias] | Ourives | Designer de Joias | Semijoias {Fabricação; Revenda} [semijoia] | Bijuterias |
    Relojoaria | Gravação de Alianças [aliança] | Avaliação de Joias | Pedras Preciosas | Distribuidora de Produtos de Limpeza [produtos de limpeza] |
    Loja de Produtos de Limpeza | Fabricante de Produtos de Limpeza | Produtos de Higiene Pessoal | Produtos Descartáveis [descartáveis] | Embalagens [embalagem] | Sacolas e Sacos de Lixo`,
  moda: `Costureira Industrial | Costureira de Vestidos de Festa | Costureira de Noivas [vestido de noiva] | Bordadeira Industrial | Estamparia Digital |
    Confecção de Uniformes [uniforme] | Moda Fitness | Moda Evangélica [moda cristã] | Moda Infantil | Moda Plus Size | Moda Praia | Roupas Profissionais`,
  empresarial: `Consultor de Planejamento Estratégico | Gestor de Processos | Consultor de Gestão | Especialista em Compliance | Auditor de Qualidade | Consultor de Custos |
    Consultor de Produtividade | Assistente Financeiro | Especialista em Compras | Agência de Empregos [emprego; vagas] | Recrutamento e Seleção | Headhunter |
    Consultor de Carreira {Currículo; Preparação para Entrevistas; Transição de Carreira} [currículo; carreira] | Orientador Profissional | Coaching Profissional [coach] |
    Treinamento Corporativo | Desenvolvimento de Lideranças [liderança] | Terceirização de Mão de Obra | Consultoria de RH | Avaliação Comportamental | Gestão de Talentos |
    Cooperativa de Trabalho | Cooperativa Agrícola | Cooperativa de Transporte | Cooperativa de Crédito | Associação Comercial | Associação Profissional |
    ONG [ong; projeto social] | Instituto Social | Consultor do Terceiro Setor | Captador de Recursos [captação] | Gestor de Projetos Sociais |
    Consultor de Projetos Incentivados [lei de incentivo] | Administrador de Organizações Sociais`,
  turismo: `Guia de Ecoturismo | Turismo de Aventura | Turismo Gastronômico | Turismo Cultural | Turismo de Negócios | Consultor de Cruzeiros [cruzeiro] |
    Organizador de Caravanas [caravana] | Agência de Intercâmbio [intercâmbio] | Consultor de Viagens Internacionais | Administração de Hospedagens`,
  esportes: `Instrutor de Musculação [musculação] | Treinador de Corrida [corrida] | Instrutor de Ciclismo [bike] | Professor de Futebol [futebol] | Professor de Vôlei | Professor de Tênis |
    Instrutor de Beach Tennis [beach tennis] | Professor de Basquete | Instrutor de Funcional [funcional] | Professor de Hidroginástica | Treinador de Cross Training [crossfit]`,
  industria: `Técnico em Mecatrônica | Programador CNC [cnc] | Operador CNC | Técnico em Robótica | Técnico em Hidráulica Industrial | Técnico em Pneumática | Inspetor de Qualidade |
    Técnico em Manutenção Industrial | Técnico em Instrumentação | Fresador | Caldeireiro | Usinagem | Corte a Laser [laser] | Corte e Dobra |
    Fabricação de Estruturas Metálicas [estrutura metálica; galpão metálico] | Fabricação de Portões e Grades | Fabricação de Escadas | Galvanização | Tratamento de Superfícies |
    Fabricante de Embalagens | Paletes [palete; pallet] | Engenheiro de Segurança do Trabalho | Médico do Trabalho | Enfermeiro do Trabalho |
    Consultoria em SST {PGR; LTCAT; PCMSO; Treinamentos de NR; Ergonomia; eSocial SST} [PGR; PCMSO; LTCAT; NR] | Brigada de Incêndio [brigadista] |
    Treinamento de Primeiros Socorros | Laboratório de Análises {Solo; Água; Alimentos; Análises Químicas; Análises Microbiológicas} |
    Laboratório de Materiais de Construção {Ensaios de Concreto; Ensaios Geotécnicos; Controle Tecnológico} [ensaio; concreto] | Metrologia e Calibração [calibração] | Ensaios Não Destrutivos`,
  seguranca: `Instalador de Cerca Elétrica [cerca elétrica] | Instalador de Concertina [concertina] | Instalador de Controle de Acesso | Instalador de Fechaduras Digitais [fechadura digital] |
    Técnico em Biometria | Operador de Monitoramento | Segurança Patrimonial | Segurança Empresarial | Segurança Residencial | Consultor de Proteção Patrimonial`,
  energia: `Projetista Fotovoltaico | Instalador de Sistemas Fotovoltaicos [placa solar] | Técnico de Baterias | Consultor de Mercado Livre de Energia [mercado livre de energia] |
    Especialista em Energia Eólica | Especialista em Biogás | Auditor Energético | Técnico em Subestações | Técnico em SPDA [para-raios] | Engenheiro de Eficiência Energética`,
  cultura: `Tecladista [teclado] | Guitarrista | Baixista | Baterista [bateria] | Violinista | Saxofonista | Pianista [piano] | Violonista [violão] | Técnico de Gravação |
    Mixagem e Masterização | Arranjador Musical [arranjo] | Produtor de Shows | Cenógrafo | Operador de Mesa de Som [mesa de som]`,
};

export type Profession = { name: string; services: string[]; keywords: string[] };
export type Category = { key: string; label: string; icon: IconName; services: string[]; professions: Profession[] };

const splitList = (s: string) => s.split(';').map((x) => x.trim()).filter(Boolean);

function parseProfessions(src: string): Profession[] {
  return src
    .split('|')
    .map((chunk) => chunk.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map((chunk) => {
      const services = /\{([^}]*)\}/.exec(chunk)?.[1] ?? '';
      const keywords = /\[([^\]]*)\]/.exec(chunk)?.[1] ?? '';
      const name = chunk.replace(/\{[^}]*\}/, '').replace(/\[[^\]]*\]/, '').trim();
      return { name, services: splitList(services), keywords: splitList(keywords) };
    });
}

/** Mesma profissão duas vezes na categoria: junta serviços e sinônimos. */
function dedupe(list: Profession[]) {
  const map = new Map<string, Profession>();
  for (const p of list) {
    const k = norm(p.name);
    const cur = map.get(k);
    if (!cur) map.set(k, { ...p });
    else map.set(k, { ...cur, services: [...new Set([...cur.services, ...p.services])], keywords: [...new Set([...cur.keywords, ...p.keywords])] });
  }
  return [...map.values()];
}

export const TAXONOMY: Category[] = RAW.map((r) => ({
  key: r.key,
  label: r.label,
  icon: r.icon,
  services: splitList(r.services),
  professions: dedupe([...parseProfessions(r.professions), ...parseProfessions(EXTRA[r.key] ?? '')]),
}));

/** Chaves antigas (versão com 14 categorias) que mudaram de nome. */
export const LEGACY_CATEGORY: Record<string, string> = { servicos: 'manutencao' };
export const categoryKey = (key: string) => LEGACY_CATEGORY[key] ?? key;

export const categoryOf = (key: string) => TAXONOMY.find((c) => c.key === categoryKey(key));

/** Profissão (nível 2) dentro da categoria; se não achar na categoria, procura em todas. */
export function professionOf(category: string | null | undefined, name: string | null | undefined): Profession | undefined {
  if (!name) return undefined;
  const n = norm(name);
  const inCat = category ? categoryOf(category)?.professions.find((p) => norm(p.name) === n) : undefined;
  if (inCat) return inCat;
  for (const c of TAXONOMY) {
    const p = c.professions.find((x) => norm(x.name) === n);
    if (p) return p;
  }
  return undefined;
}

/** Especialidades/serviços (nível 3) oferecidos para uma profissão: os dela primeiro, depois os comuns da categoria. */
export function serviceOptions(category: string | null | undefined, profession: string | null | undefined) {
  const own = professionOf(category, profession)?.services ?? [];
  const common = (category && categoryOf(category)?.services) || [];
  const seen = new Set<string>();
  return [...own, ...common].filter((s) => {
    const k = norm(s);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// ---------- busca ----------
const STOP = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'para', 'pra', 'com', 'a', 'o', 'as', 'os', 'um', 'uma', 'no', 'na', 'que', 'meu', 'minha']);

/** Palavras da busca que importam (sem "de", "para"… e com pelo menos 3 letras quando há outras). */
export function queryTokens(q: string) {
  const all = norm(q).split(' ').filter((t) => t && !STOP.has(t));
  const long = all.filter((t) => t.length >= 3);
  return long.length ? long : all;
}

/** Texto onde a busca procura: nome, profissão, especialidades e os sinônimos da profissão. */
export function searchText(p: {
  display_name: string;
  profession: string;
  specialty?: string | null;
  category: string;
  services?: string[] | null;
  activities?: string[] | null;
  city?: string | null;
  neighborhood?: string | null;
}) {
  const prof = professionOf(p.category, p.specialty || p.profession);
  return norm(
    [
      p.display_name,
      p.profession,
      p.specialty ?? '',
      categoryOf(p.category)?.label ?? '',
      ...(p.services ?? []),
      ...(p.activities ?? []),
      ...(prof?.keywords ?? []),
      p.city ?? '',
      p.neighborhood ?? '',
    ].join(' | ')
  );
}

/** A frase inteira aparece, ou cada palavra importante começa alguma palavra do texto. */
export function matchesQuery(text: string, q: string) {
  const phrase = norm(q);
  if (!phrase) return true;
  if (text.includes(phrase)) return true;
  const words = text.split(/[\s|]+/);
  return queryTokens(q).every((t) => words.some((w) => w.startsWith(t)));
}

export type Suggestion = { category: string; profession: string; via?: string };

/** Profissões que combinam com o que a pessoa digitou (pelo nome, serviço ou sinônimo). */
export function suggest(q: string, limit = 6): Suggestion[] {
  const tokens = queryTokens(q);
  if (!tokens.length || norm(q).length < 3) return [];
  const out: (Suggestion & { score: number })[] = [];
  for (const c of TAXONOMY) {
    for (const p of c.professions) {
      const nameText = norm(p.name);
      const extra = [...p.keywords, ...p.services];
      const hayName = matchesQuery(nameText, q);
      if (!hayName && !matchesQuery(norm([p.name, ...extra].join(' | ')), q)) continue;
      // mostra por qual serviço ou sinônimo ela apareceu
      const viaItem = hayName ? undefined : extra.find((x) => matchesQuery(norm(x), q)) ?? extra.find((x) => tokens.some((t) => norm(x).split(' ').some((w) => w.startsWith(t))));
      const score = (hayName ? 0 : 1) + (nameText.startsWith(tokens[0]) ? 0 : 0.5);
      out.push({ category: c.key, profession: p.name, via: viaItem, score });
    }
  }
  // a mesma profissão aparece em mais de uma categoria (ex.: Perito Judicial): mostra uma vez
  const seen = new Set<string>();
  return out
    .sort((a, b) => a.score - b.score || a.profession.localeCompare(b.profession, 'pt-BR'))
    .filter((s) => (seen.has(norm(s.profession)) ? false : (seen.add(norm(s.profession)), true)))
    .slice(0, limit)
    .map(({ score: _s, ...s }) => s);
}

// ---------- outras opções do perfil ----------
export const PERSON_TYPES = [
  { key: 'pessoa', label: 'Profissional', icon: 'person-outline' as IconName },
  { key: 'empresa', label: 'Empresa', icon: 'business-outline' as IconName },
];
export const SERVICE_MODES = [
  { key: 'presencial', label: 'Presencial' },
  { key: 'online', label: 'Online' },
  { key: 'ambos', label: 'Presencial e online' },
];
export const AVAILABILITY = [
  { key: 'comercial', label: 'Horário comercial' },
  { key: 'noite', label: 'À noite' },
  { key: 'fim_de_semana', label: 'Fins de semana' },
  { key: 'plantao', label: 'Plantão 24h' },
];
export const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];
export const MAX_SERVICES = 15;

/** "Setor Bueno, Goiânia – GO" (o que tiver preenchido). */
export function placeText(p: { city?: string | null; neighborhood?: string | null; state?: string | null }) {
  const cityPart = [p.neighborhood, p.city].map((x) => x?.trim()).filter(Boolean).join(', ');
  return [cityPart, p.state?.trim()].filter(Boolean).join(' – ');
}

/** Especialidades e serviços do perfil (perfis antigos usavam "atividades"). */
export const servicesOf = (p: { services?: string[] | null; activities?: string[] | null }) =>
  p.services && p.services.length ? p.services : p.activities ?? [];

export const labelOf = (list: { key: string; label: string }[], key?: string | null) => list.find((x) => x.key === key)?.label ?? '';
