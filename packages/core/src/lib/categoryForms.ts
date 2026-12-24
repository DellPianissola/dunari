import type { CategoryFields, CategoryView } from '@dunari/contracts/ledger';
import {
  activeCategories,
  CATEGORY_NAME_MAX_LENGTH,
  type CategoryColor,
  categoryColorKey,
  type CategoryIcon,
  categoryIconKey,
  colorPicker,
  type PaletteColor,
} from './categories';
import type { Built } from './entryForms';
import { plainText } from './text';

export const CATEGORY_TEXTS = {
  open: 'Categorias',
  newCategory: 'Nova categoria',
  editCategory: 'Editar categoria',
  name: 'Nome',
  namePlaceholder: 'Ex.: Pet',
  color: 'Cor',
  customColor: 'Outra cor',
  colorCode: 'Código da cor',
  colorPlaceholder: '#D4813A',
  hue: 'Matiz',
  shade: 'Tom',
  icon: 'Ícone',
  save: 'Salvar categoria',
  remove: 'Arquivar categoria',
  confirmRemove: 'Arquivar',
  removeHint:
    'A categoria some das escolhas e continua nos gastos antigos e nos totais.',
  add: 'Adicionar categoria',
  back: 'Voltar para as categorias',
  archived: 'Arquivadas',
  restore: 'Reativar',
  nameTaken: 'Já existe uma categoria com esse nome',
  lastActive: 'O espaço precisa de ao menos uma categoria ativa.',
} as const;

export const COLOR_LABELS: Record<PaletteColor, string> = {
  copper: 'Cobre',
  sand: 'Areia',
  teal: 'Petróleo',
  sage: 'Sálvia',
  rust: 'Ferrugem',
  plum: 'Ameixa',
  sky: 'Céu',
  olive: 'Oliva',
  rose: 'Rosa',
  slate: 'Ardósia',
};

export const ICON_LABELS: Record<CategoryIcon, string> = {
  home: 'Casa',
  building: 'Prédio',
  key: 'Chave',
  sofa: 'Sofá',
  bed: 'Cama',
  tools: 'Ferramenta',
  plant: 'Planta',
  cart: 'Carrinho',
  bag: 'Sacola',
  package: 'Pacote',
  utensils: 'Talheres',
  coffee: 'Café',
  pizza: 'Pizza',
  beer: 'Cerveja',
  apple: 'Fruta',
  cake: 'Bolo',
  car: 'Carro',
  fuel: 'Combustível',
  parking: 'Estacionamento',
  bus: 'Ônibus',
  bike: 'Bicicleta',
  plane: 'Avião',
  beach: 'Praia',
  map: 'Lugar',
  receipt: 'Recibo',
  bolt: 'Energia',
  droplet: 'Água',
  flame: 'Gás',
  wifi: 'Internet',
  phone: 'Celular',
  laptop: 'Computador',
  tv: 'Televisão',
  repeat: 'Repetição',
  ticket: 'Ingresso',
  movie: 'Filme',
  music: 'Música',
  gamepad: 'Videogame',
  camera: 'Câmera',
  ball: 'Bola',
  barbell: 'Academia',
  heart: 'Coração',
  pill: 'Remédio',
  stethoscope: 'Médico',
  tooth: 'Dentista',
  scissors: 'Tesoura',
  sparkles: 'Brilho',
  shirt: 'Roupa',
  diamond: 'Joia',
  baby: 'Bebê',
  paw: 'Pet',
  people: 'Pessoas',
  gift: 'Presente',
  church: 'Igreja',
  book: 'Livro',
  school: 'Estudos',
  briefcase: 'Trabalho',
  card: 'Cartão',
  bank: 'Banco',
  coins: 'Dinheiro',
  piggy: 'Cofrinho',
  chart: 'Investimento',
  shield: 'Seguro',
  umbrella: 'Guarda-chuva',
  star: 'Estrela',
  dots: 'Outros',
};

export interface CategoryFormValues {
  name: string;
  color: CategoryColor;
  icon: CategoryIcon;
}

export function emptyCategoryForm(
  categories: CategoryView[],
): CategoryFormValues {
  return { name: '', color: colorPicker(categories)(), icon: 'dots' };
}

export function categoryFormOf(category: CategoryView): CategoryFormValues {
  return {
    name: category.name,
    color: categoryColorKey(category.color),
    icon: categoryIconKey(category.icon),
  };
}

function nameTaken(
  categories: CategoryView[],
  name: string,
  ownId: string | undefined,
): boolean {
  return activeCategories(categories).some(
    (other) => other.id !== ownId && plainText(other.name) === plainText(name),
  );
}

export function buildCategory(
  values: CategoryFormValues,
  categories: CategoryView[],
  original: CategoryView | null = null,
): Built<CategoryFields> {
  const name = values.name.trim();
  if (!name) return { missing: 'Informe o nome' };
  if (name.length > CATEGORY_NAME_MAX_LENGTH) {
    return { missing: `Nome com até ${CATEGORY_NAME_MAX_LENGTH} caracteres` };
  }
  if (nameTaken(categories, name, original?.id)) {
    return { missing: CATEGORY_TEXTS.nameTaken };
  }
  return {
    fields: { name, color: values.color, icon: values.icon, archived: false },
  };
}

export function archiveRefusal(categories: CategoryView[]): string | null {
  return activeCategories(categories).length > 1
    ? null
    : CATEGORY_TEXTS.lastActive;
}

export function restoreRefusal(
  categories: CategoryView[],
  category: CategoryView,
): string | null {
  return nameTaken(categories, category.name, category.id)
    ? CATEGORY_TEXTS.nameTaken
    : null;
}

export function categoryWrite(
  category: CategoryView,
  archived: boolean,
): CategoryFields {
  const { name, color, icon } = category;
  return { name, color, icon, archived };
}
