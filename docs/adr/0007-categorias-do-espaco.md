# ADR 0007 — Categorias do espaço

- **Status**: aceita (2026-12-19), a implementar
- **Relacionadas**: 0002 (a categoria é do espaço), 0006 (sincroniza como qualquer linha),
  0009 (cores e ícones vêm da marca)

## Contexto

A especificação traz 18 categorias fixas, cada uma com cor de fundo e de texto vindas de uma
planilha. As pranchas do Dunari mostram seis, com ícone. O dono decidiu que o usuário cria as
próprias categorias.

Cor livre escolhida pelo usuário quebra o contraste num dos dois temas, e os gráficos por
categoria dependem de cores que se distinguem.

## Decisão

- Categoria é linha de `categories`, **do espaço**: nome, cor e ícone.
- **Cor é uma chave** de uma paleta fechada em `brand/`, onde cada chave tem par fundo/texto
  para o tema claro e para o escuro, com contraste conferido por teste. O banco guarda a chave.
  Desde 2026-12-24 também aceita cor livre, em hex: ver "Cor livre e mais símbolos".
- **Ícone é uma chave** de uma lista fechada; cada cliente traduz para o seu conjunto de ícones
  num mapa que não compila se faltar chave.
- Todo espaço **nasce com um conjunto padrão**, copiado para ele na criação. Depois disso são
  linhas comuns: renomear, recolorir e arquivar valem para as padrão também.
- **Arquivar, não apagar**: a categoria some dos seletores e continua nos gastos antigos e nos
  totais. Nome é único entre as ativas do espaço.
- Todo gasto tem categoria. Não existe "sem categoria"; o conjunto padrão inclui "Outros".

## Criação pela sincronização (2026-12-20)

- `category.put` entrou no protocolo da ADR 0006: cria ou edita nome, cor e ícone. A API põe a
  categoria nova depois da última e recusa nome repetido entre as ativas, sem diferenciar
  maiúsculas, acentos nem espaços nas pontas. A regra é a mesma nos clientes e os casos ficam
  em `shared/names.json`. A checagem roda com o espaço travado: dois aparelhos criando o mesmo
  nome ao mesmo tempo ficam com uma só.
- Quem usa é a importação de planilha (ADR 0012) e a tela de categorias.

## Tela de categorias e arquivamento (2026-12-21)

- A tela abre pelo menu da conta, na web e no app: lista as ativas, cria, edita nome, cor e
  ícone, arquiva e reativa.
- `category.put` leva `archived`. Sem a chave vale como ativa; valor que não é booleano é
  recusado.
- **O espaço mantém ao menos uma categoria ativa**: arquivar a última é recusado, na tela e na
  API, com o espaço travado. O texto e os casos ficam em `shared/categories.json`.
- Arquivar de novo uma categoria já arquivada mantém a data do primeiro arquivamento.
- Reativar confere o nome de novo: se uma ativa tomou o nome enquanto a outra estava
  arquivada, a reativação é recusada até uma das duas ser renomeada.
- Gasto em categoria arquivada continua valendo e pode ser editado sem trocar de categoria.

## Cor livre e mais símbolos (2026-12-24)

Decisão do dono, que substitui "o usuário não escolhe uma cor qualquer":

- `color` aceita uma chave da paleta **ou** `#RRGGBB`. A paleta segue como atalho e como cor
  sugerida para categoria nova. O formato e os casos ficam em `shared/categories.json`.
- **O banco guarda a cor escolhida; a tela mostra uma versão legível dela.** `brand/theme.ts`
  aproxima a cor do texto do tema até ela ter contraste 3:1 com as superfícies, um tom para o
  claro e outro para o escuro. Amarelo puro no tema claro aparece mais escuro do que foi escolhido.
- A lista de ícones passou de 10 para 65 chaves, ainda fechada.
- Cliente antigo que não conhece a cor ou o ícone mostra `slate` e `dots`.

## Em aberto

- **Qual é o conjunto padrão**: as 18 da especificação, as seis das pranchas ou outra lista.

## Consequências

- Duas categorias podem ficar com cores parecidas no gráfico: a escolha é de quem usa.
- Mudar o conjunto padrão depois só afeta espaços novos.
- Juntar duas categorias numa (mover os gastos de uma para outra) é funcionalidade futura.
