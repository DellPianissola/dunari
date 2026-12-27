import {
  IconApple,
  IconBabyCarriage,
  IconBallFootball,
  IconBarbell,
  IconBeach,
  IconBed,
  IconBeer,
  IconBike,
  IconBolt,
  IconBook2,
  IconBriefcase,
  IconBuilding,
  IconBuildingBank,
  IconBuildingChurch,
  IconBus,
  IconCake,
  IconCamera,
  IconCar,
  IconChartLine,
  IconCoffee,
  IconCoins,
  IconCreditCard,
  IconDental,
  IconDeviceGamepad2,
  IconDeviceLaptop,
  IconDeviceMobile,
  IconDeviceTv,
  IconDiamond,
  IconDots,
  IconDroplet,
  IconFlame,
  IconGasStation,
  IconGift,
  IconHeart,
  IconHome,
  IconKey,
  IconMapPin,
  IconMovie,
  IconMusic,
  IconPackage,
  IconParking,
  IconPaw,
  IconPigMoney,
  IconPill,
  IconPizza,
  IconPlane,
  IconPlant2,
  IconReceipt,
  IconRepeat,
  IconSchool,
  IconScissors,
  IconShield,
  IconShirt,
  IconShoppingBag,
  IconShoppingCart,
  IconSofa,
  IconSparkles,
  IconStar,
  IconStethoscope,
  IconTicket,
  IconTool,
  IconToolsKitchen2,
  IconUmbrella,
  IconUsers,
  IconWifi,
  type Icon,
} from '@tabler/icons-react';
import type { CategoryView } from '@dunari/contracts/ledger';
import {
  categoryColorKey,
  type CategoryIcon as Symbol,
  categoryIconKey,
} from '@dunari/core/lib/categories';
import { categoryColor, ICON_SIZE } from '../theme';

const ICONS: Record<Symbol, Icon> = {
  home: IconHome,
  building: IconBuilding,
  key: IconKey,
  sofa: IconSofa,
  bed: IconBed,
  tools: IconTool,
  plant: IconPlant2,
  cart: IconShoppingCart,
  bag: IconShoppingBag,
  package: IconPackage,
  utensils: IconToolsKitchen2,
  coffee: IconCoffee,
  pizza: IconPizza,
  beer: IconBeer,
  apple: IconApple,
  cake: IconCake,
  car: IconCar,
  fuel: IconGasStation,
  parking: IconParking,
  bus: IconBus,
  bike: IconBike,
  plane: IconPlane,
  beach: IconBeach,
  map: IconMapPin,
  receipt: IconReceipt,
  bolt: IconBolt,
  droplet: IconDroplet,
  flame: IconFlame,
  wifi: IconWifi,
  phone: IconDeviceMobile,
  laptop: IconDeviceLaptop,
  tv: IconDeviceTv,
  repeat: IconRepeat,
  ticket: IconTicket,
  movie: IconMovie,
  music: IconMusic,
  gamepad: IconDeviceGamepad2,
  camera: IconCamera,
  ball: IconBallFootball,
  barbell: IconBarbell,
  heart: IconHeart,
  pill: IconPill,
  stethoscope: IconStethoscope,
  tooth: IconDental,
  scissors: IconScissors,
  sparkles: IconSparkles,
  shirt: IconShirt,
  diamond: IconDiamond,
  baby: IconBabyCarriage,
  paw: IconPaw,
  people: IconUsers,
  gift: IconGift,
  church: IconBuildingChurch,
  book: IconBook2,
  school: IconSchool,
  briefcase: IconBriefcase,
  card: IconCreditCard,
  bank: IconBuildingBank,
  coins: IconCoins,
  piggy: IconPigMoney,
  chart: IconChartLine,
  shield: IconShield,
  umbrella: IconUmbrella,
  star: IconStar,
  dots: IconDots,
};

export function colorOf(
  category: Pick<CategoryView, 'color'> | undefined,
): string {
  return categoryColor(categoryColorKey(category?.color ?? ''));
}

export function CategoryIcon({
  category,
  size = ICON_SIZE.md,
}: {
  category: Pick<CategoryView, 'icon'> | undefined;
  size?: number;
}) {
  const Glyph = ICONS[categoryIconKey(category?.icon ?? '')];
  return <Glyph aria-hidden size={size} stroke={1.7} />;
}

export function CategoryBadge({
  category,
}: {
  category: CategoryView | undefined;
}) {
  return (
    <span
      className="dunari-category-badge"
      style={{ color: colorOf(category) }}
    >
      <CategoryIcon category={category} />
    </span>
  );
}

export function categoryChoices(categories: CategoryView[]) {
  return categories.map((category) => ({
    value: category.id,
    label: category.name,
    tone: colorOf(category),
    icon: <CategoryIcon category={category} size={ICON_SIZE.sm} />,
  }));
}
