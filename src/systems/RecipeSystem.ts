import { Recipe } from '../types/GameState';
import { WeatherType, CustomerSegment } from '../types/Enums';
import { WeatherSystem } from './WeatherSystem';
import { clamp } from '../utils/MathUtils';

interface RecipeVariant {
  id: string;
  name: string;
  detect: (recipe: Recipe) => boolean;
  color: string;
}

export const RECIPE_VARIANTS: RecipeVariant[] = [
  {
    id: 'classic',
    name: 'Classic',
    detect: () => true, // fallback
    color: '#e2e8f0',
  },
  {
    id: 'arctic_blast',
    name: 'Arctic Blast',
    detect: (r) => r.ice >= 8 && r.lemons >= 4,
    color: '#93c5fd',
  },
  {
    id: 'tart_punch',
    name: 'Tart Punch',
    detect: (r) => r.lemons >= 8 && r.sugar <= 2,
    color: '#fde047',
  },
  {
    id: 'sweet_treat',
    name: 'Sweet Treat',
    detect: (r) => r.sugar >= 8 && r.ice <= 2,
    color: '#f472b6',
  },
  {
    id: 'balanced_blend',
    name: 'Balanced Blend',
    detect: (r) => r.lemons >= 4 && r.lemons <= 6 && r.sugar >= 4 && r.sugar <= 6 &&
                   r.water >= 4 && r.water <= 6 && r.ice >= 4 && r.ice <= 6,
    color: '#4ade80',
  },
];

export class RecipeSystem {
  static calculateQuality(recipe: Recipe, weather: WeatherType): number {
    const ideal = WeatherSystem.getIdealRecipe(weather);
    const deviationLemons = Math.abs(recipe.lemons - ideal.lemons);
    const deviationSugar = Math.abs(recipe.sugar - ideal.sugar);
    const deviationWater = Math.abs(recipe.water - ideal.water);
    const deviationIce = Math.abs(recipe.ice - ideal.ice);
    const totalDeviation = deviationLemons + deviationSugar + deviationWater + deviationIce;
    return Math.max(10, Math.round(100 - totalDeviation * 7));
  }

  static calculateCOGS(recipe: Recipe): number {
    const total = recipe.lemons * 0.50 + recipe.sugar * 0.25 + recipe.water * 0.05 + recipe.ice * 0.10;
    return total / 8; // per cup (pitcher makes 8 cups)
  }

  static calculateCOGSPerPitcher(recipe: Recipe): number {
    return recipe.lemons * 0.50 + recipe.sugar * 0.25 + recipe.water * 0.05 + recipe.ice * 0.10;
  }

  static getQualityLabel(quality: number): string {
    if (quality >= 90) return 'Excellent';
    if (quality >= 75) return 'Great';
    if (quality >= 60) return 'Good';
    if (quality >= 40) return 'Okay';
    if (quality >= 25) return 'Poor';
    return 'Terrible';
  }

  static getQualityColor(quality: number): number {
    if (quality >= 75) return 0x4ade80; // green
    if (quality >= 50) return 0xfbbf24; // yellow
    if (quality >= 25) return 0xfb923c; // orange
    return 0xef4444; // red
  }

  static getCupsPerPitcher(): number {
    return 8;
  }

  static getSuppliesPerPitcher(recipe: Recipe): Recipe {
    return { ...recipe };
  }

  static canMakePitcher(recipe: Recipe, supplies: { lemons: number; sugar: number; water: number; ice: number }): boolean {
    return supplies.lemons >= recipe.lemons &&
           supplies.sugar >= recipe.sugar &&
           supplies.water >= recipe.water &&
           supplies.ice >= recipe.ice;
  }

  static calculateFairPrice(quality: number): number {
    return 0.75 + (quality / 100) * 1.50;
  }

  static getPriceLabel(price: number, fairPrice: number): string {
    const ratio = price / fairPrice;
    if (ratio <= 0.6) return 'Too Cheap';
    if (ratio <= 0.85) return 'Good Value';
    if (ratio <= 1.15) return 'Fair';
    if (ratio <= 1.5) return 'Expensive';
    return 'Ripoff!';
  }

  static getPriceLabelColor(price: number, fairPrice: number): number {
    const ratio = price / fairPrice;
    if (ratio <= 0.6) return 0x60a5fa;  // blue
    if (ratio <= 0.85) return 0x4ade80; // green
    if (ratio <= 1.15) return 0xfbbf24; // yellow
    if (ratio <= 1.5) return 0xfb923c;  // orange
    return 0xef4444; // red
  }

  static detectVariant(recipe: Recipe): string {
    // Check specific variants first (not classic which is fallback)
    for (let i = RECIPE_VARIANTS.length - 1; i >= 1; i--) {
      if (RECIPE_VARIANTS[i].detect(recipe)) {
        return RECIPE_VARIANTS[i].id;
      }
    }
    return 'classic';
  }

  static checkDiscovery(recipe: Recipe, discovered: string[]): string | null {
    const variant = this.detectVariant(recipe);
    if (variant !== 'classic' && !discovered.includes(variant)) {
      return variant;
    }
    return null;
  }

  static getMasteryBonus(masteryDays: number): number {
    return Math.min(5, masteryDays);
  }

  static getVariantBonus(
    variant: string,
    weather: WeatherType,
    segment?: CustomerSegment,
  ): { satisfactionMod: number; buyChanceMod: number; reputationMod: number } {
    const result = { satisfactionMod: 0, buyChanceMod: 0, reputationMod: 0 };
    const isHot = weather === WeatherType.SUNNY_HOT || weather === WeatherType.SUNNY_WARM;

    switch (variant) {
      case 'arctic_blast':
        if (isHot) result.satisfactionMod = 0.10;
        if (segment === CustomerSegment.WORKER) result.buyChanceMod += 0.08;
        if (segment === CustomerSegment.TOURIST) result.satisfactionMod += 0.05;
        break;
      case 'tart_punch':
        result.reputationMod = 0.05;
        if (segment === CustomerSegment.CRITIC) result.buyChanceMod += 0.12;
        if (segment === CustomerSegment.REGULAR) result.satisfactionMod -= 0.05;
        break;
      case 'sweet_treat':
        if (segment === CustomerSegment.FAMILY) result.buyChanceMod += 0.10;
        if (segment === CustomerSegment.WORKER) result.buyChanceMod -= 0.05;
        break;
      case 'balanced_blend':
        result.satisfactionMod += 0.05;
        if (segment === CustomerSegment.REGULAR) result.satisfactionMod += 0.08;
        if (segment === CustomerSegment.FAMILY) result.satisfactionMod += 0.05;
        break;
    }
    return result;
  }

  static getVariantAffinities(variant: string): { segment: CustomerSegment; type: 'positive' | 'negative' }[] {
    switch (variant) {
      case 'arctic_blast':
        return [
          { segment: CustomerSegment.WORKER, type: 'positive' },
          { segment: CustomerSegment.TOURIST, type: 'positive' },
        ];
      case 'tart_punch':
        return [
          { segment: CustomerSegment.CRITIC, type: 'positive' },
          { segment: CustomerSegment.REGULAR, type: 'negative' },
        ];
      case 'sweet_treat':
        return [
          { segment: CustomerSegment.FAMILY, type: 'positive' },
          { segment: CustomerSegment.WORKER, type: 'negative' },
        ];
      case 'balanced_blend':
        return [
          { segment: CustomerSegment.REGULAR, type: 'positive' },
          { segment: CustomerSegment.FAMILY, type: 'positive' },
        ];
      default:
        return [];
    }
  }

  static isSameRecipe(a: Recipe, b: Recipe): boolean {
    return a.lemons === b.lemons && a.sugar === b.sugar &&
           a.water === b.water && a.ice === b.ice;
  }

  static getVariantInfo(id: string): RecipeVariant | undefined {
    return RECIPE_VARIANTS.find(v => v.id === id);
  }
}
