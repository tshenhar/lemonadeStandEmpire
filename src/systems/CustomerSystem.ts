import { WeatherType, MarketingType, Satisfaction } from '../types/Enums';
import { GameState, Recipe } from '../types/GameState';
import { EconomySystem } from './EconomySystem';
import { RecipeSystem } from './RecipeSystem';
import { MarketingSystem } from './MarketingSystem';
import { ExpansionSystem } from './ExpansionSystem';
import { clamp, randomFloat } from '../utils/MathUtils';

export interface CustomerDecision {
  willBuy: boolean;
  satisfaction: Satisfaction;
  satisfactionScore: number;
}

export class CustomerSystem {
  static getCustomersThisHour(
    weather: WeatherType,
    marketing: MarketingType,
    reputation: number,
    eventTrafficMod: number,
    marketingCarryover: number = 0,
    trafficMultiplier: number = 1.0,
  ): number {
    const base = EconomySystem.getBaseCustomersPerHour(weather);
    const marketingBonus = MarketingSystem.getTotalTrafficBonus(marketing, reputation);
    const total = base * (1 + marketingBonus + eventTrafficMod + marketingCarryover) * trafficMultiplier;
    // Add some randomness (+/- 30%)
    const varied = total * randomFloat(0.7, 1.3);
    return Math.max(0, Math.round(varied));
  }

  static evaluateCustomer(
    weather: WeatherType,
    reputation: number,
    marketing: MarketingType,
    price: number,
    quality: number,
    priceStubbornnessDays: number = 0,
    priceDroppedAfterComplaints: boolean = false,
    activeCustomerCount: number = 0,
    loyaltyBonus: { buyChanceBonus: number; satisfactionBonus: number } = { buyChanceBonus: 0, satisfactionBonus: 0 },
  ): CustomerDecision {
    const marketingBonus = MarketingSystem.getTotalTrafficBonus(marketing, reputation);
    let buyChance = EconomySystem.calculateBuyChance(weather, reputation, marketingBonus, price, quality);

    // Apply loyalty bonus
    buyChance = clamp(buyChance + loyaltyBonus.buyChanceBonus, 0.05, 0.95);

    // Price stubbornness penalty: if player keeps price high despite complaints
    if (priceStubbornnessDays > 0) {
      const penalty = priceStubbornnessDays * 0.03;
      buyChance = clamp(buyChance - penalty, 0.05, 0.95);
    }

    const willBuy = Math.random() < buyChance;

    if (!willBuy) {
      return { willBuy: false, satisfaction: Satisfaction.SAD, satisfactionScore: 0 };
    }

    const fairPrice = RecipeSystem.calculateFairPrice(quality);
    let satScore = EconomySystem.calculateSatisfaction(quality, price, fairPrice, 'none', activeCustomerCount);

    // Apply loyalty satisfaction bonus
    satScore = clamp(satScore + loyaltyBonus.satisfactionBonus, 0, 1);

    // Price dropped after complaints: small satisfaction boost
    if (priceDroppedAfterComplaints) {
      satScore = clamp(satScore + 0.05, 0, 1);
    }

    let satisfaction: Satisfaction;
    if (satScore >= 0.7) satisfaction = Satisfaction.HAPPY;
    else if (satScore >= 0.4) satisfaction = Satisfaction.NEUTRAL;
    else satisfaction = Satisfaction.SAD;

    return { willBuy, satisfaction, satisfactionScore: satScore };
  }

  static generateFeedback(quality: number, price: number, fairPrice: number, weather: WeatherType): string {
    const priceRatio = price / fairPrice;
    const isHot = weather === WeatherType.SUNNY_HOT || weather === WeatherType.SUNNY_WARM;

    // Price too high overrides other feedback
    if (priceRatio > 1.4) {
      const overpriced = ['Overpriced!', 'Not worth the money', 'Way too expensive'];
      return overpriced[Math.floor(Math.random() * overpriced.length)];
    }

    // Hot weather + good quality
    if (isHot && quality >= 70) {
      const hotGood = ['Just what I needed!', 'Perfect for this heat!', 'So refreshing on a hot day!'];
      return hotGood[Math.floor(Math.random() * hotGood.length)];
    }

    // High quality
    if (quality >= 80) {
      const great = ['Perfect lemonade!', 'So refreshing!', 'Best in town!'];
      return great[Math.floor(Math.random() * great.length)];
    }

    // Medium quality
    if (quality >= 50) {
      const ok = ['Not bad', "It's okay", 'Could use more flavor'];
      return ok[Math.floor(Math.random() * ok.length)];
    }

    // Low quality
    const bad = ['Too watery', 'Needs more sugar', 'Barely tastes like lemonade'];
    return bad[Math.floor(Math.random() * bad.length)];
  }
}
