import { CustomerSegment } from '../types/Enums';
import { ExpansionSystem } from './ExpansionSystem';

export class LoyaltySystem {
  static assignSegment(hour: number, reputation: number, standId?: string, day: number = 999): CustomerSegment {
    // Days 1-3: all customers are REGULAR (tutorial period)
    if (day <= 3) return CustomerSegment.REGULAR;

    // Build base weight map from time-of-day logic
    const weights: Record<CustomerSegment, number> = {
      [CustomerSegment.REGULAR]: 1.0,
      [CustomerSegment.WORKER]: 0.0,
      [CustomerSegment.FAMILY]: 0.0,
      [CustomerSegment.TOURIST]: 0.12,
      [CustomerSegment.CRITIC]: 0.0,
    };

    // Critics: rare, more likely at high reputation — unlocked day 8+
    if (day < 8) weights[CustomerSegment.CRITIC] = 0;
    else if (reputation >= 60) weights[CustomerSegment.CRITIC] = 0.03;

    // Workers: appear during lunch hours (11am-1pm)
    if (hour >= 11 && hour <= 13) weights[CustomerSegment.WORKER] = 0.55;

    // Families: mornings (8-10am) and evenings (4-6pm)
    if (hour <= 10 || hour >= 16) weights[CustomerSegment.FAMILY] = 0.50;

    // Apply stand affinity multipliers
    if (standId) {
      for (const segment of Object.values(CustomerSegment)) {
        weights[segment] *= ExpansionSystem.getSegmentAffinity(standId, segment);
      }
    }

    // Weighted random selection
    const totalWeight = Object.values(weights).reduce((sum, w) => sum + w, 0);
    let roll = Math.random() * totalWeight;

    for (const segment of Object.values(CustomerSegment)) {
      roll -= weights[segment];
      if (roll <= 0) return segment;
    }

    return CustomerSegment.REGULAR;
  }

  static isReturningCustomer(segment: CustomerSegment, loyalty: Record<CustomerSegment, number>): boolean {
    if (segment === CustomerSegment.TOURIST) return false; // tourists never return
    const loyaltyVal = loyalty[segment] || 0;
    const chance = loyaltyVal * 0.008; // 0-80% return chance
    return Math.random() < chance;
  }

  static updateLoyalty(
    loyalty: Record<CustomerSegment, number>,
    segment: CustomerSegment,
    satisfaction: number,
  ): Record<CustomerSegment, number> {
    const updated = { ...loyalty };
    const current = updated[segment] || 0;
    if (satisfaction >= 0.6) {
      updated[segment] = Math.min(100, current + 2);
    } else if (satisfaction < 0.4) {
      updated[segment] = Math.max(0, current - 3);
    }
    return updated;
  }

  static getLoyaltyBonus(
    segment: CustomerSegment,
    loyalty: Record<CustomerSegment, number>,
  ): { buyChanceBonus: number; satisfactionBonus: number } {
    if (segment === CustomerSegment.TOURIST) return { buyChanceBonus: 0, satisfactionBonus: 0 };
    const loyaltyVal = loyalty[segment] || 0;
    const factor = loyaltyVal / 100;
    return {
      buyChanceBonus: factor * 0.15,
      satisfactionBonus: factor * 0.10,
    };
  }

  static getSegmentLabel(segment: CustomerSegment): string {
    switch (segment) {
      case CustomerSegment.REGULAR: return 'Regular';
      case CustomerSegment.WORKER: return 'Worker';
      case CustomerSegment.FAMILY: return 'Family';
      case CustomerSegment.TOURIST: return 'Tourist';
      case CustomerSegment.CRITIC: return 'Critic';
    }
  }

  static getSegmentColor(segment: CustomerSegment): number {
    switch (segment) {
      case CustomerSegment.REGULAR: return 0x4ade80;
      case CustomerSegment.WORKER: return 0x60a5fa;
      case CustomerSegment.FAMILY: return 0xfbbf24;
      case CustomerSegment.TOURIST: return 0xf472b6;
      case CustomerSegment.CRITIC: return 0xc084fc;
    }
  }
}
