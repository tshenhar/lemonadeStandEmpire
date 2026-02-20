import { GameState, Recipe } from '../types/GameState';
import { WeatherType, MarketingType } from '../types/Enums';
import { RecipeSystem } from './RecipeSystem';
import { WeatherSystem } from './WeatherSystem';
import { ExpansionSystem } from './ExpansionSystem';
import { clamp } from '../utils/MathUtils';

export class EconomySystem {
  static calculateMargin(price: number, cogs: number): number {
    if (price === 0) return -1;
    return (price - cogs) / price;
  }

  static calculateProfitPerCup(price: number, cogs: number): number {
    return price - cogs;
  }

  static getMarketingCost(marketing: MarketingType): number {
    switch (marketing) {
      case MarketingType.NONE: return 0;
      case MarketingType.CARDBOARD_SIGN: return 5;
      case MarketingType.FLYER_HANDOUT: return 15;
    }
  }

  static getMarketingTrafficBonus(marketing: MarketingType): number {
    switch (marketing) {
      case MarketingType.NONE: return 0;
      case MarketingType.CARDBOARD_SIGN: return 0.15;
      case MarketingType.FLYER_HANDOUT: return 0.30;
    }
  }

  static getWordOfMouthBonus(reputation: number): number {
    return Math.floor(reputation / 10) * 0.02;
  }

  static calculateBuyChance(
    weather: WeatherType,
    reputation: number,
    marketingBonus: number,
    price: number,
    quality: number,
  ): number {
    const fairPrice = RecipeSystem.calculateFairPrice(quality);
    const elasticity = WeatherSystem.getPriceElasticity(weather);
    const priceRatio = price / fairPrice;
    // Price appeal: 1.0 at fair price, drops with higher prices (scaled by elasticity)
    const priceAppeal = clamp(1.0 - (priceRatio - 1.0) * elasticity, 0, 1.5);

    const weatherFactor = WeatherSystem.getDemandMultiplier(weather);
    const repFactor = reputation / 100;
    const marketFactor = marketingBonus;

    const chance = weatherFactor * 0.3 + repFactor * 0.25 + marketFactor * 0.15 + priceAppeal * 0.3;
    return clamp(chance, 0.05, 0.95);
  }

  static calculateSatisfaction(
    quality: number,
    price: number,
    fairPrice: number,
    requestResult: 'fulfilled' | 'failed' | 'none' = 'none',
    activeCustomerCount: number = 0,
  ): number {
    const qualityFactor = quality / 100;
    const valueFactor = clamp(1.0 - (price - fairPrice) / fairPrice, 0, 1);
    let requestFactor: number;
    switch (requestResult) {
      case 'fulfilled': requestFactor = 1.0; break;
      case 'failed':    requestFactor = 0.2; break;
      case 'none':      requestFactor = 0.5; break;
    }
    const serviceFactor = clamp(1.0 - activeCustomerCount * 0.14, 0.3, 1.0);

    return clamp(
      qualityFactor * 0.40 + valueFactor * 0.25 + requestFactor * 0.20 + serviceFactor * 0.15,
      0, 1
    );
  }

  static calculateDayCosts(state: GameState): {
    costLemons: number;
    costSugar: number;
    costWater: number;
    costIce: number;
    costMarketing: number;
    costRent: number;
    totalCosts: number;
  } {
    const cupsPerPitcher = 8;
    const pitchersMade = Math.ceil(state.cupsSoldToday / cupsPerPitcher);
    const costLemons = pitchersMade * state.recipe.lemons * 0.50;
    const costSugar = pitchersMade * state.recipe.sugar * 0.25;
    const costWater = pitchersMade * state.recipe.water * 0.05;
    const costIce = pitchersMade * state.recipe.ice * 0.10;
    const costMarketing = this.getMarketingCost(state.marketing);
    const costRent = ExpansionSystem.getDailyRent(state);
    return {
      costLemons,
      costSugar,
      costWater,
      costIce,
      costMarketing,
      costRent,
      totalCosts: costLemons + costSugar + costWater + costIce + costMarketing + costRent,
    };
  }

  static getBaseCustomersPerHour(weather: WeatherType): number {
    // Base of 3-5 potential customers per hour, modified by weather
    return Math.round(4 * WeatherSystem.getDemandMultiplier(weather));
  }

  static getCostMultiplier(level: number): number {
    if (level < 3) return 1.0;
    // Level 3+: random cost fluctuation between 0.8 and 1.2
    return 0.8 + Math.random() * 0.4;
  }
}
