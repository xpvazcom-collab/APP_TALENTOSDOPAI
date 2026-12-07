*Talentos do Pai · XPVAZ TECH HUB · CNPJ 53.675.210/0001-46 · Versão 2026-12.3 · Minuta pendente de validação profissional.*

# Política de Moderação e Denúncias

## Canais
- No app: botão **Denunciar** no perfil (8 motivos). Exige conta aprovada; limite de 10 denúncias por dia.
- Fora do app, para qualquer pessoa: site `/denuncias` (grava pela função `public_report`; limite de 5 por dia por IP). Sem as chaves do Supabase em `site/config.js`, o formulário abre um e-mail preenchido.
- E-mail: talentosdopai@gmail.com.

## Registro
Cada denúncia recebe **protocolo** (`DEN-AAAA-NNNNNN`), **categoria**, **gravidade** (grave, alta, normal), **cópia do perfil no momento da denúncia** (evidência preservada) e **histórico** de providências (`report_actions`, só cresce).

## Gravidade e prazos
- **Grave** (criança ou adolescente, imagem íntima, crime grave): o perfil ou a avaliação sai do ar **no momento da denúncia**, até a revisão humana. Não se aplica a quem já teve 2 denúncias declaradas falsas.
- **Alta** (golpe, perfil falso) e **normal**: análise pela equipe, os casos graves primeiro na fila. Metas internas a definir (pendência D); nenhum prazo é prometido no texto público.
- Conteúdo íntimo: retirada após notificação da pessoa retratada (art. 21 do Marco Civil), inclusive por quem não tem conta.

## Decisão humana
Só administrador com permissão de moderar decide (`decide_report`, com segundo fator): *tirar do ar*, *improcedente* (desfaz a ocultação preventiva), *denúncia falsa* (marca o denunciante) ou *em análise*. Tirar do ar e denúncia falsa exigem motivo. Tudo vai para o histórico da administração.

## Reincidência
A equipe vê, em cada denúncia, quantas o perfil já teve, quantas procedentes e quantas falsas.

## Contestação (LGPD, art. 20)
Botão **Pedir revisão** quando o robô recusa um texto ou uma imagem, quando o perfil é ocultado e quando a conta é suspensa. Gera protocolo `CON-…`; o administrador aceita ou nega com resposta obrigatória.

## Autoridades
Comunicação às autoridades quando a lei exigir; preservação de registros por ordem judicial (`set_access_hold`). **Pendência G:** procedimento escrito de comunicação de conteúdo de abuso infantil (ECA Digital).
