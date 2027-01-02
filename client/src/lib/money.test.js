import { describe, expect, it } from 'vitest';
import { calcBalanceXaf, calcEstimateTotals, formatXAF } from './money.js';

describe('money & billing calculations (NFR-012, FR-045, FR-047)', () => {
  it.each([
    [0, '0 XAF'],
    [23500, '23 500 XAF'],
    [1250000, '1 250 000 XAF'],
    [23500.4, '23 500 XAF'],
  ])('NFR-012: formats %p as %p with zero decimals', (input, expected) => {
    expect(formatXAF(input)).toBe(expected);
  });

  it('FR-045: calculates discount and VAT when enabled', () => {
    const lines = [
      { quantity: 2, unitPriceXaf: 10000 },
      { quantity: 1, unitPriceXaf: 5000 },
    ];
    const withoutVat = calcEstimateTotals(lines, 5000, false, 19.25);
    expect(withoutVat).toEqual({
      subtotalXaf: 25000,
      discountXaf: 5000,
      vatAmountXaf: 0,
      totalAmountXaf: 20000,
    });

    const withVat = calcEstimateTotals(lines, 5000, true, 19.25);
    expect(withVat.vatAmountXaf).toBe(3850);
    expect(withVat.totalAmountXaf).toBe(23850);
  });

  it('FR-047: calculates remaining balance after partial payments and clamps at 0', () => {
    expect(calcBalanceXaf(50000, [{ amountXaf: 20000 }])).toBe(30000);
    expect(calcBalanceXaf(50000, [{ amountXaf: 20000 }, { amountXaf: 30000 }])).toBe(0);
    expect(calcBalanceXaf(50000, [{ amountXaf: 60000 }])).toBe(0);
  });
});
