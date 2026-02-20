import { RandomEvent, ChainEffect } from '../types/GameState';
import { pickRandom } from '../utils/MathUtils';

// --- Standard random events ---

const EVENTS: RandomEvent[] = [
  {
    id: 'health_inspector_good',
    name: 'Health Inspector Visit',
    description: 'A health inspector stops by and gives you a passing grade! Your reputation gets a boost.',
    effect: '+5 Reputation',
    reputationMod: 5,
    trafficMod: 0,
    supplyMod: 0,
    costMod: 0,
  },
  {
    id: 'health_inspector_bad',
    name: 'Health Inspector Warning',
    description: 'A health inspector finds some issues with your setup. Better clean up!',
    effect: '-5 Reputation',
    reputationMod: -5,
    trafficMod: 0,
    supplyMod: 0,
    costMod: 0,
  },
  {
    id: 'blog_review',
    name: 'Local Blog Review',
    description: 'A local food blogger writes about your stand! Extra visitors today.',
    effect: '+50% Traffic Today',
    reputationMod: 0,
    trafficMod: 0.5,
    supplyMod: 0,
    costMod: 0,
  },
  {
    id: 'lemon_shortage',
    name: 'Lemon Shortage!',
    description: 'A supply chain issue has doubled the price of lemons today!',
    effect: '2x Lemon Costs',
    reputationMod: 0,
    trafficMod: 0,
    supplyMod: 0,
    costMod: 2,
  },
  {
    id: 'heat_wave',
    name: 'Heat Wave!',
    description: "It's scorching today! Everyone wants cold drinks.",
    effect: '+40% Traffic',
    reputationMod: 0,
    trafficMod: 0.4,
    supplyMod: 0,
    costMod: 0,
  },
  {
    id: 'street_festival',
    name: 'Street Festival',
    description: 'A street festival is happening nearby! Double the foot traffic!',
    effect: '2x Traffic Today',
    reputationMod: 0,
    trafficMod: 1.0,
    supplyMod: 0,
    costMod: 0,
  },
  {
    id: 'broken_pitcher',
    name: 'Broken Pitcher!',
    description: 'Oh no! You dropped a pitcher. Lost some supplies.',
    effect: '-5 Lemons, -5 Sugar',
    reputationMod: 0,
    trafficMod: 0,
    supplyMod: -5,
    costMod: 0,
  },
];

// --- Reputation-gated event pools ---

const POSITIVE_EVENTS: RandomEvent[] = [
  {
    id: 'catering_order',
    name: 'Catering Order!',
    description: 'A local office wants to order lemonade for their meeting! +30% traffic today.',
    effect: '+30% Traffic Today',
    reputationMod: 3,
    trafficMod: 0.30,
    supplyMod: 0,
    costMod: 0,
  },
  {
    id: 'festival_invitation',
    name: 'Festival Invitation!',
    description: "You've been invited to set up at the town festival! Huge crowd expected.",
    effect: '+60% Traffic Today',
    reputationMod: 5,
    trafficMod: 0.60,
    supplyMod: 0,
    costMod: 0,
  },
];

const PREMIUM_EVENTS: RandomEvent[] = [
  {
    id: 'tv_interview',
    name: 'TV Interview!',
    description: 'A local TV station wants to feature your stand! Massive exposure incoming.',
    effect: '+50% Traffic for 3 days',
    reputationMod: 10,
    trafficMod: 0.50,
    supplyMod: 0,
    costMod: 0,
  },
];

// --- Recurring character visit interface ---

export interface RecurringVisit {
  characterId: string;
  name: string;
  description: string;
  effect: string;
  chainEffect?: ChainEffect;
  reputationChange: number;
  trafficMod: number;
}

// --- Mid-day events ---

export interface MidDayEvent {
  id: string;
  title: string;
  description: string;
  optionA: { label: string; description: string };
  optionB: { label: string; description: string };
  resolve: (choice: 'A' | 'B') => MidDayEventResult;
}

export interface MidDayEventResult {
  message: string;
  cashChange: number;
  reputationChange: number;
  extraCustomers: number;
  satisfactionPenalty: number;
  satisfactionPenaltyCount: number;
  supplyCost: number;
}

function createMidDayEvents(quality: number, pricePerCup: number): MidDayEvent[] {
  return [
    {
      id: 'thirsty_crowd',
      title: 'Thirsty Crowd!',
      description: 'A group of kids wants a bulk order!',
      optionA: { label: 'Offer Discount', description: 'Sell 5 cups at 75% price' },
      optionB: { label: 'Full Price', description: '50/50 they buy or leave' },
      resolve: (choice) => {
        if (choice === 'A') {
          const revenue = Math.round(pricePerCup * 0.75 * 5 * 100) / 100;
          return {
            message: `Sold 5 cups at discount for ${revenue.toFixed(2)}!`,
            cashChange: revenue, reputationChange: 1, extraCustomers: 0,
            satisfactionPenalty: 0, satisfactionPenaltyCount: 0, supplyCost: 5,
          };
        }
        if (Math.random() < 0.5) {
          const revenue = Math.round(pricePerCup * 5 * 100) / 100;
          return {
            message: `They bought all 5 at full price! ${revenue.toFixed(2)} earned!`,
            cashChange: revenue, reputationChange: 0, extraCustomers: 0,
            satisfactionPenalty: 0, satisfactionPenaltyCount: 0, supplyCost: 5,
          };
        }
        return {
          message: 'Too pricey for them - they left!',
          cashChange: 0, reputationChange: 0, extraCustomers: 0,
          satisfactionPenalty: 0, satisfactionPenaltyCount: 0, supplyCost: 0,
        };
      },
    },
    {
      id: 'spilled_pitcher',
      title: 'Spilled Pitcher!',
      description: 'You knocked over a pitcher of lemonade!',
      optionA: { label: 'Clean Up', description: 'Lose 1 pitcher of supplies' },
      optionB: { label: 'Keep Selling', description: 'Next 3 customers get lower quality' },
      resolve: (choice) => {
        if (choice === 'A') {
          return {
            message: 'Cleaned up the mess. Lost some supplies.',
            cashChange: 0, reputationChange: 0, extraCustomers: 0,
            satisfactionPenalty: 0, satisfactionPenaltyCount: 0, supplyCost: 8,
          };
        }
        return {
          message: 'Kept selling but quality took a hit...',
          cashChange: 0, reputationChange: 0, extraCustomers: 0,
          satisfactionPenalty: 0.3, satisfactionPenaltyCount: 3, supplyCost: 0,
        };
      },
    },
    {
      id: 'food_critic',
      title: 'Food Critic!',
      description: 'A food critic is in line! What do you do?',
      optionA: { label: 'Free Sample', description: 'Costs 1 cup, big reputation chance' },
      optionB: { label: 'Normal Sale', description: 'No special treatment' },
      resolve: (choice) => {
        if (choice === 'A') {
          if (quality > 0.6) {
            return {
              message: 'The critic loved it! Great review incoming!',
              cashChange: 0, reputationChange: 10, extraCustomers: 0,
              satisfactionPenalty: 0, satisfactionPenaltyCount: 0, supplyCost: 1,
            };
          }
          if (quality < 0.4) {
            return {
              message: 'The critic was not impressed... ouch.',
              cashChange: 0, reputationChange: -5, extraCustomers: 0,
              satisfactionPenalty: 0, satisfactionPenaltyCount: 0, supplyCost: 1,
            };
          }
          return {
            message: 'The critic thought it was okay. Decent review.',
            cashChange: 0, reputationChange: 3, extraCustomers: 0,
            satisfactionPenalty: 0, satisfactionPenaltyCount: 0, supplyCost: 1,
          };
        }
        return {
          message: 'The critic bought a cup like everyone else.',
          cashChange: pricePerCup, reputationChange: 0, extraCustomers: 0,
          satisfactionPenalty: 0, satisfactionPenaltyCount: 0, supplyCost: 0,
        };
      },
    },
    {
      id: 'supply_runner',
      title: 'Supply Runner!',
      description: 'A vendor is selling lemons at double price. Emergency restock?',
      optionA: { label: 'Buy 10 Lemons', description: 'Pay $4 for 10 lemons' },
      optionB: { label: 'Pass', description: 'Save your money' },
      resolve: (choice) => {
        if (choice === 'A') {
          return {
            message: 'Bought 10 emergency lemons for $4!',
            cashChange: -4, reputationChange: 0, extraCustomers: 0,
            satisfactionPenalty: 0, satisfactionPenaltyCount: 0, supplyCost: -10,
          };
        }
        return {
          message: 'Passed on the emergency lemons.',
          cashChange: 0, reputationChange: 0, extraCustomers: 0,
          satisfactionPenalty: 0, satisfactionPenaltyCount: 0, supplyCost: 0,
        };
      },
    },
    {
      id: 'sunny_break',
      title: 'Sunny Break!',
      description: 'The clouds part and the sun comes out! Boost your sign?',
      optionA: { label: 'Boost Sign ($2)', description: 'Spend $2, attract 3 extra customers' },
      optionB: { label: 'Save Money', description: 'No extra effect' },
      resolve: (choice) => {
        if (choice === 'A') {
          return {
            message: 'Your sign is gleaming! 3 extra customers headed your way!',
            cashChange: -2, reputationChange: 0, extraCustomers: 3,
            satisfactionPenalty: 0, satisfactionPenaltyCount: 0, supplyCost: 0,
          };
        }
        return {
          message: 'Enjoyed the sunshine without spending.',
          cashChange: 0, reputationChange: 0, extraCustomers: 0,
          satisfactionPenalty: 0, satisfactionPenaltyCount: 0, supplyCost: 0,
        };
      },
    },
  ];
}

export class EventSystem {
  static readonly EVENT_CHANCE = 0.20;
  static readonly MIDDAY_EVENT_CHANCE = 0.15;

  static getReputationFilteredEvents(reputation: number): RandomEvent[] {
    let pool = [...EVENTS];

    // Filter by reputation
    if (reputation < 30) {
      // Only negative events
      pool = pool.filter(e => e.reputationMod <= 0 || e.trafficMod <= 0);
    }

    if (reputation >= 60) {
      pool = pool.concat(POSITIVE_EVENTS);
    }

    if (reputation >= 80) {
      pool = pool.concat(PREMIUM_EVENTS);
    }

    return pool;
  }

  static rollForEvent(reputation: number = 50): RandomEvent | null {
    if (Math.random() > this.EVENT_CHANCE) return null;
    const pool = this.getReputationFilteredEvents(reputation);
    return pickRandom(pool);
  }

  static rollForMidDayEvent(quality: number, pricePerCup: number): MidDayEvent | null {
    if (Math.random() > this.MIDDAY_EVENT_CHANCE) return null;
    const events = createMidDayEvents(quality, pricePerCup);
    return pickRandom(events);
  }

  static applyEventToSupplies(event: RandomEvent, supplies: { lemons: number; sugar: number }): { lemons: number; sugar: number } {
    if (event.supplyMod === 0) return supplies;
    return {
      lemons: Math.max(0, supplies.lemons + event.supplyMod),
      sugar: Math.max(0, supplies.sugar + event.supplyMod),
    };
  }

  static getEvents(): RandomEvent[] {
    return [...EVENTS];
  }

  // --- Recurring Characters ---

  static checkRecurringVisit(
    day: number,
    reputation: number,
    quality: number,
    lastInspectorDay: number,
    lastBloggerDay: number,
  ): RecurringVisit | null {
    // Health Inspector: every 5 days starting day 5
    if (day >= 5 && day % 5 === 0 && day !== lastInspectorDay) {
      const passed = quality > 60;
      if (passed) {
        return {
          characterId: 'inspector',
          name: 'Health Inspector',
          description: 'The health inspector checked your stand and gave it a passing grade!',
          effect: '+5 Reputation',
          reputationChange: 5,
          trafficMod: 0,
        };
      } else {
        return {
          characterId: 'inspector',
          name: 'Health Inspector',
          description: 'The health inspector found issues with your stand. Traffic will drop for 2 days.',
          effect: '-10 Rep, -30% Traffic (2 days)',
          reputationChange: -10,
          trafficMod: 0,
          chainEffect: {
            id: 'inspector_warning',
            description: 'Inspector Warning: -30% traffic',
            daysRemaining: 2,
            trafficMod: -0.30,
            reputationMod: 0,
            priceMod: 0,
          },
        };
      }
    }

    // Food Blogger: rep >= 50, every 7 days
    if (reputation >= 50 && day >= 7 && (day - lastBloggerDay) >= 7) {
      return {
        characterId: 'blogger',
        name: 'Food Blogger',
        description: 'A popular food blogger is visiting your stand today!',
        effect: 'Traffic effect depends on satisfaction',
        reputationChange: 0,
        trafficMod: 0,
      };
    }

    return null;
  }

  static resolveBloggerVisit(avgSatisfaction: number): ChainEffect | null {
    if (avgSatisfaction >= 0.6) {
      return {
        id: 'blogger_positive',
        description: 'Blogger: Great review! +20% traffic',
        daysRemaining: 1,
        trafficMod: 0.20,
        reputationMod: 3,
        priceMod: 0,
      };
    } else {
      return {
        id: 'blogger_negative',
        description: 'Blogger: Bad review! -15% traffic',
        daysRemaining: 1,
        trafficMod: -0.15,
        reputationMod: -2,
        priceMod: 0,
      };
    }
  }

  static checkRivalSpawn(day: number, reputation: number, rivalActive: boolean): boolean {
    // Rival appears at rep >= 40, day >= 8, if not already active
    return !rivalActive && reputation >= 40 && day >= 8;
  }

  static checkRivalDefeated(rivalDaysOutperformed: number): boolean {
    return rivalDaysOutperformed >= 3;
  }

  // --- Chain Effects ---

  static tickChainEffects(effects: ChainEffect[]): ChainEffect[] {
    return effects
      .map(e => ({ ...e, daysRemaining: e.daysRemaining - 1 }))
      .filter(e => e.daysRemaining > 0);
  }

  static getChainTrafficMod(effects: ChainEffect[]): number {
    return effects.reduce((sum, e) => sum + e.trafficMod, 0);
  }

  static getChainReputationMod(effects: ChainEffect[]): number {
    return effects.reduce((sum, e) => sum + e.reputationMod, 0);
  }

  // TV Interview chain effect
  static createTVInterviewEffect(): ChainEffect {
    return {
      id: 'tv_interview_effect',
      description: 'TV Feature: +50% traffic',
      daysRemaining: 3,
      trafficMod: 0.50,
      reputationMod: 0,
      priceMod: 0,
    };
  }
}
