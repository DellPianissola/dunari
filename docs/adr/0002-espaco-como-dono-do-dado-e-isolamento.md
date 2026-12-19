# ADR 0002 — Espaço como dono do dado e isolamento

- **Status**: aceita (2026-12-19), a implementar
- **Relacionadas**: 0003 (quem é o usuário), 0004 (como se entra num espaço), 0006 (a
  sincronização é por espaço)

## Contexto

O protótipo nasceu para um casal ("Você", "Isa", "Os dois"), mas o dono decidiu que o produto
serve uma pessoa sozinha, duas, três ou mais. O dado financeiro, então, não é de um usuário: é
de um grupo de pessoas que divide os gastos.

O requisito mais duro do projeto é que um usuário nunca alcance dado de outro. Num projeto novo,
montar a barreira no banco custa pouco; depois de existir dado e código, custa uma migração.

## Decisão

**Espaço** (`spaces`) é o dono de todo dado financeiro. Um usuário participa de um espaço por
uma linha em `space_members`.

- Criar a conta cria um **espaço pessoal**, com o usuário como dono. Uso solo é só um espaço de
  um membro: não há modo separado.
- Um usuário pode participar de **vários espaços** (o pessoal e o da casa, por exemplo). Os
  clientes mostram um espaço ativo por vez, com troca pelo menu.
- Papéis: `OWNER` e `MEMBER`. Os dois leem e escrevem tudo no espaço. Só o dono convida, remove
  membro, renomeia e exclui o espaço.
- Toda tabela de dado financeiro tem `space_id NOT NULL`.

**Quem gastou** é um membro do espaço ou "todos" (`spent_by_member_id` nulo). Não há divisão por
subconjunto nem por percentual na primeira versão.

**Isolamento em três camadas**, todas obrigatórias:

1. **Rota**: todo endpoint de dado é `spaces/:spaceId/…` e passa por um guard que confere a
   participação ativa. O serviço lê o espaço de um decorator, nunca do corpo.
2. **Consulta**: `space_id` no `where` de toda leitura e de toda escrita.
3. **Banco**: Row Level Security em toda tabela com `space_id`. A API conecta com um papel sem
   `BYPASSRLS`, cada requisição roda numa transação que define `app.user_id` com
   `set_config(..., true)`, e a política só enxerga linha de espaço em que esse usuário é membro
   ativo. Migrations e seeds rodam com o papel dono.

**Teste de matriz**: um e2e lista toda rota do app e reprova rota sem regra de acesso declarada.
Para cada rota de espaço, um usuário de outro espaço recebe 404. Um segundo teste consulta as
tabelas direto, com o papel da API e sem `app.user_id`, e exige zero linhas.

Erro de acesso a espaço alheio é **404**, não 403: a resposta não confirma que o espaço existe.

## Consequências

- Toda requisição autenticada abre uma transação. Aceito: o volume é baixo e a garantia é a
  única que sobrevive a um `where` esquecido.
- Tabela nova com `space_id` exige a política RLS na mesma migration; um teste lista as tabelas
  com a coluna e reprova a que não tem política.
- Divisão desigual de um gasto (60/40, só dois de três) fica fora. Se entrar, é ADR nova.
- Operação que cruza espaços (relatório do dono do produto, suporte) não existe pela API.
