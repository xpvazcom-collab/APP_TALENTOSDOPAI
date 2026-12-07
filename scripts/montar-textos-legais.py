#!/usr/bin/env python3
"""
Monta src/lib/legalTexts.ts (Termos de Uso e Política de Privacidade da versão 2026-12.3) a partir do texto
integral da versão consolidada 2026-12.2 (docs/legal/fonte-*.txt), aplicando somente os ajustes aprovados
na instrução 2026-12.3. Nada da 2026-12.2 é resumido: cada ajuste é inclusão ou substituição de item, e fica
listado em docs/legal/alteracoes-2026-12.3.md.

Rodar: python3 scripts/montar-textos-legais.py
"""
import hashlib, json, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'docs' / 'legal'
VERSION = '2026-12.4'
UPDATED = '6 de dezembro de 2026'

HEAD_RE = re.compile(r'^(\d+)\. [A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9 ,—\-]+$')


def parse(path, skip_until):
    """Seções numeradas (título em maiúsculas) com parágrafos; o que vem antes é o cabeçalho."""
    lines = [l.rstrip() for l in path.read_text(encoding='utf-8').splitlines()]
    header, sections, cur = [], [], None
    for l in lines:
        t = l.strip()
        if not t:
            continue
        if t.startswith('Talentos do Pai') and cur and cur['n'] == skip_until:
            break  # assinatura final
        if HEAD_RE.match(t):
            n = int(t.split('.')[0])
            title = t.split('. ', 1)[1]
            nice = title.capitalize().replace('profissional fundador', 'Profissional Fundador').replace('semeie', 'Semeie')
            cur = {'n': n, 'title': f"{n}. {nice}", 'body': []}
            sections.append(cur)
            continue
        t = re.sub(r'^[*\-] ', '• ', t)
        (cur['body'] if cur else header).append(t)
    # "Supabase" + descrição (linhas sem pontuação final) viram um parágrafo só
    for s in sections:
        out, i, b = [], 0, s['body']
        while i < len(b):
            x = b[i]
            if (i + 1 < len(b) and len(x) < 60 and not re.search(r'[.:;,]$', x) and not x.startswith('•')
                    and not re.match(r'^\d+\.\d+\.', x) and not re.match(r'^[a-z]\) ', x)
                    and not re.match(r'^[A-Za-zÀ-ú ]+: ', b[i + 1])):
                out.append(f"{x}: {b[i + 1]}")
                i += 2
                continue
            out.append(x)
            i += 1
        s['body'] = out
    return header, sections


def sec(sections, n):
    return next(s for s in sections if s['n'] == n)


def insert_after(s, prefix, paras):
    i = next(k for k, p in enumerate(s['body']) if p.startswith(prefix))
    # avança até o fim do item (alíneas e marcadores que pertencem a ele)
    j = i + 1
    while j < len(s['body']) and not re.match(r'^\d+\.\d+\.', s['body'][j]):
        j += 1
    s['body'][j:j] = paras


def replace_item(s, prefix, paras):
    i = next(k for k, p in enumerate(s['body']) if p.startswith(prefix))
    j = i + 1
    while j < len(s['body']) and not re.match(r'^\d+\.\d+\.', s['body'][j]):
        j += 1
    s['body'][i:j] = paras


def append(s, paras):
    s['body'].extend(paras)


changes = []


def log(doc, item, what):
    changes.append((doc, item, what))


# ---------------- Termos de Uso ----------------
t_header, T = parse(SRC / 'fonte-termos-2026-12.2.txt', 27)
s = sec(T, 1)
i = next(k for k, p in enumerate(s['body']) if p.startswith('e) Utilizará'))
s['body'].insert(i + 1, 'f) Reside no Brasil.')
log('Termos', '1.2 f', 'incluído: residência no Brasil')

s = sec(T, 2)
append(s, ['2.8. A Plataforma mantém canal de denúncias acessível, registro individual de cada denúncia com protocolo, '
           'registro das providências adotadas e medidas para impedir e retirar de imediato conteúdos que configurem crimes '
           'graves, como os praticados contra crianças e adolescentes, racismo, homofobia, terrorismo, crimes contra a mulher e '
           'induzimento a automutilação ou suicídio, observado o regime de responsabilidade fixado pelo Supremo Tribunal Federal '
           'nos Temas 987 e 533.'])
log('Termos', '2.8', 'incluído: dever de cuidado (STF, Temas 987 e 533, julgamento de 17/06/2026)')

s = sec(T, 4)
replace_item(s, '4.5.', ['4.5. A Plataforma adotará mecanismos de aferição de idade compatíveis com os riscos do serviço e com as '
                         'obrigações legais e regulamentares aplicáveis. Na presente versão, além da declaração no cadastro, o '
                         'aplicativo consulta o sinal de faixa etária fornecido pelo sistema do aparelho (Declared Age Range, da Apple, '
                         'e Play Age Signals, do Google). A entrada é liberada automaticamente quando esse sinal confirma a maioridade; '
                         'sem a confirmação, um administrador confere o cadastro antes de liberar. Indicação de idade inferior a 18 anos '
                         'impede o cadastro ou suspende a conta, assegurado o pedido de revisão.'])
log('Termos', '4.5', 'complementado com o mecanismo efetivamente implementado (sinal de idade do sistema)')
append(s, ['4.10. Quem tiver a conta encerrada por violação destes Termos não poderá criar outra conta, por si ou por interposta '
           'pessoa, sem autorização do administrador geral.'])
log('Termos', '4.10', 'incluído: vedação de nova conta após exclusão por violação')

s = sec(T, 6)
append(s, ['6.11. A Plataforma mantém regras de publicidade por categoria profissional, configuradas pela administração conforme '
           'as normas de cada conselho (divulgação de preços, descontos, promoções, depoimentos, imagens de clientes ou pacientes, '
           'imagens de antes e depois, títulos, registros, promessas de resultado e destaque patrocinado). Na advocacia, os recursos '
           'promocionais que possam configurar captação indevida de clientela, como o selo de desconto, ficam indisponíveis '
           '(Provimento 205/2021 do Conselho Federal da OAB). As demais profissões regulamentadas são avaliadas individualmente.',
           '6.12. Preços, descontos, prazos e condições publicados no perfil obrigam o próprio profissional perante quem o contratar, '
           'nos termos do art. 30 do Código de Defesa do Consumidor e do art. 429 do Código Civil. A Plataforma não é parte dessa oferta.'])
log('Termos', '6.11 e 6.12', 'incluídos: matriz de publicidade por profissão; vinculação da oferta ao profissional')

s = sec(T, 8)
i = next(k for k, p in enumerate(s['body']) if p.startswith('m) Códigos'))
s['body'][i + 1:i + 1] = [
    'n) Conteúdos gerados ou manipulados por inteligência artificial para simular identidade profissional inexistente, falsificar '
    'diplomas, registros ou certificados, criar avaliações ou depoimentos fictícios ou manipular resultados profissionais de forma enganosa;',
    'o) Apresentação como administrador, funcionário ou representante do Talentos do Pai ou da XPVAZ TECH HUB, ou uso do nome, do '
    'logotipo ou da identidade visual da Plataforma sem autorização.']
log('Termos', '8.1 n e o', 'incluídos: uso enganoso de IA; falsa representação da Plataforma')
append(s, ['8.5. É permitido o uso legítimo de inteligência artificial na criação de materiais profissionais, desde que não viole '
           'direitos nem induza terceiros a erro.'])
log('Termos', '8.5', 'incluído: uso legítimo de IA')

s = sec(T, 9)
replace_item(s, '9.10.', ['9.10. A Plataforma disponibiliza revisão por administrador autorizado das decisões automatizadas e das '
                          'decisões de moderação que sejam contestadas. O pedido é feito pelo botão "Pedir revisão", exibido quando um '
                          'texto ou imagem é recusado, um perfil é ocultado ou uma conta é suspensa, e recebe número de protocolo. A '
                          'resposta informa o motivo da decisão final.'])
log('Termos', '9.10', 'complementado com o canal de contestação implementado')
append(s, ['9.13. Imagens, vídeos ou outros materiais com nudez ou ato sexual de caráter privado divulgados sem autorização serão '
           'indisponibilizados após notificação da pessoa retratada ou de seu representante legal, nos termos do art. 21 do Marco '
           'Civil da Internet, desde que a notificação permita identificar o material. A notificação pode ser feita inclusive por '
           'quem não tem conta, pela página de denúncias do site.',
           '9.14. Conteúdos que exigem retirada imediata, como os que envolvem crianças e adolescentes, nudez ou ato sexual sem '
           'autorização e crimes graves, saem do ar no momento da denúncia, até a revisão humana. Esse procedimento pode deixar de '
           'ser aplicado a denunciantes com histórico comprovado de denúncias falsas. As demais denúncias e as contestações seguem '
           'metas internas de atendimento.',
           '9.15. Cada denúncia recebe número de protocolo, classificação de gravidade e histórico das providências adotadas. As '
           'informações necessárias como prova são preservadas no momento da denúncia. Denúncias comprovadamente falsas podem levar '
           'às medidas do item 9.6.',
           '9.16. Cadastros e perfis que passam pelas verificações automáticas (nome e textos pelo robô de moderação, '
           'maioridade pelo sistema do aparelho e imagens pela análise automática) são liberados sem intervenção humana. O que '
           'for retido fica para análise de um administrador, e a pessoa recebe o motivo no aplicativo e no e-mail cadastrado no '
           'perfil, com a possibilidade de pedir revisão. A liberação automática não representa certificação do profissional nem '
           'dos serviços (item 5.4).'])
log('Termos', '9.16', 'incluído: liberação automática pelo robô e aviso do motivo por e-mail')
log('Termos', '9.13 a 9.15', 'incluídos: conteúdo íntimo (art. 21 do MCI); retirada imediata; protocolo e evidências')

s = sec(T, 10)
append(s, ['10.9. Somente o autor pode editar a própria avaliação, conforme as funcionalidades disponibilizadas. A administração '
           'pode moderar, ocultar ou remover avaliações apenas nas hipóteses previstas nestes Termos ou na legislação, nunca '
           'apenas por serem críticas ao profissional.'])
log('Termos', '10.9', 'incluído: quem altera avaliações')

s = sec(T, 12)
append(s, ['12.7. Golpes, perfis falsos, mensagens que usem o nome da Plataforma e sites falsos podem ser denunciados por qualquer '
           'pessoa, usuária ou não, pela página de denúncias do site, pelo e-mail talentosdopai@gmail.com ou, no aplicativo, pelo '
           'botão Denunciar do perfil.',
           '12.8. Quem for vítima de golpe ao contratar alguém que conheceu pela Plataforma deve: a) se pagou com cartão, pedir o '
           'bloqueio e a contestação da compra ao banco emissor; b) se pagou por Pix, pedir ao próprio banco, o quanto antes, a '
           'devolução pelo Mecanismo Especial de Devolução (MED) do Banco Central, quando aplicável; c) comunicar a fraude ao banco; '
           'd) registrar boletim de ocorrência, o que em Goiás pode ser feito pela Delegacia Virtual; e) denunciar o perfil, para que '
           'seja retirado e os registros sejam preservados para as autoridades. A Plataforma não garante a recuperação dos valores pagos.'])
log('Termos', '12.7 e 12.8', 'incluídos: canal de segurança aberto a não usuários; orientações em caso de golpe')

s = sec(T, 17)
append(s, ['17.9. A contribuição é destinada à XPVAZ TECH HUB, sociedade empresária, e não constitui doação a entidade beneficente '
           'nem gera recibo para dedução no Imposto de Renda.',
           '17.10. Os pedidos relacionados às contribuições são tratados conforme a sua natureza: a) direito de arrependimento, nas '
           'hipóteses em que a lei o assegura; b) pagamento indevido, em duplicidade ou por erro operacional, que será restituído '
           'após a confirmação; c) cobrança não autorizada ou fraude, com prioridade e preservação das informações; d) demais pedidos '
           'de restituição, analisados caso a caso. Contribuições pela App Store ou pelo Google Play também podem ser contestadas '
           'pelos procedimentos dessas lojas, sem prejuízo do atendimento pela XPVAZ TECH HUB pelos canais oficiais.'])
log('Termos', '17.9 e 17.10', 'incluídos: natureza da contribuição; tratamento diferenciado de reembolsos e contestações')

s = sec(T, 22)
append(s, ['22.6. O uso do assistente virtual depende de autorização específica, pedida antes da primeira conversa. O usuário pode '
           'pedir, a qualquer momento, atendimento por um administrador.'])
log('Termos', '22.6', 'incluído: consentimento antes do assistente e atendimento humano')

# Cláusulas que limitam direitos, exibidas em destaque (art. 54, § 4º, do CDC)
HIGHLIGHT_T = {5, 9, 11, 14, 17, 24}

# ---------------- Política de Privacidade ----------------
p_header, P = parse(SRC / 'fonte-privacidade-2026-12.2.txt', 24)
s = sec(P, 4)
insert_after(s, '4.1.', [])  # mantém
i = next(k for k, p in enumerate(s['body']) if p.startswith('Finalidades: segurança, funcionamento técnico'))
s['body'].insert(i + 1, 'Registros de acesso à aplicação: o aplicativo registra o endereço IP, a data e a hora (com fuso horário) de '
                        'cada uso, e não apenas do login, como exige o art. 15 do Marco Civil da Internet. Esses registros não ficam '
                        'disponíveis a profissionais, usuários ou administradores auxiliares; só o administrador geral os consulta, com '
                        'motivo registrado, e são apagados automaticamente após 6 meses, salvo preservação por ordem judicial ou '
                        'requisição legal.')
i = next(k for k, p in enumerate(s['body']) if p.startswith('Finalidades: criação, autenticação'))
s['body'].insert(i + 1, 'Aferição de idade: faixa etária informada pelo sistema do aparelho (Apple ou Google), quando disponível, e a '
                        'origem desse sinal. O aplicativo não coleta documento, selfie ou dado biométrico para essa finalidade.')
log('Política', '4.1 e 4.7', 'incluídos: dados do sinal de idade; registros de acesso efetivamente implementados')

s = sec(P, 7)
append(s, ['7.9. Participar do Talentos do Pai não representa declaração de fé, religião ou vínculo com organização religiosa. A '
           'Plataforma não exige tais informações como condição de acesso, nem utiliza dados pessoais para inferir, classificar ou '
           'discriminar usuários em razão de suas convicções religiosas.'])
log('Política', '7.9', 'incluído: participação não equivale a declarar crença (texto da instrução 2026-12.3)')

s = sec(P, 8)
append(s, ['8.10. WhatsApp, telefone e e-mail dos profissionais são entregues por consulta individual, com limite de perfis por hora, '
           'para dificultar a cópia automatizada da base.'])
log('Política', '8.10', 'incluído: proteção contra raspagem implementada')

s = sec(P, 10)
replace_item(s, '10.5.', ['10.5. As informações específicas relativas aos países de destino, agentes envolvidos, categorias de dados, '
                          'finalidades, mecanismos de transferência e garantias adotadas serão disponibilizadas na página '
                          '"Transferências internacionais" do site, conforme a Resolução CD/ANPD nº 19/2024, depois de confirmadas nos '
                          'contratos de cada fornecedor. Enquanto essa confirmação não for concluída, o titular pode solicitá-las pelo '
                          'e-mail talentosdopai@gmail.com.'])
log('Política', '10.5', 'ajustado: sem publicar países não confirmados (pendência F)')

s = sec(P, 12)
replace_item(s, '12.5.', ['12.5. A Plataforma disponibiliza revisão por administrador autorizado das decisões automatizadas de bloqueio '
                          'que sejam contestadas, pelo botão "Pedir revisão" exibido junto da decisão, com número de protocolo.'])
log('Política', '12.5', 'complementado com o canal de revisão implementado')

s = sec(P, 14)
replace_item(s, '14.3.', ['14.3. Os seguintes critérios serão observados:',
                          'Cadastro e perfil profissional: enquanto a conta permanecer ativa e durante o período necessário ao processamento de seu encerramento.',
                          'Registros legais de acesso à aplicação: seis meses, com exclusão automática, nas hipóteses previstas no artigo 15 do Marco Civil da Internet, ressalvadas determinações legais de preservação por período distinto.',
                          'Histórico detalhado de visitas e interações: seis meses, com exclusão automática.',
                          'Estatísticas anonimizadas: pelo período necessário às finalidades operacionais, desde que não permitam a identificação dos titulares por meios razoáveis.',
                          'Convites: durante seu período de validade e pelo prazo adicional estritamente necessário à administração do acesso e prevenção de fraudes.',
                          'Atendimento e conversas com o assistente virtual: durante o período necessário à solução das solicitações, observadas as condições contratuais dos fornecedores e a tabela interna de retenção, em definição.',
                          'Registros administrativos e de denúncias: durante o período necessário à auditoria, segurança, apuração de irregularidades e cumprimento de obrigações legais.',
                          'Aceites contratuais: durante o período necessário à comprovação da relação jurídica e ao exercício regular de direitos, preservadas as versões aceitas.',
                          'Registros de incidentes de segurança: pelo prazo mínimo regulamentar aplicável, inclusive cinco anos, quando exigido pela regulamentação da ANPD.',
                          'Informações fiscais e financeiras: durante os prazos exigidos pela legislação tributária e demais normas aplicáveis.',
                          'Cópias de segurança: conforme ciclos técnicos de retenção e substituição, mantidas sob controles adequados de segurança.'])
log('Política', '14.3', 'prazos implementados informados (acessos e visitas: 6 meses); demais mantidos como critério')

s = sec(P, 19)
replace_item(s, '19.3.', ['19.3. Serão adotadas medidas de prevenção ao acesso irregular de menores, incluindo mecanismos de aferição de '
                          'idade adequados aos riscos e às obrigações regulamentares aplicáveis. Na presente versão, o aplicativo '
                          'consulta o sinal de faixa etária do sistema do aparelho (Apple e Google), além da declaração no cadastro. '
                          'Sem a confirmação da maioridade pelo sistema, um administrador confere o cadastro antes de liberar a entrada.'])
log('Política', '19.3', 'complementado com o mecanismo implementado')

HIGHLIGHT_P = set()

# 2026-12.4: atendimento só virtual — sai o endereço físico, fica o canal on-line
ATENDE = 'Atendimento: exclusivamente on-line, pelo aplicativo (Conta › Fale conosco) e pelo e-mail talentosdopai@gmail.com.'
def sem_endereco(linhas):
    return [ATENDE if l.startswith('Endereço: Avenida Portugal') else l for l in linhas]
t_header = sem_endereco(t_header); p_header = sem_endereco(p_header)
for _s in T + P:
    _s['body'] = sem_endereco(_s['body'])
log('Termos e Política', 'cabeçalho e contato', 'endereço físico substituído por atendimento exclusivamente on-line (2026-12.4)')


def emit(sections, highlight):
    return [{'title': s['title'], 'body': s['body'], **({'highlight': True} if s['n'] in highlight else {})} for s in sections]


terms = emit(T, HIGHLIGHT_T)
privacy = emit(P, HIGHLIGHT_P)
t_header = [h for h in t_header if not h.startswith('TERMOS DE USO') and not h.startswith('Versão') and not h.startswith('Última')]
p_header = [h for h in p_header if not h.startswith('POLÍTICA DE PRIVACIDADE') and not h.startswith('Versão') and not h.startswith('Última')]


def digest(header, sections):
    txt = '\n'.join(header + [x for s in sections for x in [s['title'], *s['body']]])
    return hashlib.sha256(txt.encode('utf-8')).hexdigest()


out = f"""// ARQUIVO GERADO por scripts/montar-textos-legais.py — não edite à mão.
// Base: versão consolidada 2026-12.2 (docs/legal/fonte-*.txt) + ajustes aprovados da 2026-12.3 e 2026-12.4
// (lista em docs/legal/alteracoes-2026-12.4.md). Minuta pendente de validação profissional.

export type LegalSection = {{ title: string; body: string[]; highlight?: boolean }};

export const LEGAL_VERSION = {json.dumps(VERSION)};
export const LEGAL_UPDATED = {json.dumps(UPDATED)};
export const TERMS_HEADER: string[] = {json.dumps(t_header, ensure_ascii=False, indent=2)};
export const TERMS_SECTIONS: LegalSection[] = {json.dumps(terms, ensure_ascii=False, indent=2)};
export const PRIVACY_HEADER: string[] = {json.dumps(p_header, ensure_ascii=False, indent=2)};
export const PRIVACY_SECTIONS: LegalSection[] = {json.dumps(privacy, ensure_ascii=False, indent=2)};
/** SHA-256 do texto exato, gravado junto de cada aceite (prova de qual texto foi aceito). */
export const TERMS_HASH = {json.dumps(digest(t_header, terms))};
export const PRIVACY_HASH = {json.dumps(digest(p_header, privacy))};
"""
(ROOT / 'src' / 'lib' / 'legalTexts.ts').write_text(out, encoding='utf-8')

md = ['# Alterações da versão 2026-12.4 sobre a 2026-12.2', '',
      'Base integral: versão consolidada 2026-12.2. Nenhuma cláusula foi retirada. Ajustes:', '',
      '| Documento | Item | Alteração |', '| --- | --- | --- |']
md += [f'| {d} | {i} | {w} |' for d, i, w in changes]
md += ['', 'Cláusulas exibidas em destaque na tela de aceite (art. 54, § 4º, do CDC): Termos, itens '
       + ', '.join(str(n) for n in sorted(HIGHLIGHT_T)) + '.', '',
       f'SHA-256 dos Termos: `{digest(t_header, terms)}`', '', f'SHA-256 da Política: `{digest(p_header, privacy)}`', '']
(SRC / 'alteracoes-2026-12.4.md').write_text('\n'.join(md), encoding='utf-8')
print('Termos:', len(terms), 'seções; Política:', len(privacy), 'seções;', len(changes), 'ajustes')
