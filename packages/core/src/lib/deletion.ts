export type DeletionTarget = 'space' | 'account';

export interface DeletionTexts {
  open: string;
  title: string;
  consequences: readonly string[];
  confirm: string;
}

export const DELETION_TEXTS: Record<DeletionTarget, DeletionTexts> = {
  space: {
    open: 'Excluir este espaço',
    title: 'Excluir este espaço?',
    consequences: [
      'Gastos, entradas, metas, objetivos e categorias são apagados para todas as pessoas do espaço.',
      'Se for o seu único espaço, você começa outro, vazio.',
      'Não dá para desfazer nem recuperar depois.',
    ],
    confirm: 'Excluir espaço',
  },
  account: {
    open: 'Excluir conta',
    title: 'Excluir sua conta?',
    consequences: [
      'Os espaços em que só você está são apagados com tudo dentro.',
      'Nos espaços divididos, o que você lançou fica e seu nome vira "Ex-membro". Se você é o dono, a posse passa para quem entrou primeiro.',
      'Não dá para desfazer nem recuperar depois.',
    ],
    confirm: 'Excluir conta',
  },
};

export const DELETION_PASSWORD = 'Digite sua senha para confirmar';
