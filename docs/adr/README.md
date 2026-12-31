# Decisões de arquitetura (ADR)

Uma decisão por arquivo, `NNNN-titulo-em-kebab-case.md`, numerada em sequência e nunca
renumerada.

## Índice

| ADR | Decisão | Situação |
| --- | --- | --- |
| [0001](0001-stack-e-monorepo.md) | Stack e monorepo | A implementar |
| [0002](0002-espaco-como-dono-do-dado-e-isolamento.md) | Espaço como dono do dado e isolamento | Implementada |
| [0003](0003-autenticacao-e-sessao.md) | Autenticação e sessão | Implementada, a validar |
| [0004](0004-membros-convite-e-saida.md) | Membros, convite e saída | Parcial: convite, saída, remoção, posse e exclusões feitos, a validar; falta o link do convite |
| [0005](0005-dinheiro-competencia-parcelas-e-recorrencia.md) | Dinheiro, competência, parcelas e recorrência | Em implementação: falta validar os filtros num aparelho |
| [0006](0006-offline-primeiro-e-sincronizacao.md) | Offline primeiro e sincronização entre aparelhos | Em implementação: falta o canal SSE |
| [0007](0007-categorias-do-espaco.md) | Categorias do espaço | Em implementação: dez padrão em uso, tela de criar, editar e arquivar na web e no app, cor livre e 65 símbolos, a validar |
| [0008](0008-metas-objetivos-patrimonio-e-contas-a-vencer.md) | Metas, objetivos, patrimônio e contas a vencer | Implementada na web e no app, a validar pelo dono |
| [0009](0009-design-system-dunari.md) | Design system Dunari | Em implementação: tokens, marca em vetor e tela de entrada feitos; ícones do app gerados do traçado da marca, que falta aprovar |
| [0010](0010-landing-cadastro-e-modelo-de-venda.md) | Landing, cadastro e modelo de venda | Parcial: landing, páginas legais e porta de acesso feitas, a validar; faltam a revisão do texto legal e a cobrança na web |
| [0011](0011-infra-deploy-e-backup.md) | Infra, deploy e backup | Parcial: backup, ensaio e monitor escritos e testados; 1.0.0 no ar; falta ligar o backup em produção |
| [0012](0012-importacao-de-planilha-e-lancamento-em-lote.md) | Importação de planilha e lançamento em lote | Parcial: importação na web e lote na web e no app, a validar; há perguntas em aberto |
| [0013](0013-orcamento-por-categoria.md) | Orçamento por categoria | Implementada na web e no app, a validar pelo dono; há pergunta em aberto |
| [0014](0014-pago-com.md) | Pago com: conta ou cartão no gasto e total por cada um | Implementada na web e no app, a validar pelo dono; há perguntas em aberto |
| [0015](0015-importar-extrato.md) | Importar extrato Excel/OFX/CSV para a grade de novo lançamento, com gastos e entradas | Proposta; implementada na web e no app, a validar pelo dono; há perguntas em aberto |
| [0016](0016-assistente-de-ia.md) | Assistente de IA que lê o espaço e propõe mudanças | Parcial: API, web e app feitos; faltam o desfazer persistido e a política de privacidade; há perguntas em aberto |
| [0017](0017-assinatura-do-khazin.md) | Assinatura do Khazin: mensal e anual, pelo Asaas | Aceita; API, web e app feitos; conta, chave e webhook do Asaas criados em 2026-12-30; falta o deploy e a revisão do texto legal; há perguntas em aberto |

Situações: **Proposta** · **Aceita** (decidida, sem código a escrever) · **A implementar** ·
**Parcial** (diz o que falta) · **Implementada** · **Por gatilho** · **Substituída pela NNNN**.

## Como escrever uma ADR

```markdown
# ADR NNNN — Título que diz a decisão

- **Status**: proposta | aceita (AAAA-MM-DD), <situação>
- **Relacionadas**: NNNN (por quê), NNNN

## Contexto
O problema e o que força a decisão agora.

## Decisão
O que foi decidido, concreto o bastante para implementar.

## Consequências
O que muda, o que fica mais caro, o que se aceita perder.
```

- **Mudou a situação? A linha do índice muda no mesmo commit.** O índice é onde se lê o estado;
  ADR com situação diferente do índice é a primeira coisa a corrigir.
- **Decisão revista** dentro do mesmo escopo: seção `## Atualização (AAAA-MM-DD)` no fim, dizendo
  o que caiu e por quê. **Decisão trocada por outra**: ADR nova, e a antiga vira "Substituída
  pela NNNN" — ela não é apagada, porque o porquê dela ainda explica o código antigo.
- **Detalhe de implementação** que não muda a decisão (nome de componente, arquivo) vai no
  commit, não na ADR.
- **Pergunta de produto sem resposta** fica numa seção `## Em aberto` da própria ADR, e a
  situação no índice diz que há algo em aberto.
