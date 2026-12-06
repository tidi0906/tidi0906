import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatePlannedTotals } from '../lib/travel-helpers.ts';
import {
  ensureReviewVariants,
  parsePriceToMillion,
} from '../lib/review-helpers.ts';
import {
  hydrateReviewDefaults,
  hydrateTripDefaults,
} from '../lib/default-data.ts';
import { sanitizeHttpUrl, sanitizeTripUrls } from '../lib/url-safety.ts';
import type { CarReview, Trip } from '../lib/types.ts';

test('calculatePlannedTotals defaults peopleCount to 1 and includes extraCosts', () => {
  const trip: Trip = {
    id: 't-1',
    title: 'Test Trip',
    date: '01/01/2027',
    cost: '0',
    image: '',
    itinerary: [],
    checklist: [],
    baseHotel: { name: 'H', displayName: 'H', lat: 21, lon: 105, cost: 500000 },
    places: [
      {
        id: 'p-1',
        name: 'A',
        day: 'Ngày 1',
        lat: 21,
        lon: 105,
        cost: 200000,
        rating: 4.5,
        tag: 'Vui chơi',
        note: '',
      },
      {
        id: 'p-2',
        name: 'B',
        day: 'Ngày 1',
        lat: 21,
        lon: 105,
        cost: 150000,
        rating: 4.5,
        tag: 'Ăn uống',
        note: '',
      },
    ],
    extraCosts: [
      { id: 'e-1', name: 'Xăng', amount: 100000, mode: 'group' },
      { id: 'e-2', name: 'Vé', amount: 50000, mode: 'per_person' },
    ],
  };

  const totals = calculatePlannedTotals(trip);
  assert.equal(totals.peopleCount, 1);
  assert.equal(totals.hotelCost, 500000);
  assert.equal(totals.playCost, 200000);
  assert.equal(totals.foodCost, 150000);
  assert.equal(totals.extraTotal, 150000);
  assert.equal(totals.grandTotal, 1000000);
});

test('hydrateTripDefaults and hydrateReviewDefaults handle null safely', () => {
  const safeTrip = hydrateTripDefaults(null, { seed: false });
  assert.deepEqual(safeTrip.places, []);
  assert.deepEqual(safeTrip.checklist, []);
  assert.deepEqual(safeTrip.itinerary, []);

  const safeReview = hydrateReviewDefaults(undefined, { seed: false });
  assert.equal(typeof safeReview, 'object');
});

test('sanitizeHttpUrl and sanitizeTripUrls reject javascript: and data: URLs', () => {
  assert.equal(sanitizeHttpUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeHttpUrl('data:text/html,<script>1</script>'), '');
  assert.equal(
    sanitizeHttpUrl('https://maps.google.com/?q=hanoi'),
    'https://maps.google.com/?q=hanoi'
  );

  const sanitized = sanitizeTripUrls({
    id: 't-2',
    title: 'Safe',
    date: '01/01/2027',
    cost: '0',
    image: '',
    itinerary: [],
    checklist: [],
    baseHotel: {
      name: 'H',
      displayName: 'H',
      lat: 21,
      lon: 105,
      gmapsUrl: 'javascript:alert(document.cookie)',
    },
    places: [
      {
        id: 'p-1',
        name: 'P',
        day: 'Ngày 1',
        lat: 21,
        lon: 105,
        cost: 0,
        rating: 4.5,
        note: '',
        gmapsUrl: 'https://www.google.com/maps',
      },
    ],
  });

  assert.equal(sanitized.baseHotel?.gmapsUrl, '');
  assert.equal(sanitized.places[0].gmapsUrl, 'https://www.google.com/maps');
});

test('calculatePlannedTotals handles null trip gracefully', () => {
  const totals = calculatePlannedTotals(null);
  assert.equal(totals.grandTotal, 0);
  assert.equal(totals.peopleCount, 1);
});

test('parsePriceToMillion handles tỷ, triệu, and raw VND accurately', () => {
  assert.equal(parsePriceToMillion('1.25 tỷ'), 1250);
  assert.equal(parsePriceToMillion('1,2 tỷ'), 1200);
  assert.equal(parsePriceToMillion('650 triệu'), 650);
  assert.equal(parsePriceToMillion('650000000'), 650);
});

test('ensureReviewVariants does not mutate input review object', () => {
  const rev: CarReview = {
    id: 'r-1',
    name: 'Test Car',
    year: 2025,
    segment: 'Sedan hạng B',
    engine: '1.5L',
    score: 8.5,
    image: '',
    hp: '113 hp',
    drivetrain: 'FWD',
    fuel: '6L/100km',
    price: '550 triệu',
    priceHistory: [],
    variants: [],
    pros: ['Êm'],
    cons: ['Ồn'],
    comment: 'Ổn',
  };
  const variants = ensureReviewVariants(rev);
  assert.equal(variants.length, 1);
  assert.equal(rev.variants.length, 0);
});

void (null as unknown as CarReview);
