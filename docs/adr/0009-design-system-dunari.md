# ADR 0009 — Design system Dunari

- **Status**: aceita (2026-12-19), a implementar
- **Relacionadas**: 0001 (onde `brand/` mora), 0007 (paleta de categorias)

## Contexto

Há dois pacotes de design. O primeiro (`app-financas-design`) é a especificação funcional, com
visual claro e neutro em Poppins e Inter. O segundo (`dunari-telas-conceito`) é a direção de
arte escolhida: Arrakis e Caladan, petróleo como base, cobre para ação e meta, teal para
entrada, marfim para texto e areia como acento, em DM Sans, com tema claro e escuro.

As pranchas do Dunari são imagens geradas, não capturas de tela; servem de direção, não de
medida. A marca aprovada existe só como PNG.

## Decisão

- **Função vem da especificação; aparência vem do Dunari.** Componentes, estados, casos de borda
  e acessibilidade da especificação valem; cores, tipografia e raios dela não.
- **Tokens em `brand/`**, em JSON, lidos pelo app, pela web e pelo `app.config.ts`. Nenhum hex
  em componente; um teste na web reprova hex solto em CSS.
- **Tokens semânticos, dois temas**: `background`, `surface`, `surfaceRaised`, `border`, `text`,
  `muted`, `positive`, `negative`, `accent`, cada um com valor claro e escuro. Componente lê o
  token, nunca a cor da paleta.
- **Tema**: segue o sistema por padrão, com escolha manual (claro, escuro, sistema) guardada no
  aparelho. Os dois temas são de primeira classe: todo componente é conferido nos dois.
- **Cor com função fixa**: cobre é ação e meta; teal é entrada e saldo positivo; o tom de
  negativo é gasto acima do previsto e saldo negativo. Positivo e negativo nunca dependem só da
  cor: o sinal "−" acompanha.
- **Tipografia**: DM Sans, auto-hospedada na web e embutida no app. Nenhuma fonte de CDN de
  terceiro. Números com `tabular-nums`. **Marcellus** só no letreiro da marca e nos títulos das
  áreas de marca (entrada, landing): é a serifa romana mais próxima do letreiro aprovado. Nunca
  em tela de trabalho.
- **Marca e paisagem são dados de `brand/`**: `mark.ts` (o D em vetor) e `scene.ts` (dunas, sol
  e lua), com as cores por tema em `tokens.json → scene`. Web e app só desenham. A paisagem
  aparece nas áreas de marca e no cartão de identidade do menu da conta, nunca atrás de tabela,
  gráfico ou formulário.
- **Navegação**: quatro destinos (Mês, Lançamentos, Ano e Metas, ADR 0008). App com barra
  inferior; web com barra lateral a partir de ~900 px e a mesma barra inferior abaixo disso.
- **Lançamentos em grupos** (2026-12-25, a pedido do dono): "Todo mês", "Parcelas" e "Só deste mês",
  com o total de cada um. Gasto à vista sem dia que se repete, com o mesmo nome e categoria, no mês
  anterior ou no seguinte entra em "Todo mês": é como os fixos da planilha chegam (ADR 0012). A
  ordem escolhida vale dentro de cada grupo e volta ao padrão, "Últimos dias" (2026-12-28),
  quando o app reabre.
- **Título, período e filtros ficam presos no topo** ao rolar; na web, só a partir de 901 px, e
  com eles o cabeçalho de "Gastos do mês" (total e ordenação). No app, a
  tela de lançamentos prende só uma linha (total, mês, quantidade, ordenação e novo gasto): o
  período e o filtro rolam, para não tomar a tela de um celular pequeno. A busca por nome existe
  só na web; no app o filtro divide a linha com o período.
- **Linha de lançamento** com dia, categoria e, em espaço dividido, quem gastou. No app, o tipo
  sai da linha quando o título do grupo já o diz; a parcela fica sempre.
- **Recolher no app** (2026-12-25): todo cartão com título e todo grupo de lançamentos recolhe ao
  tocar no título, com o total do grupo à vista. A escolha volta ao padrão quando o app reabre.
- **Guia** (2026-12-26, a pedido do dono): na primeira visita, a Visão mensal da web abre um guia
  que escurece a tela, destaca um controle por vez e diz para que ele serve: telas, mês, novo gasto,
  saldo acumulado, resumo, entradas e conta. Passo sem alvo na tela é pulado. Sai por Pular,
  Concluir ou Esc e volta pelo botão de ajuda ao lado da marca ou por "Ver o tour" no menu da
  conta. Ter visto fica no navegador, por conta (`localStorage`, só o id da conta). O app ainda
  não tem guia.
- **Ocultar valores** (2026-12-30, a pedido do dono): um olho ao lado do saldo acumulado, e no
  cabeçalho das outras telas, troca todo valor por `R$ ••••`. A escolha fica no aparelho
  (`localStorage` na web, `SecureStore` no app) e o app só pinta depois de lê-la; se a
  leitura falha ou passa de 2 s, os valores abrem ocultos. O campo "guardado" da meta vira
  senha; os outros campos de formulário e a prévia da meta seguem mostrando o que se digita.
- **Maiores gastos na web** (2026-12-26): a lista aparece também no espaço compartilhado, entre
  "Quem gastou" e as entradas (2026-12-28), e mostra quantos couberem ao lado do cartão de
  categorias, encolhendo até uma linha para a coluna não passar da altura dele (cinco quando os
  cartões ficam empilhados), e as linhas se esticam por igual para fechar a sobra. Os
  cartões ao lado do saldo acumulado têm a mesma altura.
- **Web**: Mantine com tema derivado dos tokens. **App**: `StyleSheet` com hook de tema.
- **Gráficos** mostram os valores ao passar o mouse na web (2026-12-25).
- **Gráficos**: recharts (`@mantine/charts`) na web; `react-native-svg` no app, com a geometria
  pura no `core`.
- **Movimento** curto e funcional, sempre atrás de "reduzir movimento". A exceção é a landing, em
  que o movimento é a própria página (ADR 0010); a mesma preferência a transforma em quadros
  parados. Troca de tela, de mês e de etapa desliza no sentido da navegação; linha de lista entra,
  sai e se desloca sozinha, e no app o campo que aparece num formulário também. Fade puro só onde
  não há direção. Anima-se `transform` e `opacity`, na web pelo navegador e no app pela thread
  nativa. `LayoutAnimation` não entra: vem desligada no Android.
- **Na troca de mês cada coisa se move de um jeito só** (2026-12-27, depois de a troca seca de
  2026-12-25 e a volta da contagem longa serem rejeitadas pelo dono): a lista desliza, os números
  de destaque contam do valor antigo ao novo em `duration.slow`, o marcador do gráfico de linha
  desliza até o mês, e cartão e gráfico assumem o tamanho novo de uma vez. Valor em linha de lista
  não conta. Só a contagem roda em JavaScript, e avança por quadro visto, não por relógio: se o
  app engasga no toque ela pausa em vez de cair direto no valor final. O resto é `transform` e
  `opacity` na thread nativa.
  `duration.count` vale para o primeiro desenho de rosca, barras e medidores, inclusive na primeira
  visita a uma tela montada antes; depois disso, mudança de valor segue em `duration.slow`. Na
  web o arco da rosca é preso à posição, não à categoria (2026-12-31): na troca de mês a borda
  desliza, a cor troca em transição e o anel nunca abre buraco; arco que sobra fecha até zero e
  arco novo cresce do zero. O corpo troca no mesmo toque, sem cópia da lista antiga, e a lista
  nova entra já meio visível. Quando o ano
  muda, a linha do acumulado se transforma na do outro ano em `duration.slow`, com o marcador
  preso a ela; dentro do mesmo ano a linha não se mexe.
- **Altura não se anima no app** (2026-12-27): o layout assume o tamanho novo de uma vez e
  `transform` fecha a diferença, na thread nativa. Vale para o cartão, o grupo que recolhe, os
  avisos do topo, o formulário de entrada e o Sheet, inclusive quando um campo aparece dentro da
  mesma etapa. Quem muda de altura avisa a lista de cima, que desloca o que vem depois. Quando a
  tela troca de período, ninguém mede nem anima tamanho. Os deslocamentos pedidos numa mesma
  mudança andam num relógio só: cada um começando no seu commit, o cartão fechava quadros antes
  do que vinha depois dele. E quando a tela encolhe no fim da rolagem, o que a rolagem puxaria de
  uma vez desce no mesmo relógio, com o fim da tela parado.
- **As quatro telas do app ficam montadas** (2026-12-25): a aba só desliza a que já existe, e a
  escondida monta e se atualiza sem animar, só com a tela da frente parada: enquanto um valor conta
  ou um gráfico se desloca, ela espera. Antes o trabalho caía no meio da animação e a segurava, na
  abertura e na troca de mês. Montar a cada toque travava a troca. Se o período muda de novo
  antes de a atualização das escondidas terminar, ela é descartada: o React não interrompe uma
  transição por causa de atualização comum, e a contagem ficava parada atrás dela até saltar.
- **Alvo de toque** de 44 px no mínimo, inclusive as colunas do gráfico anual, que a
  especificação aponta como estreitas.

## Em aberto

- **Logo em vetor**: o `brand/mark.ts` é um traçado feito à mão sobre o PNG aprovado, em
  2026-12-19. Serve para a tela; dele já saíram o favicon, o ícone e a abertura do app
  (`mobile/assets/`) e a imagem de prévia (`web/public/share.png`). Falta o dono aprovar o traçado;
  se mudar, as imagens são geradas de novo.

## Consequências

- Telas não desenhadas (login, cadastro, convite, categorias, carregamento, erro, vazio) são
  desenhadas na implementação, com estes tokens.
- Manter dois temas dobra a conferência visual de cada componente.
