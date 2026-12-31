import { planPrice } from '@dunari/core/lib/plans';

const GUIDE_PRICE = [planPrice('MONTHLY'), planPrice('YEARLY')].join(' ou ');

export const SITE_TEXTS = {
  signIn: 'Entrar',
  darkTheme: 'Tema escuro',
  switchTheme: 'Trocar entre claro e escuro',
  signUp: 'Criar conta',
  legal: 'Informações legais',
  back: 'Voltar ao início',
  cross: 'Atravessar o mês',
  chapters: 'Partes da travessia',
  example: 'Exemplo com dados inventados',
} as const;

export const MONTH = {
  title: 'Março',
  label: 'Sobra do mês',
  lines: [
    { name: 'Salário', detail: 'Entrada', cents: 620000 },
    { name: 'Aluguel', detail: 'Todo mês', cents: -217000 },
    { name: 'Notebook', detail: 'Parcela 3 de 10', cents: -38900 },
    { name: 'Mercado', detail: 'Limite de R$ 1.500', cents: -130700 },
    { name: 'Reserva', detail: 'Meta do mês', cents: -50000 },
  ],
};

export const STATEMENT = {
  title: 'extrato-marco.ofx',
  label: 'Lidos do arquivo',
  skipped: 'Aluguel já estava lançado e ficou de fora.',
  lines: [
    { name: 'Feira do bairro', detail: 'Mercado', cents: -18240 },
    { name: 'Posto da estrada', detail: 'Transporte', cents: -15000 },
    { name: 'Farmácia', detail: 'Saúde', cents: -6490 },
    { name: 'Pix recebido', detail: 'Entrada', cents: 40000 },
  ],
};

export const GUIDE = {
  question: 'Onde dá para economizar?',
  answer: 'Guardando R$ 500 por mês, a reserva chega a R$ 6.000 em um ano.',
  proposal: 'Reserva, R$ 500,00 todo mês',
};

export const INSTALLMENTS = {
  title: 'Notebook',
  label: 'Ainda faltam',
  count: 10,
  paid: 3,
  cents: 38900,
};

export const YEAR = {
  title: 'O ano',
  label: 'Sobra de cada mês',
  worst: 'jul',
  relief: 'nov',
  months: [
    { month: 'jan', cents: 69000 },
    { month: 'fev', cents: 142000 },
    { month: 'mar', cents: 183400 },
    { month: 'abr', cents: 171000 },
    { month: 'mai', cents: 159000 },
    { month: 'jun', cents: 148000 },
    { month: 'jul', cents: 62000 },
    { month: 'ago', cents: 169000 },
    { month: 'set', cents: 181000 },
    { month: 'out', cents: 176000 },
    { month: 'nov', cents: 222300 },
    { month: 'dez', cents: 298000 },
  ],
};

export const SHARED = {
  title: 'Casa',
  label: 'Gastos de março',
  lines: [
    { name: 'Aluguel', detail: 'Todos', cents: -217000 },
    { name: 'Mercado', detail: 'Ana pagou', cents: -130700 },
    { name: 'Luz', detail: 'Rui pagou', cents: -18400 },
  ],
};

export const CHAPTERS = {
  month: {
    id: 'mes',
    label: 'O mês',
    title: 'O mês inteiro numa tela.',
    text: 'Lance o gasto uma vez. O aluguel volta sozinho todo mês, e o que sobra já desconta as metas que você marcou.',
  },
  statement: {
    id: 'extrato',
    label: 'O extrato',
    title: 'O banco já anotou tudo.',
    text: 'Traga o extrato em Excel, OFX ou CSV. O arquivo é lido no seu aparelho, cada linha vem com a categoria que você costuma usar e o que já estava lançado fica de fora.',
  },
  installments: {
    id: 'parcelas',
    label: 'As parcelas',
    title: 'Parcela anda por baixo da areia.',
    text: 'Você esquece dela, ela não esquece de você. O Dunari mostra quantas faltam e em que mês cada uma aparece.',
  },
  year: {
    id: 'ano',
    label: 'O ano',
    title: 'O ano, antes de ele acontecer.',
    text: 'Doze meses lado a lado, com o que ainda vem. Aqui, julho aperta e novembro alivia: o notebook acabou.',
  },
  guide: {
    id: 'khazin',
    label: 'O Khazin',
    title: 'Um guia para a travessia.',
    text: 'Pergunte onde dá para economizar. O Khazin propõe a mudança e nada entra sem você confirmar.',
    note: GUIDE_PRICE,
  },
  together: {
    id: 'junto',
    label: 'Em família',
    title: 'Sozinho ou em família.',
    text: 'Convide com um link e todos veem as mesmas contas. Cada gasto pode dizer quem pagou, mas ninguém fica devendo a ninguém: o dinheiro é da casa.',
  },
  start: {
    id: 'comecar',
    label: 'Começar',
    title: 'Comece pelo mês de agora.',
    text: 'Lance o primeiro gasto e veja o que sobra. Sem propaganda e sem rastreador de terceiros.',
  },
} as const;

export type ChapterKey = keyof typeof CHAPTERS;
