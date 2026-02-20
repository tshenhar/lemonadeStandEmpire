import { GamePhase, WeatherType, MarketingType, GameSpeed, CustomerSegment } from './Enums';

export interface Recipe {
  lemons: number;
  sugar: number;
  water: number;
  ice: number;
}

export interface Supplies {
  lemons: number;
  sugar: number;
  water: number;
  ice: number;
  lemonAge: number[]; // days remaining per batch
}

export interface DaySummary {
  day: number;
  cupsSold: number;
  customersTotal: number;
  revenue: number;
  costLemons: number;
  costSugar: number;
  costWater: number;
  costIce: number;
  costMarketing: number;
  costRent: number;
  totalCosts: number;
  profit: number;
  reputationChange: number;
  avgSatisfaction: number;
  weather: WeatherType;
  tip: string;
  returningCustomers: number;
}

export interface ChainEffect {
  id: string;
  description: string;
  daysRemaining: number;
  trafficMod: number;
  reputationMod: number;
  priceMod: number;
}

export interface WeatherForecast {
  today: WeatherType;
  tomorrow: WeatherType;
  dayAfter: WeatherType;
  todayTemp: number;
  tomorrowTemp: number;
  dayAfterTemp: number;
}

export interface RandomEvent {
  id: string;
  name: string;
  description: string;
  effect: string;
  reputationMod: number;
  trafficMod: number;
  supplyMod: number;
  costMod: number;
}

export interface ProfitForecast {
  estimatedCustomers: number;
  estimatedCupsSold: number;
  estimatedRevenue: number;
  estimatedCosts: number;
  estimatedProfit: number;
  confidence: 'low' | 'medium' | 'high';
  warnings: string[];
}

export interface StandLocation {
  id: string;
  name: string;
  cost: number;
  dailyRent: number;
  trafficMultiplier: number;
  purchased: boolean;
}

export interface StandSupplies {
  standId: string;
  supplies: Supplies;
  exhausted: boolean;
}

export interface ExpansionOffer {
  location: StandLocation;
  expiresDay: number;
}

export interface LoanState {
  principal: number;
  balance: number;
  interestRate: number;
  dayTaken: number;
  repaymentRate: number;
}

export interface GameState {
  // Core
  day: number;
  phase: GamePhase;
  cash: number;
  reputation: number;
  gameSpeed: GameSpeed;

  // Recipe & Pricing
  recipe: Recipe;
  pricePerCup: number;
  marketing: MarketingType;

  // Supplies
  supplies: Supplies;

  // Weather
  weatherForecast: WeatherForecast;

  // Day tracking
  currentHour: number;
  cupsSoldToday: number;
  revenueToday: number;
  customersToday: number;
  satisfactionToday: number[];
  customerFeedbacks: string[];
  nonBuyerFeedbacks: string[];

  // History
  daySummaries: DaySummary[];

  // Progression
  level: number;
  totalCupsSold: number;
  profitableDays: number;
  consecutiveQualityDays: number;
  tutorialComplete: boolean;
  tutorialStep: number;

  // Unlocks
  unlocks: {
    supplyShop: boolean;
    weatherForecast: boolean;
    marketing: boolean;
    flyerMarketing: boolean;
    speedControls: boolean;
    speed3x: boolean;
  };

  // Active event
  activeEvent: RandomEvent | null;

  // Forecast & pricing history
  previousDayPrice: number;
  marketingCarryover: number;
  priceStubbornnessDays: number;

  // Expansion
  stands: StandLocation[];
  expansionOffered: ExpansionOffer | null;
  standSupplies: StandSupplies[];
  cupsSoldPerStand: Record<string, number>;

  // Customer Loyalty
  customerLoyalty: Record<CustomerSegment, number>;
  returningCustomersToday: number;

  // Recipe Mastery
  discoveredRecipes: string[];
  activeRecipeVariant: string;
  recipeMasteryDays: number;
  previousRecipe: Recipe | null;

  // Dynamic Supply Pricing
  supplyPriceMultipliers: Record<string, number>;

  // Reputation Momentum
  reputationMomentum: number;
  reputationStreak: number;
  milestoneReached: Record<string, boolean>;

  // Event Chains & Recurring Characters
  activeChainEffects: ChainEffect[];
  lastInspectorDay: number;
  lastBloggerDay: number;
  rivalActive: boolean;
  rivalDaysOutperformed: number;

  // Feature Introduction
  featureIntrosShown: Record<string, boolean>;

  // Loan
  activeLoan: LoanState | null;

  // Save metadata
  saveVersion: number;
  lastSaved: number;
}

export function createDefaultGameState(): GameState {
  return {
    day: 1,
    phase: GamePhase.MORNING,
    cash: 50,
    reputation: 25,
    gameSpeed: GameSpeed.NORMAL,

    recipe: { lemons: 4, sugar: 4, water: 8, ice: 4 },
    pricePerCup: 1.0,
    marketing: MarketingType.NONE,

    supplies: {
      lemons: 20,
      sugar: 20,
      water: 40,
      ice: 20,
      lemonAge: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
    },

    weatherForecast: {
      today: WeatherType.SUNNY_WARM,
      tomorrow: WeatherType.SUNNY_WARM,
      dayAfter: WeatherType.PARTLY_CLOUDY,
      todayTemp: 78,
      tomorrowTemp: 75,
      dayAfterTemp: 70,
    },

    currentHour: 8,
    cupsSoldToday: 0,
    revenueToday: 0,
    customersToday: 0,
    satisfactionToday: [],
    customerFeedbacks: [],
    nonBuyerFeedbacks: [],

    daySummaries: [],

    level: 1,
    totalCupsSold: 0,
    profitableDays: 0,
    consecutiveQualityDays: 0,
    tutorialComplete: false,
    tutorialStep: 0,

    unlocks: {
      supplyShop: false,
      weatherForecast: false,
      marketing: false,
      flyerMarketing: false,
      speedControls: false,
      speed3x: false,
    },

    activeEvent: null,

    previousDayPrice: 1.0,
    marketingCarryover: 0,
    priceStubbornnessDays: 0,

    stands: [
      {
        id: 'town_park',
        name: 'Town Park',
        cost: 0,
        dailyRent: 0,
        trafficMultiplier: 1.0,
        purchased: true,
      },
    ],
    expansionOffered: null,
    standSupplies: [],
    cupsSoldPerStand: {},

    // Customer Loyalty
    customerLoyalty: {
      [CustomerSegment.REGULAR]: 0,
      [CustomerSegment.WORKER]: 0,
      [CustomerSegment.FAMILY]: 0,
      [CustomerSegment.TOURIST]: 0,
      [CustomerSegment.CRITIC]: 0,
    },
    returningCustomersToday: 0,

    // Recipe Mastery
    discoveredRecipes: ['classic'],
    activeRecipeVariant: 'classic',
    recipeMasteryDays: 0,
    previousRecipe: null,

    // Dynamic Supply Pricing
    supplyPriceMultipliers: { lemons: 1, sugar: 1, water: 1, ice: 1 },

    // Reputation Momentum
    reputationMomentum: 0,
    reputationStreak: 0,
    milestoneReached: {},

    // Event Chains & Recurring Characters
    activeChainEffects: [],
    lastInspectorDay: 0,
    lastBloggerDay: 0,
    rivalActive: false,
    rivalDaysOutperformed: 0,

    featureIntrosShown: {},

    activeLoan: null,

    saveVersion: 1,
    lastSaved: 0,
  };
}
