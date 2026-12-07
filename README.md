# Talentos do Pai — MVP

App iOS/Android que conecta pessoas a profissionais de confiança, com valores cristãos. Aberto ao público: a pessoa entra com o celular, diz o nome e o administrador aprova. Mantido pela XPVAZ TECH HUB (CNPJ 53.675.210/0001-46).

## O que tem no MVP

| Parte | Onde | O que faz |
|---|---|---|
| App | `src/app` | Login por celular (código SMS), entrada só com o nome ("Quero fazer parte!") ou por convite, aceite dos Termos com versão, busca com categorias e filtros, perfil com até 3 banners, WhatsApp, avaliações, favoritos, denúncia e bloqueio |
| Meu perfil | `src/app/(tabs)/meu-perfil.tsx`, `src/lib/cep.ts` | Cadastro em 3 passos, endereço pelo CEP (ViaCEP) ou CEP pela rua, complemento, mapa automático, desconto para quem vem do app (selo "% OFF"), relatório de visitas |
| Semeie | `src/app/(tabs)/semeie.tsx`, `site/semeie` | Contribuição voluntária: compra da loja (Apple 3.1.1 / Google Play Billing) no app instalado; Pix copia e cola no navegador e no site (`PIX_IN_APP` em `constants.ts`) |
| Bíblia | `src/app/(tabs)/biblia.tsx` | Abre o Palavras do Pai quando o link é configurado (Admin › Configurações); sem link, Bíblia e planos de estudo do próprio app |
| Papéis | `supabase/schema.sql` | **Administrador geral** (tudo; nomeia auxiliares e marca as permissões), **Administrador auxiliar** (aprovar, moderar, excluir, enviar avisos, responder mensagens, ver celulares — cada uma ligada pelo geral), **Membro** e **Convidado** |
| Robô de moderação | `src/lib/moderation.ts`, `supabase/schema.sql`, `supabase/functions/moderar-imagem` | Barra palavrões (mesmo disfarçados: p.u.t.a, p1nt0), CPF, cartão e conta bancária; manda termos duvidosos para revisão; imagens passam pelo Google Cloud Vision e só aparecem depois de liberadas |
| Assistente 24h | `src/app/fale-conosco.tsx`, `src/lib/assistant.ts`, `supabase/functions/atendente` | Tira dúvidas com o Claude (Anthropic), com consentimento antes do primeiro uso; sem a chave, responde pelas perguntas frequentes; casos sérios vão para a equipe |
| Segurança | `supabase/schema.sql` | Regras de acesso no banco, celular mascarado para quem não tem permissão, auditoria imutável, segundo fator (TOTP) para administradores, alerta de acesso anormal, registros por 6 meses |
| Avisos | `src/app/novo-aviso.tsx`, `supabase/functions/enviar-aviso` | Para administradores, membros e/ou convidados, com notificação no celular |
| Site | `site/` | Página inicial, convite clicável no WhatsApp, Sobre nós, Semeie (Pix), Termos, Privacidade, Excluir conta (exigência do Google), rodapé com redes e selo HTTPS |
| Painel web | `admin/index.html` | Aprovar pessoas e perfis, denúncias e pedidos, pelo computador |
| Backup | `.github/workflows/backup-semanal.yml` | Banco e fotos toda semana, criptografado com AES-256 |
| Verificação de segurança | `.github/workflows/seguranca.yml`, `.github/dependabot.yml` | CodeQL, npm audit e atualizações de bibliotecas |

Documentos: `docs/termos-de-uso.md`, `docs/politica-de-privacidade.md` (gerados de `src/lib/legal.ts` com `node --experimental-strip-types scripts/gerar-paginas-legais.mjs`), `docs/plano-de-incidentes.md`, `docs/guia-administradores-auxiliares.md`, `docs/backup.md`.

## Versão 2026-12.3 (adequação jurídica) — antes de publicar
1. **Backup:** no Supabase, faça um backup do banco (Database › Backups) antes de rodar o `schema.sql` novo. O script só acrescenta; não apaga dados.
2. Rode `supabase/schema.sql` no SQL Editor. Em **Database › Extensions**, ligue o `pg_cron` (limpeza diária dos registros de acesso) e rode o schema de novo.
3. **Segundo fator obrigatório:** cada administrador ativa o código do autenticador no app (Admin › Configurações › Segurança) antes de administrar.
4. **Denúncias pelo site:** preencha `supabaseUrl` e `supabaseAnonKey` em `site/config.js`.
5. **Textos jurídicos:** são minuta (pendente de advogado). Para mudar, edite `docs/legal/fonte-*.txt` ou `scripts/montar-textos-legais.py`, rode `python3 scripts/montar-textos-legais.py` e `node --experimental-strip-types scripts/gerar-paginas-legais.mjs`. Só ligue `REQUIRE_NEW_ACCEPT` (`src/lib/legal.ts`) depois da validação.
6. **Aviso por e-mail do robô:** crie conta em resend.com, publique `npx supabase functions deploy avisar-robo --no-verify-jwt`, grave os segredos `RESEND_API_KEY`, `AVISO_REMETENTE` e `AVISO_SEGREDO` e crie o Database Webhook (tabela `robot_notices`, INSERT, função avisar-robo, cabeçalho `x-aviso-segredo`).
7. Documentos 01 a 14 do dossiê: `docs/legal/documentos/`.

## Passo a passo para colocar no ar

### 1. Supabase (banco, login e fotos)
1. Crie uma conta em supabase.com e um projeto (região São Paulo).
2. Abra **SQL Editor**, cole todo o conteúdo de `supabase/schema.sql` e clique em **Run**. Pode rodar de novo a cada versão: ele atualiza sem apagar dados.
3. Em **Authentication → Sign In / Providers → Phone**, ative o login por telefone e configure o provedor de SMS (ex.: Twilio).
4. Em **Authentication → Multi-Factor**, deixe o **TOTP** ligado (segundo fator dos administradores).
5. Em **Project Settings → API**, copie a **Project URL** e a chave **anon public**.

### 2. Configurar o app
```bash
cp .env.example .env      # cole a URL e a chave anon no arquivo .env
npm install
```

### 3. Criar a comunidade e virar administrador geral
No SQL Editor:
```sql
insert into churches (name, city, code, is_default) values ('Talentos do Pai', 'Goiânia', 'TALENTOS', true);
-- data-limite para ser "Profissional fundador" (opcional; ganha meses grátis se um dia houver cobrança)
update platform_settings set founder_deadline = '2027-06-30';
```
Entre no app com seu celular, toque em **Quero fazer parte!** e depois rode (com seu número, só dígitos, com 55):
```sql
update members set role = 'super_admin', status = 'approved' where phone = '5562999999999';
```

### 4. Funções do servidor
```bash
npx supabase login
npx supabase link --project-ref SEU_PROJETO
npx supabase functions deploy enviar-aviso      # notificações dos avisos
npx supabase functions deploy moderar-imagem    # robô das imagens
npx supabase functions deploy atendente         # assistente 24h
npx supabase secrets set GOOGLE_VISION_KEY=...  # Google Cloud › APIs › Cloud Vision API › Credenciais
npx supabase secrets set ANTHROPIC_API_KEY=...  # console.anthropic.com › API Keys
```
Sem as chaves, o app continua funcionando: as imagens ficam na fila do administrador e o assistente responde pelas perguntas frequentes.

### 5. Site (Netlify)
1. Arraste a pasta `site/` para netlify.com › Deploy manually. Ele dá um endereço como `https://talentosdopai.netlify.app`.
2. Coloque esse endereço em `SITE_URL` (`src/lib/constants.ts`).
3. Preencha as redes em `site/config.js` e, no app, em Admin › Configurações.
4. Quando o app for aprovado, coloque os links das lojas em `site/config.js` e em `src/lib/constants.ts` e arraste a pasta de novo.

### 6. Semeie (contribuição)
1. App Store Connect › Compras dentro do app: crie 4 itens **Consumíveis** `oferta_10`, `oferta_25`, `oferta_50`, `oferta_100`. Google Play Console › Produtos no app: os mesmos códigos.
2. Assine o contrato de "Apps pagos" na Apple e entre no Programa para Pequenas Empresas.
3. O Pix dentro do app vem desligado no iPhone e no Android (`PIX_IN_APP` em `src/lib/constants.ts`). O Pix continua em `site/semeie`.

### 7. Publicar
Siga o guia "Publicar na App Store e no Google Play" (projeto no Claude). Resumo:
```bash
npx eas-cli@latest build --profile production --platform ios
npx eas-cli@latest submit --platform ios
npx eas-cli@latest build --profile production --platform android
```

## Regras das lojas já atendidas
- Exclusão da conta dentro do app (Conta › Pedir exclusão) e fora dele (`site/excluir-conta`).
- Conteúdo de usuários (Apple 1.2): robô que filtra textos e imagens, denúncia, bloqueio e contato publicado.
- Dados enviados a IA de terceiros (Apple 5.1.2): consentimento explícito antes de usar o assistente.
- Contribuição ao desenvolvedor pela compra da loja (Apple 3.1.1).
- Login só por celular (não exige "Entrar com Apple").
- Política de privacidade e Termos no app e no site; aceite com versão.

## Testes do banco de dados
```bash
createdb teste
psql -d teste -f supabase/tests/00_stubs_supabase.sql
psql -d teste -f supabase/schema.sql
for f in supabase/tests/0[1-5]*.sql; do psql -d teste -f $f; done
```
Cobrem: entrada só com o nome, aceite dos Termos, permissões de cada auxiliar, celular mascarado, auditoria imutável, segundo fator, robô de textos e imagens, convites, avisos, avaliações, mensagens, leitura e contribuições.

## Modo demonstração (sem servidor)
```bash
EXPO_PUBLIC_DEMO=1 npx expo start --web
```
Qualquer celular e qualquer código de 6 números entram. "Quero fazer parte!" entra como administrador geral; o convite **AMIGO2026** entra como convidado. O CEP 74150-020 preenche o endereço mesmo sem internet.

## Comandos úteis
```bash
npx expo start          # rodar em desenvolvimento
npx tsc --noEmit        # checar tipos
```
