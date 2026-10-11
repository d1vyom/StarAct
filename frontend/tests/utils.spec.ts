import { expect, test } from '@playwright/test';
import { categoryLabel, vehicleLabel } from '../src/lib/utils';

test('legacy category keys always produce safe text labels', () => {
  for (const key of ['__proto__', 'constructor', 'toString', 'legacy_unknown']) {
    expect(typeof categoryLabel(key)).toBe('string');
    expect(typeof vehicleLabel(key)).toBe('string');
  }
  expect(categoryLabel('food_wholesale')).toBe('Food Wholesale');
});
