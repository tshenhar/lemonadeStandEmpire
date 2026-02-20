import { Supplies, Recipe, StandSupplies, RandomEvent } from '../types/GameState';
import { WeatherType } from '../types/Enums';
import { randomFloat } from '../utils/MathUtils';

interface ShopItem {
  name: string;
  key: keyof Omit<Supplies, 'lemonAge'>;
  unitCost: number;
  bulkAmount: number;
  bulkCost: number;
  spoils: boolean;
  spoilDays?: number;
}

export const SHOP_ITEMS: ShopItem[] = [
  { name: 'Lemons', key: 'lemons', unitCost: 0.50, bulkAmount: 10, bulkCost: 4.50, spoils: true, spoilDays: 3 },
  { name: 'Sugar', key: 'sugar', unitCost: 0.25, bulkAmount: 10, bulkCost: 2.25, spoils: false },
  { name: 'Water', key: 'water', unitCost: 0.05, bulkAmount: 20, bulkCost: 0.80, spoils: false },
  { name: 'Ice', key: 'ice', unitCost: 0.10, bulkAmount: 10, bulkCost: 0.80, spoils: true, spoilDays: 1 },
];

export class SupplySystem {
  static buySupplies(supplies: Supplies, key: keyof Omit<Supplies, 'lemonAge'>, amount: number): { newSupplies: Supplies; cost: number } {
    const item = SHOP_ITEMS.find(i => i.key === key)!;
    const cost = amount * item.unitCost;
    const newSupplies = { ...supplies, [key]: supplies[key] + amount };
    if (key === 'lemons') {
      newSupplies.lemonAge = [...supplies.lemonAge, ...Array(amount).fill(3)];
    }
    return { newSupplies, cost };
  }

  static buyBulk(supplies: Supplies, key: keyof Omit<Supplies, 'lemonAge'>): { newSupplies: Supplies; cost: number } {
    const item = SHOP_ITEMS.find(i => i.key === key)!;
    const newSupplies = { ...supplies, [key]: supplies[key] + item.bulkAmount };
    if (key === 'lemons') {
      newSupplies.lemonAge = [...supplies.lemonAge, ...Array(item.bulkAmount).fill(3)];
    }
    return { newSupplies, cost: item.bulkCost };
  }

  static consumeForPitcher(supplies: Supplies, recipe: Recipe): Supplies {
    const newSupplies: Supplies = {
      lemons: Math.max(0, supplies.lemons - recipe.lemons),
      sugar: Math.max(0, supplies.sugar - recipe.sugar),
      water: Math.max(0, supplies.water - recipe.water),
      ice: Math.max(0, supplies.ice - recipe.ice),
      lemonAge: [...supplies.lemonAge],
    };
    // Remove oldest lemons first
    let lemonsToRemove = recipe.lemons;
    while (lemonsToRemove > 0 && newSupplies.lemonAge.length > 0) {
      newSupplies.lemonAge.shift();
      lemonsToRemove--;
    }
    return newSupplies;
  }

  static applyEndOfDaySpoilage(supplies: Supplies): { newSupplies: Supplies; spoiled: { lemons: number; ice: number } } {
    // Ice melts 50% overnight (rounded down)
    const iceRemaining = Math.floor(supplies.ice / 2);
    const iceLost = supplies.ice - iceRemaining;

    // Lemons age by 1 day, remove those at 0
    const newLemonAge = supplies.lemonAge.map(age => age - 1);
    const spoiledLemons = newLemonAge.filter(age => age <= 0).length;
    const remainingLemonAge = newLemonAge.filter(age => age > 0);

    return {
      newSupplies: {
        lemons: supplies.lemons - spoiledLemons,
        sugar: supplies.sugar,
        water: supplies.water,
        ice: iceRemaining,
        lemonAge: remainingLemonAge,
      },
      spoiled: { lemons: spoiledLemons, ice: iceLost },
    };
  }

  static canMakePitcher(supplies: Supplies, recipe: Recipe): boolean {
    return supplies.lemons >= recipe.lemons &&
           supplies.sugar >= recipe.sugar &&
           supplies.water >= recipe.water &&
           supplies.ice >= recipe.ice;
  }

  static pitchersRemaining(supplies: Supplies, recipe: Recipe): number {
    if (!this.canMakePitcher(supplies, recipe)) return 0;
    return Math.min(
      Math.floor(supplies.lemons / recipe.lemons),
      Math.floor(supplies.sugar / recipe.sugar),
      Math.floor(supplies.water / recipe.water),
      recipe.ice > 0 ? Math.floor(supplies.ice / recipe.ice) : Infinity,
    );
  }

  static cupsRemaining(supplies: Supplies, recipe: Recipe): number {
    return this.pitchersRemaining(supplies, recipe) * 8;
  }

  static splitSupplies(globalSupplies: Supplies, standIds: string[]): StandSupplies[] {
    if (standIds.length === 0) return [];
    if (standIds.length === 1) {
      return [{
        standId: standIds[0],
        supplies: { ...globalSupplies, lemonAge: [...globalSupplies.lemonAge] },
        exhausted: false,
      }];
    }

    const count = standIds.length;
    const baseLemon = Math.floor(globalSupplies.lemons / count);
    const baseSugar = Math.floor(globalSupplies.sugar / count);
    const baseWater = Math.floor(globalSupplies.water / count);
    const baseIce = Math.floor(globalSupplies.ice / count);

    const remainLemon = globalSupplies.lemons % count;
    const remainSugar = globalSupplies.sugar % count;
    const remainWater = globalSupplies.water % count;
    const remainIce = globalSupplies.ice % count;

    // Distribute lemonAge round-robin
    const standLemonAges: number[][] = standIds.map(() => []);
    globalSupplies.lemonAge.forEach((age, i) => {
      standLemonAges[i % count].push(age);
    });

    return standIds.map((id, i) => ({
      standId: id,
      supplies: {
        lemons: baseLemon + (i < remainLemon ? 1 : 0),
        sugar: baseSugar + (i < remainSugar ? 1 : 0),
        water: baseWater + (i < remainWater ? 1 : 0),
        ice: baseIce + (i < remainIce ? 1 : 0),
        lemonAge: standLemonAges[i],
      },
      exhausted: false,
    }));
  }

  static calculateDailyPrices(
    weather: WeatherType,
    event: RandomEvent | null,
  ): Record<string, number> {
    const multipliers: Record<string, number> = { lemons: 1, sugar: 1, water: 1, ice: 1 };
    const isHot = weather === WeatherType.SUNNY_HOT || weather === WeatherType.SUNNY_WARM;
    const isRainy = weather === WeatherType.RAINY || weather === WeatherType.STORMY;

    if (isHot) {
      multipliers.ice += 0.30;
      multipliers.lemons -= 0.10;
    }
    if (isRainy) {
      multipliers.ice -= 0.20;
      multipliers.lemons += 0.20;
    }

    // Event-based price modifiers
    if (event) {
      if (event.id === 'lemon_shortage') {
        multipliers.lemons += 0.50;
      }
      if (event.id === 'heat_wave') {
        multipliers.ice += 0.20;
      }
    }

    // Random daily noise ±10%
    for (const key of Object.keys(multipliers)) {
      multipliers[key] *= randomFloat(0.90, 1.10);
      multipliers[key] = Math.round(multipliers[key] * 100) / 100;
    }

    return multipliers;
  }

  static getAdjustedPrice(
    item: { unitCost: number; bulkCost: number },
    multiplier: number,
  ): { unitCost: number; bulkCost: number } {
    return {
      unitCost: Math.round(item.unitCost * multiplier * 100) / 100,
      bulkCost: Math.round(item.bulkCost * multiplier * 100) / 100,
    };
  }

  static calculateInventoryPressure(supplies: Supplies): Record<string, number> {
    const comfortZones: Record<string, number> = { lemons: 15, sugar: 15, water: 30, ice: 15 };
    const multipliers: Record<string, number> = {};

    for (const key of Object.keys(comfortZones)) {
      const amount = supplies[key as keyof Supplies] as number;
      const comfort = comfortZones[key];
      const ratio = amount / comfort;

      if (ratio > 1.5) {
        multipliers[key] = Math.min(1.45, 1.0 + (ratio - 1.5) * 0.3);
      } else if (ratio < 0.5) {
        multipliers[key] = 0.85;
      } else {
        multipliers[key] = 1.0;
      }
    }

    return multipliers;
  }

  static recombineSupplies(standSupplies: StandSupplies[]): Supplies {
    const combined: Supplies = { lemons: 0, sugar: 0, water: 0, ice: 0, lemonAge: [] };
    for (const ss of standSupplies) {
      combined.lemons += ss.supplies.lemons;
      combined.sugar += ss.supplies.sugar;
      combined.water += ss.supplies.water;
      combined.ice += ss.supplies.ice;
      combined.lemonAge.push(...ss.supplies.lemonAge);
    }
    return combined;
  }
}
