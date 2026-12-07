# Talentos do Pai — Publicar na App Store e no Google Play (passo a passo para leigos)

Use sempre o zip mais recente do app (hoje: **talentos-do-pai-v13.zip**). Faça na ordem e marque cada item quando terminar.
Você **não precisa de Mac, Xcode nem Icon Composer**: o app é gerado na nuvem (Expo/EAS), que já usa o Xcode e o SDK do iOS exigidos pela Apple. Não use versões beta do Xcode para enviar à loja.

---

## PARTE A — Contas (comece hoje: algumas levam dias)

### A1. Número D-U-N-S da empresa (grátis)
1. Acesse developer.apple.com/enroll/duns-lookup e procure a XPVAZ TECH HUB, com os dados exatamente como no cartão CNPJ.
2. Se não existir, peça em "Submit your information". Chega por e-mail em até 2 semanas.

### A2. Conta Apple Developer (US$ 99/ano) — use a conta que você já tem
- Se a sua conta atual é **pessoa física**, a loja mostra "Silvano Vaz" como vendedor. Para aparecer **XPVAZ TECH HUB**, peça à Apple a **conversão para organização** (developer.apple.com › Contact us › Membership and Account), com o D-U-N-S. Não precisa pagar de novo.
- Só crie outra conta se a atual for de outra pessoa ou empresa.

### A3. Conta Google Play (US$ 25, uma vez)
1. play.google.com/console › entre com uma conta Google da empresa › **Organização** › CNPJ, endereço, telefone › pague.
2. Conta de organização **não** precisa do teste fechado com 12 pessoas por 14 dias (exigido só para conta pessoal criada depois de 13/11/2023).

### A4. Conta Expo (grátis)
expo.dev › Sign up com o e-mail da empresa.

### A5. Outras contas (para os robôs; podem ficar para depois)
- **Google Cloud** (robô das imagens): console.cloud.google.com › novo projeto › ative a **Cloud Vision API** › Credenciais › Criar chave de API. As primeiras 1.000 imagens por mês costumam ser grátis; confira o preço no site.
- **Anthropic** (assistente 24h): console.anthropic.com › API Keys › Create key. Coloque um limite de gasto mensal (ex.: US$ 10).

---

## PARTE B — Banco de dados e login por SMS

### B1. Supabase
1. supabase.com › New project › nome **talentos-do-pai** › senha forte (anote) › Region **South America (São Paulo)**.
2. **SQL Editor** › New query › cole todo o arquivo `supabase/schema.sql` › **Run** › "Success".
3. **Authentication › Multi-Factor** › deixe **TOTP** ligado (segundo código dos administradores).
4. **Project Settings › API**: anote a **Project URL** e a chave **anon public**.
5. Em **Settings › Account › Security**, ligue a verificação em duas etapas da **sua** conta do Supabase. Faça o mesmo no GitHub, na Apple e no Google.

### B2. Twilio (SMS do código)
1. twilio.com › Sign up › compre um número com SMS ou crie um Messaging Service.
2. Anote Account SID, Auth Token e Messaging Service SID.
3. Supabase › **Authentication › Sign In / Providers › Phone** › Twilio › cole os dados › Save.

### B3. Números de teste (para você e para a Apple e o Google)
Authentication › Phone › **Test phone numbers**: `5562900000000=123456`.

### B4. Criar a comunidade e virar administrador geral
1. SQL Editor:
   ```
   insert into churches (name, city, code, is_default) values ('Talentos do Pai', 'Goiânia', 'TALENTOS', true);
   update platform_settings set founder_deadline = '2027-06-30';
   ```
   (a data-limite de "Profissional fundador" pode mudar; é quem ganha meses grátis se um dia houver cobrança)
2. Abra o app (TestFlight ou teste interno), entre com o **seu** celular e toque em **Quero fazer parte!**.
3. SQL Editor (com o seu número, só dígitos, com 55):
   `update members set role = 'super_admin', status = 'approved' where phone = '55629XXXXXXXX';`
4. Conta do revisor: entre no app com `62 90000-0000` / `123456`, toque em **Quero fazer parte!** com o nome "Revisor Apple" e rode:
   `update members set role = 'assistant', status = 'approved', perm_approve = true, perm_moderate = true, perm_feedback = true, can_message = true where phone = '5562900000000';`
   Assim o revisor vê a busca, o perfil e a Administração, mas não consegue excluir ninguém.
5. Cadastre 3 ou 4 perfis reais de exemplo (com foto) para o app não aparecer vazio na revisão.

### B5. Funções do servidor e segredos (no Terminal, dentro da pasta do app)
```
npx supabase login
npx supabase link --project-ref SEU-PROJETO
npx supabase functions deploy enviar-aviso
npx supabase functions deploy moderar-imagem
npx supabase functions deploy atendente
npx supabase secrets set GOOGLE_VISION_KEY=SUA-CHAVE-DO-GOOGLE
npx supabase secrets set ANTHROPIC_API_KEY=SUA-CHAVE-DA-ANTHROPIC
```
Sem as chaves o app funciona: as imagens esperam você liberar em Admin › Robô, e o assistente responde pelas perguntas frequentes.

### B6. Backup semanal criptografado
GitHub › seu repositório › Settings › Secrets › Actions: `SUPABASE_DB_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` e **`BACKUP_PASSWORD`** (senha forte; guarde num cofre: sem ela o backup não abre). Detalhes em `docs/backup.md`.

---

## PARTE C — Preparar o app no computador

### C1. Arquivo .env
Na pasta do app, abra `.env` no Bloco de Notas, apague `EXPO_PUBLIC_DEMO=1` e deixe:
```
EXPO_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=SUA-CHAVE-ANON
```

### C2. Site (antes de enviar: a Apple e o Google conferem os links)
1. netlify.com › Deploy manually › arraste a pasta **site**. Anote o endereço (ex.: talentosdopai.netlify.app).
2. Se o endereço for outro, troque `SITE_URL` em `src/lib/constants.ts`.
3. Confira que abrem: `/privacidade/`, `/termos/`, `/excluir-conta/`, `/sobre/`, `/semeie/`.

### C3. Terminal
```
npm install
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_URL --value https://SEU-PROJETO.supabase.co --environment production --visibility plaintext
npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value SUA-CHAVE-ANON --environment production --visibility plaintext
```

---

## PARTE D — iPhone (App Store)

### D1. Criar o app no App Store Connect
appstoreconnect.apple.com › Apps › **+** › Novo app › iOS › Nome **Talentos do Pai** › Português (Brasil) › ID do pacote **br.com.xpvaz.talentosdopai** › SKU talentosdopai.

### D2. Contribuições (Semeie) — compras dentro do app
1. **Negócios (Business) › Contratos**: assine "Apps pagos", cadastre conta bancária e dados fiscais.
2. Inscreva-se no **App Store Small Business Program** (comissão de 15%).
3. Seu app › **Compras dentro do app** › crie 4 itens **Consumíveis**:
   | ID do produto | Nome | Preço |
   |---|---|---|
   | oferta_10 | Semeie R$ 10 | o mais próximo de R$ 9,90 |
   | oferta_25 | Semeie R$ 25 | o mais próximo de R$ 24,90 |
   | oferta_50 | Semeie R$ 50 | o mais próximo de R$ 49,90 |
   | oferta_100 | Semeie R$ 100 | o mais próximo de R$ 99,90 |
   Descrição de cada: "Contribuição voluntária para manter o Talentos do Pai. Não libera nenhum recurso." Adicione um print da tela Semeie em cada item.

### D3. Gerar e enviar
```
npx eas-cli@latest build --platform ios --profile production
npx eas-cli@latest submit --platform ios
```
Entre com o Apple ID da conta Developer e responda **Y** para criar os certificados. Em 30 a 60 minutos o build aparece em **TestFlight**.

### D4. Testar no seu iPhone (TestFlight)
Instale o app **TestFlight** no iPhone › aceite o convite › instale o Talentos do Pai. Teste a lista do item D6 antes de mandar para revisão.

### D5. Ficha da loja
1. **Informações do app**: categoria **Negócios**; secundária **Estilo de vida**.
2. **Classificação etária**: responda o questionário marcando **conteúdo gerado pelos usuários** e **contato entre usuários**; o app exige 18 anos nos Termos, então escolha a faixa **18+**.
3. **Privacidade do app** (todos: "Funcionalidade do app", vinculado à pessoa, **sem rastreamento**):
   - Informações de contato: nome, telefone, e-mail, endereço (opcional do profissional).
   - Conteúdo do usuário: fotos, avaliações, mensagens ao atendimento.
   - Identificadores: ID do usuário.
   - Dados de uso: interação com o produto (visitas aos perfis, para o relatório do profissional e segurança).
   - Compras: histórico de compras (Semeie).
   - Cole o link `https://SEU-SITE/privacidade/`.
4. **URL de suporte**: `https://SEU-SITE/sobre/`; **URL de marketing**: o site.
5. **Versão 1.0**: textos e prints (1320 × 2868, mostrando o app em uso: busca, perfil, Meu perfil, Semeie, Avisos). Não use a tela de login como print principal.
6. **Build**: escolha o build enviado. Em **Compras dentro do app**, selecione os 4 itens do Semeie para revisar junto.

### D6. Informações para a revisão (copie e cole)
- Login necessário: usuário `62 90000-0000`, código `123456`.
- Notas:
  > Login por SMS. Use o número de teste acima; ele já está aprovado e tem acesso à aba Admin (sem poder excluir usuários).
  > O app é um diretório de profissionais. Conteúdo dos usuários (perfis, fotos, avaliações) é filtrado antes da publicação: um robô bloqueia palavrões e dados pessoais, imagens passam por análise automática e um administrador aprova cada perfil (Admin › Perfis e Admin › Robô). Qualquer perfil pode ser denunciado ou bloqueado no fim da página do profissional. Contato: talentosdopai@gmail.com.
  > Exclusão de conta: Conta › Pedir exclusão da conta (atendida em até 15 dias); também em https://SEU-SITE/excluir-conta/.
  > Contribuição voluntária ao desenvolvedor: aba Semeie, com compras consumíveis da App Store (diretriz 3.1.1). Não libera nenhum recurso.
  > O assistente virtual (Conta › Fale conosco) usa IA de terceiros (Anthropic) e pede permissão explícita antes do primeiro uso (diretriz 5.1.2).

### D7. Enviar para revisão
**Adicionar para revisão › Enviar**. Resposta em 1 a 3 dias por e-mail. Se recusarem, copie a mensagem da Apple e me mande.

---

## PARTE E — Android (Google Play)

### E1. Gerar
```
npx eas-cli@latest build --platform android --profile production
```
Responda **Y** para criar a chave de assinatura. Baixe o arquivo **.aab** pelo link. O Expo já gera com a versão-alvo exigida (Android 16 / API 36 ou mais nova); se o Play Console reclamar da versão-alvo, me avise.

### E2. Criar o app
Play Console › Criar app › Talentos do Pai › Português (Brasil) › App › Gratuito.

### E3. "Configurar o app"
1. **Política de privacidade**: `https://SEU-SITE/privacidade/`.
2. **Acesso ao app**: restrito › `62 90000-0000` / `123456` e o mesmo texto das notas da Apple.
3. **Anúncios**: não contém.
4. **Classificação do conteúdo**: responda o questionário (usuários interagem; conteúdo gerado por usuários com moderação).
5. **Público-alvo**: 18 anos ou mais.
6. **Segurança dos dados**: os mesmos dados da Apple; criptografado em trânsito; o usuário pode pedir exclusão. **Link de exclusão de conta**: `https://SEU-SITE/excluir-conta/` (obrigatório).
7. **Ficha da loja**: textos, ícone 512 × 512, destaque 1024 × 500 e prints.
8. **Produtos no app**: os mesmos códigos `oferta_10`, `oferta_25`, `oferta_50`, `oferta_100` (precisa do perfil de pagamentos).

### E4. Enviar
Teste interno (arraste o .aab) › teste no seu celular › Produção › Enviar para revisão. Próximas vezes: `npx eas-cli@latest submit --platform android`.

### E5. Notificações no Android
Firebase › novo projeto › app Android `br.com.xpvaz.talentosdopai` › Contas de serviço › gerar chave (.json) › expo.dev › Credentials › Android › **FCM V1 service account key**.

---

## PARTE F — Depois de publicado
1. Links reais das lojas em `site/config.js` e `src/lib/constants.ts`; arraste a pasta `site` de novo no Netlify.
2. Admin › Configurações: vídeo de boas-vindas, link do Palavras do Pai e redes sociais.
3. Ative o seu segundo fator em Admin › Configurações e, depois, ligue "Exigir o segundo fator".
4. Nomeie os auxiliares em Admin › Pessoas e marque as permissões. Mande para eles `docs/guia-administradores-auxiliares.md`.
5. Guarde `docs/plano-de-incidentes.md` à mão.
6. Antes do lançamento grande: contrate um teste de invasão (pentest).
7. Atualizações: mude "version" em `app.json`, repita D3 e E1/E4.

## Conferência com as diretrizes da Apple e do Google
| Regra | Como o app atende |
|---|---|
| Apple 1.1 e 1.2 — conteúdo impróprio e de usuários | Robô de textos e imagens, aprovação humana, denunciar, bloquear, contato publicado |
| Apple 1.5 — informações do desenvolvedor | Conta › Sobre, e-mail de suporte, site |
| Apple 2.1 — app completo e conta de teste | Número de teste aprovado, perfis de exemplo, sem textos provisórios |
| Apple 2.3 — metadados fiéis | Prints do app em uso, descrição sem exageros |
| Apple 3.1.1 — compras | Semeie por compra consumível da App Store; Pix desligado no iPhone |
| Apple 4.2 — funcionalidade mínima | App nativo com busca, perfis, avaliações, avisos, Bíblia |
| Apple 5.1.1 — privacidade e exclusão | Política no app e no site; exclusão iniciada no app; aceite dos Termos com versão |
| Apple 5.1.2 — dados para IA de terceiros | Permissão explícita antes do assistente |
| Apple — manifesto de privacidade | `app.json` › `privacyManifests` |
| Google — exclusão de conta | No app e no link `/excluir-conta/` |
| Google — Segurança dos dados e público-alvo | Preenchidos como na Parte E3 |
| Google — faturamento | Semeie pelo Google Play Billing; Pix desligado no Android |

## Custos
| Item | Valor |
|---|---|
| Apple Developer | US$ 99/ano |
| Google Play | US$ 25 (uma vez) |
| Expo/EAS | grátis (até 30 builds/mês) |
| Supabase | grátis no início; Pro US$ 25/mês com backup diário |
| Twilio | centavos por SMS |
| Google Cloud Vision | grátis até 1.000 imagens/mês (confira) |
| Anthropic (assistente) | centavos por conversa; defina um limite mensal |
| Netlify | grátis |
