export interface BaseHotel {
  name: string;
  displayName?: string;
  lat: number;
  lon: number;
  cost?: number;
  gmapsUrl?: string;
}

export interface TripPlace {
  id: string;
  name: string;
  displayName?: string;
  lat: number | null;
  lon: number | null;
  day: string;
  tag?: string;
  timeStart?: string;
  timeEnd?: string;
  playDuration?: string;
  distanceKm?: number | null;
  durationMin?: number | null;
  routeCoords?: [number, number][] | null;
  cost: number;
  rating: number;
  gmapsUrl?: string;
  note?: string;
  mealType?: 'Sáng' | 'Trưa' | 'Tối' | 'Khác' | string;
}

export interface ChecklistItem {
  text: string;
  done: boolean;
}

export interface DayPlan {
  day: string;
  content: string;
}

export interface HotelRoom {
  id: string;
  name: string;
  quantity: number;
  nights: number;
  pricePerRoom: number;
}

export interface ExtraCost {
  id: string;
  name: string;
  amount: number;
  mode: 'group' | 'per_person';
}

export interface ActualPayer {
  id: string;
  name: string;
  amount: number;
  note?: string;
}

export interface ActualExpense {
  id: string;
  sourceKey: string | null;
  name: string;
  category: string;
  plannedAmount: number;
  actualAmount: number;
  note?: string;
  payers: ActualPayer[];
}

export interface SpotPoolItem {
  id: string;
  name: string;
  tag: string;
  cost: number;
  rating: number;
  lat: number | null;
  lon: number | null;
  gmapsUrl?: string;
  note?: string;
}

export interface Trip {
  id: string;
  title: string;
  date: string;
  cost: string;
  image: string;
  baseHotel: BaseHotel | null;
  places: TripPlace[];
  itinerary: string[];
  dayPlans?: DayPlan[];
  checklist: ChecklistItem[];
  peopleCount?: number;
  hotelRooms?: HotelRoom[];
  extraCosts?: ExtraCost[];
  actualExpenses?: ActualExpense[];
  spotPool?: SpotPoolItem[];
  sort_order?: number;
}

export interface ChassisSpecs {
  dimensions?: string;
  wheelbase?: string;
  clearance?: string;
  weight?: string;
  trunk?: string;
}

export interface FuelDetail {
  combined?: string;
  urban?: string;
  highway?: string;
}

export interface PriceHistoryItem {
  year: number;
  priceMillion: number;
  note?: string;
  hp?: string;
  fuel?: string;
  dimensions?: string;
  features?: string;
}

export interface MonthlyPriceItem {
  label: string;
  priceMillion: number;
  note: string;
}

export interface SalesHistoryItem {
  year: number;
  units: number;
  note?: string;
}

export interface MonthlySalesItem {
  label: string;
  units: number;
}

export interface CarVariant {
  name: string;
  price: string;
  hp: string;
  engine: string;
  drivetrain: string;
  fuel: string;
  image?: string;
  score?: number;
  highlight?: string;
  features?: string[];
  pros?: string[];
  cons?: string[];
  comment?: string;
  priceHistory?: PriceHistoryItem[];
  monthlyPrices?: Record<string, MonthlyPriceItem[]>;
  fuelDetail?: FuelDetail;
}

export interface CarReview {
  id: string;
  name: string;
  year: number;
  segment: string;
  engine: string;
  country?: string;
  score: number;
  image: string;
  hp: string;
  drivetrain: string;
  fuel: string;
  price: string;
  chassis?: ChassisSpecs;
  fuelDetail?: FuelDetail;
  features?: string[];
  priceHistory: PriceHistoryItem[];
  salesHistory?: SalesHistoryItem[];
  monthlySales?: Record<string, MonthlySalesItem[]>;
  variants: CarVariant[];
  pros: string[];
  cons: string[];
  comment: string;
}
