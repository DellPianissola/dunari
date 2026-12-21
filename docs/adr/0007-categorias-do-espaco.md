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
  para o tema claro e para o escuro, com contraste conferido por teste. O banco guarda a chave,
  nunca o hex.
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
- Quem usa hoje é a importação de planilha (ADR 0012). Tela de criar, editar e arquivar
  categorias continua por fazer.

## Em aberto

- **Qual é o conjunto padrão**: as 18 da especificação, as seis das pranchas ou outra lista.
- **Tamanho da paleta**: ela limita quantas categorias se distinguem num gráfico.

## Consequências

- O usuário não escolhe uma cor qualquer. Aceito em troca de tema escuro legível e gráfico
  que se lê.
- Mudar o conjunto padrão depois só afeta espaços novos.
- Juntar duas categorias numa (mover os gastos de uma para outra) é funcionalidade futura.
