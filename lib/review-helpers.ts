import { FALLBACK_IMAGE } from './default-data.ts';
import type {
  CarReview,
  CarVariant,
  MonthlyPriceItem,
  MonthlySalesItem,
  PriceHistoryItem,
} from './types';

export const SEGMENTS = [
  'Tất cả',
  'Sedan hạng A',
  'Sedan hạng B',
  'Sedan hạng C',
  'SUV A/A+',
  'SUV B/B+',
  'SUV C',
] as const;

export const ENGINES = [
  'Tất cả',
  'Motor điện',
  '1.0L Turbo',
  '1.2L',
  '1.4L',
  '1.5L',
  '1.6L',
  '1.8L',
  '2.0L',
] as const;

export const COUNTRIES = [
  'Tất cả',
  'Việt Nam',
  'Thái Lan',
  'Indonesia',
  'Nhật Bản',
  'Hàn Quốc',
  'Đức',
  'Mỹ',
  'Trung Quốc',
] as const;

export const DRIVETRAINS = [
  'FWD (Cầu trước)',
  'RWD (Cầu sau)',
  'AWD (4 bánh toàn thời gian)',
  '4WD (2 cầu bán thời gian)',
] as const;

export const DEFAULT_PRICE_MILLION = 600;
export const DEFAULT_NEW_CAR_PRICE_MILLION = 650;
export const DEFAULT_ANNUAL_SALES = 6000;
export const MIN_PRICE_MILLION = 50;
export const MIN_MONTHLY_SALES = 10;
const HIGH_PRICE_THRESHOLD_MILLION = 700;

/**
 * Parses Vietnamese car price strings such as "1.25 tỷ", "650 triệu", or "650000000"
 * into millions of VND without losing decimal precision or unit multipliers.
 */
export function parsePriceToMillion(
  rawPrice: string | number | undefined | null,
  fallback = DEFAULT_PRICE_MILLION
): number {
  if (typeof rawPrice === 'number') {
    if (!Number.isFinite(rawPrice) || rawPrice <= 0) return fallback;
    return rawPrice > 10000
      ? Math.round(rawPrice / 1_000_000)
      : Math.round(rawPrice);
  }
  const str = String(rawPrice || '').trim().toLowerCase();
  if (!str) return fallback;
  const normalized = str.replace(/,/g, '.');
  const match = normalized.match(/(\d+(?:\.\d+)?)/);
  if (!match) return fallback;
  const num = parseFloat(match[1]);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  if (/tỷ|ty|\bb\b/.test(normalized)) {
    return Math.round(num * 1000);
  }
  if (num > 10000) {
    return Math.round(num / 1_000_000);
  }
  return Math.round(num);
}

export function ensureReviewVariants(rev: CarReview): CarVariant[] {
  if (!Array.isArray(rev.variants) || rev.variants.length === 0) {
    return [
      {
        name: `${rev.year} Tiêu chuẩn`,
        price: rev.price,
        hp: rev.hp,
        engine: rev.engine,
        drivetrain: rev.drivetrain || 'FWD (Cầu trước)',
        fuel: rev.fuel || 'N/A',
        score: rev.score,
        highlight: (rev.features && rev.features[0]) || 'Phiên bản tiêu chuẩn',
        features: rev.features || [],
        pros: rev.pros || [],
        cons: rev.cons || [],
        comment: rev.comment || '',
      },
    ];
  }
  return [...rev.variants];
}

export function getActiveVariant(rev: CarReview, variantIndex: number) {
  const variants = ensureReviewVariants(rev);
  const idx =
    variantIndex >= 0 && variantIndex < variants.length ? variantIndex : 0;
  const v = variants[idx];
  const fallbackPriceNum = parsePriceToMillion(
    v.price || rev.price,
    DEFAULT_PRICE_MILLION
  );
  return {
    ...v,
    image: v.image || rev.image || FALLBACK_IMAGE,
    score: v.score !== undefined ? v.score : rev.score,
    drivetrain: v.drivetrain || rev.drivetrain || 'FWD (Cầu trước)',
    fuel: v.fuel || rev.fuel || 'N/A',
    features:
      Array.isArray(v.features) && v.features.length
        ? v.features
        : v.highlight
        ? [v.highlight, ...(rev.features || []).slice(1)]
        : rev.features || [],
    pros: Array.isArray(v.pros) && v.pros.length ? v.pros : rev.pros || [],
    cons: Array.isArray(v.cons) && v.cons.length ? v.cons : rev.cons || [],
    comment: v.comment || rev.comment || '',
    priceHistory:
      Array.isArray(v.priceHistory) && v.priceHistory.length
        ? v.priceHistory
        : rev.priceHistory || [
            {
              year: rev.year,
              priceMillion: fallbackPriceNum,
              note: 'Giá niêm yết hiện tại',
            },
          ],
    fuelDetail: v.fuelDetail || {
      ...(rev.fuelDetail || {}),
      combined: v.fuel || rev.fuel || 'N/A',
    },
  };
}

export function buildMonthlyPricesForYear(
  activeVar: ReturnType<typeof getActiveVariant>,
  targetYear: number
): MonthlyPriceItem[] {
  const existing = activeVar.monthlyPrices?.[String(targetYear)];
  if (Array.isArray(existing) && existing.length === 12) {
    return existing;
  }
  const history = activeVar.priceHistory || [];
  const found = history.find((h) => Number(h.year) === Number(targetYear));
  const base = found
    ? Number(found.priceMillion)
    : parsePriceToMillion(activeVar.price, DEFAULT_PRICE_MILLION);
  const offsets = [0, 0, -5, -8, -5, 0, -10, -12, -5, 0, -8, -15];
  const notes = [
    'Đầu năm, giá ổn định',
    'Sau Tết, nguồn cung dồi dào',
    'Ưu đãi nhẹ kích cầu Q1',
    'Hỗ trợ 50% trước bạ đại lý',
    'Khuyến mãi đầu hè',
    'Ổn định giữa năm',
    'Giảm nhẹ tháng thấp điểm',
    'Ưu đãi sâu tháng Ngâu',
    'Giữ giá / bản nâng cấp',
    'Nhu cầu tăng đầu Q4',
    'Chạy chỉ tiêu cuối năm',
    'Ưu đãi lớn cuối năm',
  ];
  return offsets.map((diff, idx) => ({
    label: `T${idx + 1}`,
    priceMillion: Math.max(
      MIN_PRICE_MILLION,
      Math.round(base + (base >= HIGH_PRICE_THRESHOLD_MILLION ? diff * 1.5 : diff))
    ),
    note: notes[idx],
  }));
}

export function buildMonthlySalesForYear(
  rev: CarReview,
  targetYear: number
): MonthlySalesItem[] {
  const existing = rev.monthlySales?.[String(targetYear)];
  if (Array.isArray(existing) && existing.length === 12) {
    return existing;
  }
  const history = rev.salesHistory || [];
  const found = history.find((h) => Number(h.year) === Number(targetYear));
  const annual = found ? Number(found.units) : DEFAULT_ANNUAL_SALES;
  const weights = [0.08, 0.06, 0.08, 0.08, 0.08, 0.09, 0.07, 0.06, 0.09, 0.09, 0.1, 0.12];
  return weights.map((w, idx) => ({
    label: `T${idx + 1}`,
    units: Math.max(MIN_MONTHLY_SALES, Math.round(annual * w)),
  }));
}

export function getAllVariantOptions(reviews: CarReview[]) {
  const options: Array<{
    key: string;
    label: string;
    car: CarReview;
    variant: CarVariant;
  }> = [];

  reviews.forEach((car) => {
    if (Array.isArray(car.variants) && car.variants.length > 0) {
      car.variants.forEach((v, idx) => {
        options.push({
          key: `${car.id}::${idx}`,
          label: `${car.name} — ${v.name}`,
          car,
          variant: v,
        });
      });
    } else {
      options.push({
        key: `${car.id}::0`,
        label: `${car.name} (${car.year})`,
        car,
        variant: {
          name: `${car.year} Tiêu chuẩn`,
          price: car.price,
          hp: car.hp,
          engine: car.engine,
          drivetrain: car.drivetrain || 'FWD',
          fuel: car.fuel || 'N/A',
          highlight: (car.features && car.features[0]) || 'Phiên bản tiêu chuẩn',
        },
      });
    }
  });
  return options;
}

export function parsePriceHistoryInput(
  raw: string,
  baseYear: number,
  basePriceStr: string,
  existingHistory: PriceHistoryItem[] = []
): PriceHistoryItem[] {
  if (raw) {
    const parsed = raw
      .split(',')
      .map((part) => {
        const [y, p] = part.split(':').map((s) => s.trim());
        const yr = parseInt(y, 10);
        const pr = parseFloat(p);
        const prev = existingHistory.find((h) => Number(h.year) === yr);
        return {
          year: yr,
          priceMillion: pr,
          note: prev ? prev.note : 'Giá niêm yết theo năm',
          hp: prev ? prev.hp : undefined,
          fuel: prev ? prev.fuel : undefined,
          dimensions: prev ? prev.dimensions : undefined,
          features: prev ? prev.features : undefined,
        };
      })
      .filter((item) => !isNaN(item.year) && !isNaN(item.priceMillion));
    if (parsed.length > 0) return parsed;
  }
  const baseMillion = parsePriceToMillion(
    basePriceStr,
    DEFAULT_NEW_CAR_PRICE_MILLION
  );
  return [
    { year: baseYear - 2, priceMillion: baseMillion + 20, note: 'Phiên bản tiền nhiệm' },
    { year: baseYear - 1, priceMillion: baseMillion + 10, note: 'Cập nhật nhẹ trang bị' },
    { year: baseYear, priceMillion: baseMillion, note: 'Giá niêm yết hiện tại' },
  ];
}
