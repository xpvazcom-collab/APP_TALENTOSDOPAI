# Plano de resposta a incidentes de segurança — Talentos do Pai

Responsável: Silvano Vaz (encarregado de dados), talentosdopai@gmail.com.
Use este plano quando houver suspeita de vazamento, invasão, perda de dados ou uso indevido por alguém da equipe.

## 1. Conter (na primeira hora)
- Tire o acesso de quem está envolvido: Admin › Pessoas › Tirar da administração ou Suspender.
- Se a suspeita for de chave vazada, troque as chaves no Supabase (Project Settings › API › gerar novas) e a senha do banco, e atualize o EAS e o GitHub.
- Se o problema for no app, ligue em Admin › Configurações a exigência do segundo fator para todos os administradores.
- Anote tudo: data, hora, o que aconteceu, quem percebeu.

## 2. Avaliar (até 24 horas)
- Consulte Admin › Registro (auditoria) e os registros do Supabase (Logs).
- Descubra: quais dados (nome, celular, fotos…), de quantas pessoas, desde quando e se ainda está acontecendo.
- Decida se o incidente pode causar risco ou dano relevante às pessoas (por exemplo, celulares de muitas pessoas expostos).

## 3. Comunicar (no prazo da ANPD)
- Se houver risco ou dano relevante, comunique a ANPD pelo formulário de comunicação de incidente no site gov.br/anpd e avise as pessoas afetadas, em linguagem simples (aviso no app e, se preciso, e-mail ou WhatsApp).
- Pela regra da ANPD (Resolução CD/ANPD nº 15/2024), o prazo é de 3 dias úteis a partir de quando você soube do incidente. Confira a regra em vigor no site da ANPD antes de comunicar.
- A comunicação diz: o que aconteceu, quais dados, quantas pessoas, o que já foi feito e o que a pessoa pode fazer.

## 4. Corrigir e restaurar
- Corrija a causa (atualização, permissão, chave).
- Se dados foram perdidos ou alterados, restaure o último backup (Actions › Backup semanal; a senha está no cofre).
- Rode os testes do banco antes de reabrir.

## 5. Aprender (até 15 dias)
- Escreva um resumo do que houve e do que mudou para não acontecer de novo.
- Guarde este registro por pelo menos 5 anos.

## Contatos úteis
- Supabase (suporte): supabase.com/support
- ANPD: gov.br/anpd
- Apple e Google: avisar pelo App Store Connect e pelo Play Console se o incidente envolver o app publicado.
