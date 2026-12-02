import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultProfile,
  calculateDailyTargets,
  formatDateEs,
  getDateStringInTimeZone,
  inferMealTypeInTimeZone,
  shiftDateString,
  sumMealItems,
} from '../src/lib/calculo-nutricion.ts';

test('calculateDailyTargets calcula Mifflin-St Jeor y macros coherentes', () => {
  const cutTargets = calculateDailyTargets({
    sex: 'male',
    age: 26,
    heightCm: 175,
    weightKg: 75,
    activityLevel: 'moderate',
    goal: 'cut',
  });

  // BMR hombre: 10*75 + 6.25*175 - 5*26 + 5 = 1718.75 -> 1719
  assert.equal(cutTargets.bmr, 1719);
  assert.ok(cutTargets.target_calories >= 1200);
  assert.equal(cutTargets.target_protein_g, Math.round(75 * 2.2));
  assert.equal(cutTargets.target_fat_g, Math.round(75 * 0.8));
  assert.ok(cutTargets.target_water_ml >= 1800 && cutTargets.target_water_ml <= 5000);
});

test('sumMealItems suma calorías y redondea macronutrientes a 1 decimal', () => {
  const totals = sumMealItems([
    { calories: 245.4, protein_g: 31.24, carbs_g: 0, fat_g: 5.16 },
    { calories: 210.2, protein_g: 4.31, carbs_g: 45.12, fat_g: 1.21 },
  ]);

  assert.deepEqual(totals, {
    calories: 456,
    protein_g: 35.5,
    carbs_g: 45.1,
    fat_g: 6.4,
  });
});

test('shiftDateString y getDateStringInTimeZone respetan cambios de mes y zona horaria', () => {
  assert.equal(shiftDateString('2026-03-01', -1), '2026-02-28');
  assert.equal(shiftDateString('2026-12-31', 1), '2027-01-01');

  // 2026-11-28T02:30:00Z es 2026-11-27 23:30 en America/Santiago (UTC-3)
  const sampleUtcLateNight = new Date('2026-11-28T02:30:00.000Z');
  assert.equal(getDateStringInTimeZone('America/Santiago', sampleUtcLateNight), '2026-11-27');
  assert.equal(getDateStringInTimeZone('UTC', sampleUtcLateNight), '2026-11-28');
  assert.equal(inferMealTypeInTimeZone('America/Santiago', sampleUtcLateNight), 'dinner');
});

test('formatDateEs identifica Hoy y Ayer frente a una fecha de referencia', () => {
  assert.equal(formatDateEs('2026-11-27', '2026-11-27'), 'Hoy');
  assert.equal(formatDateEs('2026-11-26', '2026-11-27'), 'Ayer');
});

test('buildDefaultProfile devuelve valores base seguros y consistentes', () => {
  const profile = buildDefaultProfile('user-123', 'Bayron');
  assert.equal(profile.id, 'user-123');
  assert.equal(profile.full_name, 'Bayron');
  assert.equal(profile.target_calories, 2200);
  assert.equal(profile.onboarding_completed, false);
});
