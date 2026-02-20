import { GameState, ProfitForecast } from '../types/GameState';
import { MarketingType } from '../types/Enums';
import { WeatherSystem } from './WeatherSystem';
import { RecipeSystem } from './RecipeSystem';
import { EconomySystem } from './EconomySystem';
import { MarketingSystem } from './MarketingSystem';
import { ExpansionSystem } from './ExpansionSystem';
import { clamp } from '../utils/MathUtils';

export class ForecastSystem {
  static generateForecast(state: GameState): ProfitForecast {
    const warnings: string[] = [];
    const summaries = state.daySummaries;
    const numDays = summaries.length;

    // Determine confidence based on historical data
    let confidence: 'low' | 'medium' | 'high';
    if (numDays <= 2) confidence = 'low';
    else if (numDays <= 5) confidence = 'medium';
    else confidence = 'high';

    // --- Estimate customers ---
    // Use historical average customers per day, adjusted for today's weather
    const todayWeather = state.weatherForecast.today;
    const todayDemandMult = WeatherSystem.getDemandMultiplier(todayWeather);

    let avgHistoricalCustomers = 0;
    let avgHistoricalDemandMult = 0;
    for (const s of summaries) {
      avgHistoricalCustomers += s.customersTotal;
      avgHistoricalDemandMult += WeatherSystem.getDemandMultiplier(s.weather);
    }
    avgHistoricalCustomers /= numDays;
    avgHistoricalDemandMult /= numDays;

    // Scale historical average by the ratio of today's demand to average historical demand
    const weatherRatio = avgHistoricalDemandMult > 0
      ? todayDemandMult / avgHistoricalDemandMult
      : todayDemandMult;

    let estimatedCustomers = Math.round(avgHistoricalCustomers * weatherRatio);

    // Marketing bonus
    const marketingBonus = MarketingSystem.getTotalTrafficBonus(state.marketing, state.reputation);
    const prevMarketingBonus = summaries.length > 0
      ? MarketingSystem.getTotalTrafficBonus(
          summaries[summaries.length - 1].costMarketing > 0 ? MarketingType.CARDBOARD_SIGN : MarketingType.NONE,
          state.reputation,
        )
      : 0;
    // Adjust for marketing change relative to recent days
    const marketingDelta = marketingBonus - prevMarketingBonus;
    estimatedCustomers = Math.round(estimatedCustomers * (1 + marketingDelta));

    // Marketing carryover bonus
    if (state.marketingCarryover > 0) {
      estimatedCustomers = Math.round(estimatedCustomers * (1 + state.marketingCarryover));
    }

    // Traffic multiplier from stands
    const trafficMult = ExpansionSystem.getTrafficMultiplier(state);
    estimatedCustomers = Math.round(estimatedCustomers * trafficMult);

    estimatedCustomers = Math.max(1, estimatedCustomers);

    // --- Estimate cups sold ---
    // Use historical conversion rate (cups / customers)
    let avgConversionRate = 0;
    for (const s of summaries) {
      if (s.customersTotal > 0) {
        avgConversionRate += s.cupsSold / s.customersTotal;
      }
    }
    avgConversionRate /= numDays;

    // Adjust conversion for current price vs historical price
    const quality = RecipeSystem.calculateQuality(state.recipe, todayWeather);
    const fairPrice = RecipeSystem.calculateFairPrice(quality);
    const priceRatio = state.pricePerCup / fairPrice;

    // Check for "too expensive" feedback trends
    let tooExpensiveCount = 0;
    if (summaries.length > 0) {
      const lastSummary = summaries[summaries.length - 1];
      // Look at last day's tip for price issues - also check non-buyer feedbacks
      if (lastSummary.tip.toLowerCase().includes('price') || lastSummary.tip.toLowerCase().includes('cost')) {
        tooExpensiveCount++;
      }
    }

    // Check recent feedbacks for price complaints
    const recentFeedbacks = state.daySummaries.slice(-2);
    for (const s of recentFeedbacks) {
      if (s.avgSatisfaction < 0.4 && s.cupsSold < s.customersTotal * 0.4) {
        tooExpensiveCount++;
      }
    }

    // Price stubbornness penalty
    let conversionPenalty = 0;
    if (state.priceStubbornnessDays > 0) {
      conversionPenalty = state.priceStubbornnessDays * 0.03;
      warnings.push('Price seems too high');
    }

    // Adjust conversion rate based on price ratio
    let priceAdjustment = 1.0;
    if (priceRatio > 1.3) {
      priceAdjustment = 0.7;
      if (tooExpensiveCount === 0) {
        warnings.push('Price seems too high');
      }
    } else if (priceRatio > 1.1) {
      priceAdjustment = 0.85;
    } else if (priceRatio < 0.7) {
      priceAdjustment = 1.1; // cheap prices attract more buyers
    }

    const adjustedConversion = clamp(avgConversionRate * priceAdjustment - conversionPenalty, 0.05, 0.95);
    let estimatedCupsSold = Math.round(estimatedCustomers * adjustedConversion);
    estimatedCupsSold = Math.max(0, estimatedCupsSold);

    // --- Estimate revenue ---
    const estimatedRevenue = estimatedCupsSold * state.pricePerCup;

    // --- Estimate costs ---
    const cupsPerPitcher = 8;
    const pitchersMade = Math.ceil(estimatedCupsSold / cupsPerPitcher);
    const costLemons = pitchersMade * state.recipe.lemons * 0.50;
    const costSugar = pitchersMade * state.recipe.sugar * 0.25;
    const costWater = pitchersMade * state.recipe.water * 0.05;
    const costIce = pitchersMade * state.recipe.ice * 0.10;
    const costMarketing = EconomySystem.getMarketingCost(state.marketing);
    const costRent = ExpansionSystem.getDailyRent(state);
    const estimatedCosts = costLemons + costSugar + costWater + costIce + costMarketing + costRent;

    // --- Estimate profit ---
    const estimatedProfit = estimatedRevenue - estimatedCosts;

    // --- Generate warnings ---
    // Bad weather warning
    if (todayDemandMult < 0.5) {
      warnings.push('Bad weather - lower price');
    }

    // Marketing suggestion
    if (state.marketing === MarketingType.NONE && state.unlocks.marketing) {
      warnings.push('No marketing selected');
    }

    // Low supplies warning
    const supplyCups = Math.min(
      Math.floor(state.supplies.lemons / state.recipe.lemons),
      Math.floor(state.supplies.sugar / state.recipe.sugar),
      Math.floor(state.supplies.water / state.recipe.water),
      Math.floor(state.supplies.ice / state.recipe.ice),
    ) * cupsPerPitcher;
    if (supplyCups < estimatedCupsSold) {
      warnings.push('Low supplies - may run out');
    }

    // Rent warning
    if (costRent > 0) {
      warnings.push(`Daily rent: $${costRent.toFixed(2)} from ${state.stands.filter(s => s.purchased).length} locations`);
    }

    return {
      estimatedCustomers,
      estimatedCupsSold,
      estimatedRevenue,
      estimatedCosts,
      estimatedProfit,
      confidence,
      warnings,
    };
  }
}
