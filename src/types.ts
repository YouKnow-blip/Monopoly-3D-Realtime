export interface UserStats {
  gamesPlayed: number;
  gamesWon: number;
  totalEarnings: number;
}

export interface UserProfile {
  uid: string;
  nickname: string;
  avatarUrl: string; // Emoji character or URL
  selectedToken: string; // 'car' | 'hat' | 'dog' | 'boat' | 'dino'
  unlockedTokens: string[];
  stats: UserStats;
  achievements: string[];
  createdAt: any;
  updatedAt: any;
}

export interface PlayerState {
  uid: string;
  nickname: string;
  avatarUrl: string;
  token: string;
  money: number;
  position: number; // 0 to 39
  inJail: boolean;
  jailTurns: number;
  bankrupt: boolean;
  isConnected: boolean;
}

export interface PropertyOwnership {
  ownerUid: string | null;
  houses: number; // 0 to 4 houses, 5 = hotel
}

export interface GameRoom {
  gameId: string;
  hostId: string;
  status: 'waiting' | 'playing' | 'completed';
  players: PlayerState[];
  boardState: { [tileIndex: string]: PropertyOwnership };
  currentTurnIndex: number;
  dice: number[];
  lastActionText: string;
  winnerId: string | null;
  joinedPlayersCount: number;
  createdAt: any;
  updatedAt: any;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
}

export interface TokenSkin {
  id: string;
  name: string;
  cost: number;
  color: string;
  emoji: string;
}

export type TileCategory =
  | 'go'
  | 'property'
  | 'chance'
  | 'chest'
  | 'tax'
  | 'railroad'
  | 'utility'
  | 'jail'
  | 'parking'
  | 'gotojail';

export type PropertyGroup =
  | 'brown'
  | 'lightblue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'darkblue'
  | 'railroad'
  | 'utility'
  | 'special';

export interface BoardTile {
  index: number;
  name: string;
  category: TileCategory;
  group: PropertyGroup;
  price: number;
  rent: number[]; // [base, 1 house, 2 houses, 3 houses, 4 houses, hotel]
  housePrice: number;
}

export const MONOPOLY_TILES: BoardTile[] = [
  { index: 0, name: "СТАРТ", category: "go", group: "special", price: 0, rent: [0], housePrice: 0 },
  { index: 1, name: "Старокиевская", category: "property", group: "brown", price: 60, rent: [2, 10, 30, 90, 160, 250], housePrice: 50 },
  { index: 2, name: "Казна", category: "chest", group: "special", price: 0, rent: [0], housePrice: 0 },
  { index: 3, name: "Балтийский проспект", category: "property", group: "brown", price: 60, rent: [4, 20, 60, 180, 320, 450], housePrice: 50 },
  { index: 4, name: "Подоходный налог", category: "tax", group: "special", price: 0, rent: [200], housePrice: 0 },
  { index: 5, name: "Южная Ж/Д", category: "railroad", group: "railroad", price: 200, rent: [25, 50, 100, 200], housePrice: 0 },
  { index: 6, name: "Улица Чайковского", category: "property", group: "lightblue", price: 100, rent: [6, 30, 90, 270, 400, 550], housePrice: 50 },
  { index: 7, name: "Шанс", category: "chance", group: "special", price: 0, rent: [0], housePrice: 0 },
  { index: 8, name: "Первая Парковая", category: "property", group: "lightblue", price: 100, rent: [6, 30, 90, 270, 400, 550], housePrice: 50 },
  { index: 9, name: "Полянская улица", category: "property", group: "lightblue", price: 120, rent: [8, 40, 100, 300, 450, 600], housePrice: 50 },
  { index: 10, name: "Тюрьма (визит)", category: "jail", group: "special", price: 0, rent: [0], housePrice: 0 },
  { index: 11, name: "Улица Вавилова", category: "property", group: "pink", price: 140, rent: [10, 50, 150, 450, 625, 750], housePrice: 100 },
  { index: 12, name: "Электростанция", category: "utility", group: "utility", price: 150, rent: [0], housePrice: 0 },
  { index: 13, name: "Рязанский проспект", category: "property", group: "pink", price: 140, rent: [10, 50, 150, 450, 625, 750], housePrice: 100 },
  { index: 14, name: "Сущевский вал", category: "property", group: "pink", price: 160, rent: [12, 60, 180, 500, 700, 900], housePrice: 100 },
  { index: 15, name: "Северная Ж/Д", category: "railroad", group: "railroad", price: 200, rent: [25, 50, 100, 200], housePrice: 0 },
  { index: 16, name: "Улица Сретенка", category: "property", group: "orange", price: 180, rent: [14, 70, 200, 550, 750, 950], housePrice: 100 },
  { index: 17, name: "Казна", category: "chest", group: "special", price: 0, rent: [0], housePrice: 0 },
  { index: 18, name: "Малая Бронная", category: "property", group: "orange", price: 180, rent: [14, 70, 200, 550, 750, 950], housePrice: 100 },
  { index: 19, name: "Улица Арбат", category: "property", group: "orange", price: 200, rent: [16, 80, 220, 600, 800, 1000], housePrice: 100 },
  { index: 20, name: "Бесплатная парковка", category: "parking", group: "special", price: 0, rent: [0], housePrice: 0 },
  { index: 21, name: "Улица Пречистенка", category: "property", group: "red", price: 220, rent: [18, 90, 250, 700, 875, 1050], housePrice: 150 },
  { index: 22, name: "Шанс", category: "chance", group: "special", price: 0, rent: [0], housePrice: 0 },
  { index: 23, name: "Улица Тверская", category: "property", group: "red", price: 220, rent: [18, 90, 250, 700, 875, 1050], housePrice: 150 },
  { index: 24, name: "Пушкинская площадь", category: "property", group: "red", price: 240, rent: [20, 100, 300, 750, 925, 1100], housePrice: 150 },
  { index: 25, name: "Восточная Ж/Д", category: "railroad", group: "railroad", price: 200, rent: [25, 50, 100, 200], housePrice: 0 },
  { index: 26, name: "Площадь Маяковского", category: "property", group: "yellow", price: 260, rent: [22, 110, 330, 800, 975, 1150], housePrice: 150 },
  { index: 27, name: "Новинский бульвар", category: "property", group: "yellow", price: 260, rent: [22, 110, 330, 800, 975, 1150], housePrice: 150 },
  { index: 28, name: "Водопровод", category: "utility", group: "utility", price: 150, rent: [0], housePrice: 0 },
  { index: 29, name: "Кутузовский проспект", category: "property", group: "yellow", price: 280, rent: [24, 120, 360, 850, 1025, 1200], housePrice: 150 },
  { index: 30, name: "ТЮРЬМА (переход)", category: "gotojail", group: "special", price: 0, rent: [0], housePrice: 0 },
  { index: 31, name: "Мусейная набережная", category: "property", group: "green", price: 300, rent: [26, 130, 390, 900, 1100, 1275], housePrice: 200 },
  { index: 32, name: "Гоголевский бульвар", category: "property", group: "green", price: 300, rent: [26, 130, 390, 900, 1100, 1275], housePrice: 200 },
  { index: 33, name: "Казна", category: "chest", group: "special", price: 0, rent: [0], housePrice: 0 },
  { index: 34, name: "Улица Остоженка", category: "property", group: "green", price: 320, rent: [28, 150, 450, 1000, 1200, 1400], housePrice: 200 },
  { index: 35, name: "Западная Ж/Д", category: "railroad", group: "railroad", price: 200, rent: [25, 50, 100, 200], housePrice: 0 },
  { index: 36, name: "Шанс", category: "chance", group: "special", price: 0, rent: [0], housePrice: 0 },
  { index: 37, name: "Малая Дмитровка", category: "property", group: "darkblue", price: 350, rent: [35, 175, 500, 1100, 1300, 1500], housePrice: 200 },
  { index: 38, name: "Сверхналог", category: "tax", group: "special", price: 0, rent: [100], housePrice: 0 },
  { index: 39, name: "Улица Тверская-Ямская", category: "property", group: "darkblue", price: 400, rent: [50, 200, 600, 1400, 1700, 2000], housePrice: 200 }
];

export const ALL_ACHIEVEMENTS: Achievement[] = [
  { id: 'first_win', title: 'Первая победа', description: 'Одержите победу в многопользовательской игре', icon: '🏆' },
  { id: 'monopolist', title: 'Монополист', description: 'Соберите полную груповую монополию любой цветовой гаммы', icon: '🏨' },
  { id: 'hotel_magnate', title: 'Магнат Отелей', description: 'Постройте отель на любой из своих территорий', icon: '💎' },
  { id: 'jailbreaker', title: 'Побег из Шоушенка', description: 'Освободитесь из тюрьмы выкинув дубль на кубиках', icon: '⛓️' },
  { id: 'millionaire', title: 'Стальной Магнат', description: 'Накопите $2000 наличными во время игры', icon: '💵' }
];

export const TOKEN_SKINS: TokenSkin[] = [
  { id: 'car', name: 'Спортивный Болид', cost: 0, color: '#f87171', emoji: '🏎️' },
  { id: 'hat', name: 'Цилиндр Джентльмена', cost: 500, color: '#fbbf24', emoji: '🎩' },
  { id: 'dog', name: 'Кибер-Пес', cost: 1000, color: '#60a5fa', emoji: '🐕' },
  { id: 'boat', name: 'Роскошная Яхта', cost: 1500, color: '#34d399', emoji: '🚢' },
  { id: 'dino', name: 'Тираннозавр Рекс', cost: 2500, color: '#a78bfa', emoji: '🦖' }
];
