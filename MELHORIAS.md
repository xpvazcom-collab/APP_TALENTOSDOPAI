# Melhorias — Talentos do Pai

## Identidade visual (manual da marca em `assets/brand/manual-da-marca.png`)
- Paleta: verde-sálvia #2E5B3F, dourado #D4AF7A, creme #F8F4E9, bege #E8DCC6. Modo escuro em verde-noite.
- Tipografia: Fraunces nos títulos e no versículo; Montserrat nos textos e botões (carregadas na abertura do app).
- Ícone do app: emblema dourado sobre verde-sálvia (`assets/icon.png`); versão alternativa em creme (`assets/icon-creme.png`).
- Login com a marca vertical completa; busca com a marca horizontal e o nome da igreja.
- Painel do administrador com as mesmas cores e fontes.

## Categorias em dois níveis
- 14 áreas de atuação, cada uma com suas especialidades (`src/lib/constants.ts`).
- Cadastro: escolhe a área, depois a especialidade (ou "Outra"); o título profissional vem preenchido e pode ser ajustado
  (ex.: especialidade "Advogado", título "Advogada trabalhista").
- Novo campo `specialty` no banco. Perfis antigos continuam válidos (a profissão vale como especialidade).
- Busca: áreas com contagem; ao tocar numa área, aparecem as especialidades com quantos profissionais há em cada.
- Painel de filtros: área, especialidade, cidade e ordenação, com contador de filtros ativos.
- Perfil mostra "Área › Especialidade".

## Para atualizar um banco já instalado
Rode de novo `supabase/schema.sql` no SQL Editor (é seguro rodar mais de uma vez): ele cria o campo `specialty`.

## Convidados e convites (evangelismo)
- Membros criam convites (aba Conta → Convidar pessoas de confiança): código de 8 caracteres, uso único, vale 30 dias,
  enviado pelo WhatsApp com mensagem pronta. Limite de 10 convites em aberto por membro.
- Quem recebe entra em "Recebi um convite"; o administrador aprova vendo quem convidou.
- O convidado busca e contrata, não publica perfil e não convida. Vê só os profissionais que marcaram
  "Também quero aparecer para convidados" (opção desligada por padrão, exigência da LGPD).
- Tela inicial do convidado: quem indicou, mensagem de boas-vindas da igreja e "Conheça nossas congregações".
- O administrador pode "Tornar membro" um convidado que passou a fazer parte da igreja.

## Administração dentro do app
- Aba Admin (só para administradores), com o número de pendências: Entradas, Perfis (publicar ou recusar com motivo),
  Denúncias (manter ou ocultar) e Igreja (boas-vindas, congregações, pessoas e convites).

## Congregações
- Cadastro da sede e das congregações: pastor, endereço, link do Google Maps, horários de culto, Instagram e WhatsApp.
- O membro escolhe a congregação ao entrar e pode trocar na aba Conta; o perfil mostra "Membro da congregação X"
  (pode desligar).

## Imagens e Google Maps
- Foto: quadrada, ideal 800 × 800 px (mínimo 400). Banners: até 3, ideal 1200 × 400 px (proporção 3:1, mínimo 900 de
  largura). O app reduz e comprime sozinho e avisa quando a imagem é pequena demais.
- Endereço do comércio e link do Google Maps (opcionais), com botão "Como chegar" no perfil.

## Termos de Uso e responsabilidade
- Termos de Uso completos (`docs/termos-de-uso.md` e tela no app): a plataforma e as igrejas apenas divulgam contatos e
  não respondem por negociações, contratos, pagamentos ou serviços.
- Aviso no perfil de cada profissional, acima do botão de WhatsApp.
- Declaração de responsabilidade obrigatória ao publicar o perfil, registrada com data (`terms_accepted_at`).
- Política de Privacidade atualizada (convidados, convites, congregações, endereço) e disponível dentro do app.

## Papéis de administração (proteção dos dados)
| Ação | Administrador geral (você) | Administrador da igreja (pastor) |
| --- | --- | --- |
| Nomear e remover administradores | Sim | Não |
| Aprovar ou recusar pedidos de entrada | Sim | Sim |
| Publicar, recusar ou ocultar perfis; tratar denúncias | Sim | Sim |
| Cadastrar e editar congregações; boas-vindas; convites | Sim | Sim |
| Excluir congregação | Sim | Não |
| Suspender ou reativar quem já é membro | Sim | Não: faz um **pedido de remoção** com motivo |
| Decidir pedidos de remoção | Sim (aprovar suspende; os dados ficam guardados) | Não |
| Apagar cadastros ou perfis | Sim | Não |
| Ver o histórico de ações | Todas as igrejas | Da sua igreja |

- As travas estão no banco de dados (não só nas telas): mesmo por fora do app o pastor não consegue tirar ninguém.
- Histórico (`admin_log`): registra quem aprovou, recusou, ocultou, pediu ou decidiu remoção e nomeou administradores.
  Só cresce; ninguém edita nem apaga pelo app.
- Suspender não apaga nada: a pessoa perde o acesso e você pode reativar.
- O administrador geral escolhe a igreja que está administrando no topo da aba Admin.
- Na demonstração: código **DEMO** entra como administrador geral; **PASTOR**, como administrador da igreja.
