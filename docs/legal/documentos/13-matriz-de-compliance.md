*Talentos do Pai · XPVAZ TECH HUB · Versão 2026-12.3 · Minuta pendente de validação profissional.*

# Matriz de Compliance Legal e Técnico

Classificação da instrução 2026-12.3: **A** obrigação legal · **B** exigência Apple/Google · **C** obrigação assumida nos Termos · **D** boa prática · **E** decisão comercial · **F** pendência de confirmação técnica · **G** pendência de validação jurídica ou contábil.

Situação: **IT** implementado e testado · **INT** implementado, não testado no ambiente real · **P** parcial · **NI** não implementado · **FOR** depende de fornecedor · **COM** decisão comercial · **CONT** contador · **ADV** advogado.

| # | Requisito | Base | Classe | Situação | Evidência |
| --- | --- | --- | --- | --- | --- |
| 1 | Registros de acesso (IP, data, hora) por 6 meses, não só no login | Marco Civil, art. 15 | A | IT | `access_logs`, `log_access`, `useAccessLog`; teste 06 §1 |
| 2 | Registros imutáveis, sem acesso de usuários, consulta motivada, preservação legal | Marco Civil, arts. 13 a 15 | A/D | IT | gatilho `access_logs_guard`, `admin_access_logs`, `set_access_hold`; teste 06 §1 |
| 3 | Exclusão automática dos registros após 6 meses | Marco Civil, art. 15; LGPD, art. 16 | A | IT (função) / F (pg_cron no projeto real) | `purge_access_logs`; agenda diária se o pg_cron estiver ligado |
| 4 | Aferição de idade além da autodeclaração | Lei 15.211/2025; Decreto 12.880/2026 | A | INT | `expo-age-range` (Apple Declared Age Range, Google Play Age Signals), `record_age_check`; teste 06 §2 no banco; teste no aparelho pendente (F) |
| 5 | Classificação etária 18+ na App Store e no Google Play | Apple (Brasil, 24/02/2026); Google Play | B | NI | Configurar no questionário das lojas (E/F) |
| 6 | Canal de denúncias com protocolo, gravidade e histórico | STF, Temas 987 e 533 | A/C | IT | `submit_report`, `report_actions`; teste 06 §4; demo |
| 7 | Retirada imediata de conteúdo grave até revisão humana | STF, Tema 987; ECA Digital | A | IT | ocultação preventiva em `open_report`; teste 06 §4 |
| 8 | Denúncia por quem não tem conta, incluindo conteúdo íntimo | Marco Civil, art. 21 | A | INT | `public_report`; site `/denuncias` (requer chaves em `site/config.js`) |
| 9 | Preservação de evidências | Marco Civil; CPC | D | IT | `reports.evidence` |
| 10 | Controle de denúncias falsas | Termos 9.15 | C | IT | `dismiss_fraud`; bloqueio da ocultação automática após 2 falsas |
| 11 | Revisão humana de decisões automatizadas | LGPD, art. 20 | A | IT | `appeals`, tela Pedir revisão; teste 06 §5 |
| 12 | Segundo fator obrigatório para administradores | LGPD, art. 46; boa prática | D | IT | `mfa_ok` sem exceção; teste 03; app e painel web |
| 13 | Contatos dos profissionais protegidos contra raspagem | LGPD, art. 46; Termos 8.2 | D | IT | privilégio de coluna + `professional_contacts` com limite; teste 06 §3 |
| 14 | Aceite com caixas separadas, sem marcação prévia | CDC, arts. 46 e 54; LGPD, art. 8º | A | IT | `AcceptBoxes`; demo |
| 15 | Registro do aceite com versão, hash, data e histórico | MP 2.200-2/2001; CC | D | IT | `legal_acceptances` (imutável), SHA-256; teste 06 §6 |
| 16 | Cláusulas restritivas em destaque | CDC, art. 54, § 4º | A | IT | itens 5, 9, 11, 14, 17 e 24 destacados no app e no site |
| 17 | Novo aceite só após validação | Dossiê, item 28 | C | IT | `REQUIRE_NEW_ACCEPT = false` |
| 18 | Revogação de consentimento opcional | LGPD, art. 8º, § 5º | A | IT | Conta › Preferências; `consent_events` |
| 19 | Consentimento antes do assistente de IA e aviso de IA | Apple 5.1.2; LGPD | B/A | IT | Fale conosco (Documento 06) |
| 20 | Aviso "Contrate com segurança" antes do contato | Termos 12 | C | IT | perfil do profissional (demo) |
| 21 | Orientações em caso de golpe (MED, B.O.) | Termos 12.8 | C | IT | app Segurança; site `/seguranca` |
| 22 | Publicidade por profissão (OAB) | Provimento CFOAB 205/2021 | A | IT | `ad_rules`, gatilho no perfil; teste 06 §7 |
| 23 | Matriz por conselho de saúde e demais | normas de cada conselho | G | P | estrutura pronta; regras a validar (ADV) |
| 24 | Semeie: voluntário, sem vantagem, beneficiária identificada | CDC; Apple 3.1.1 | A/B | IT | texto do Documento 05 no app e no site |
| 25 | Semeie: enquadramento fiscal | LC 123/2006; LC 116/2003; ITCD-GO | G | NI | CONT |
| 26 | Reembolsos diferenciados (arrependimento, duplicidade, fraude) | CDC, art. 49 | A | P | Termos 17.10; procedimento interno a definir (D) |
| 27 | Pix no iPhone por link externo | Apple Brasil (18/06/2026) | E | NI | decisão comercial; não implementado |
| 28 | Profissional Fundador: início da contagem | Termos 16 | G | P | texto e regulamento; data a confirmar (COM/ADV) |
| 29 | Transferência internacional: inventário e cláusulas-padrão | LGPD, arts. 33 a 36; Res. ANPD 19/2024 | A | P | página e inventário publicados como "em confirmação" (FOR) |
| 30 | Uso de dados por fornecedores de IA para treino | LGPD | F | NI | não declarado até confirmação documental |
| 31 | Exclusão de conta no app e fora dele | Apple 5.1.1(v); Google Play | B | IT (versões anteriores) | Conta › Pedir exclusão; site `/excluir-conta` |
| 32 | Teste integral da exclusão no ambiente real | LGPD, art. 18 | F | NI | executar após publicar o banco |
| 33 | Tabela de retenção completa | LGPD, arts. 15 e 16 | D | P | `12-retencao-e-exclusao.md` |
| 34 | Página de cookies | LGPD | D | IT | site `/cookies` (site sem cookies; Google Fonts informado) |
| 35 | Central jurídica e versões anteriores | Termos 26 | D | IT | site `/legal`, `/legal/versoes/2026-12/` |
| 36 | Encarregado de dados formalmente nomeado | LGPD, art. 41; Res. ANPD 18/2024 | A | NI | ADV (termo de nomeação) |
| 37 | Inventário de tratamentos (ROPA), LIA e RIPD | LGPD, arts. 37, 10 e 38 | A/D | NI | ADV |
| 38 | Razão social, CNAEs e regime tributário confirmados | — | G | NI | CONT |
| 39 | Restauração de backup testada | boa prática | F | NI | executar no projeto real |
| 40 | Rótulos de privacidade das lojas atualizados (IP, idade, denúncias) | Apple; Google Data Safety | B | NI | atualizar no envio (F) |
