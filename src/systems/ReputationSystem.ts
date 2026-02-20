import { ReputationTier } from '../types/Enums';
import { clamp } from '../utils/MathUtils';

export class ReputationSystem {
  static updateReputation(currentRep: number, avgSatisfaction: number): number {
    // Satisfaction is 0-1, scale to 0-100 for comparison
    // Cap target so satisfaction alone can't push past 85 — need momentum/milestones for legendary
    const targetRep = Math.min(avgSatisfaction * 100, 85);
    const diff = targetRep - currentRep;
    // Slow climb, fast fall: good days inch up, bad days hit hard
    const factor = diff < 0 ? 0.20 : 0.08;
    // Natural daily decay — must earn reputation to keep it
    const decay = currentRep > 30 ? -0.5 : 0;
    const newRep = currentRep + diff * factor + decay;
    return clamp(Math.round(newRep * 10) / 10, 0, 100);
  }

  static getTier(reputation: number): ReputationTier {
    if (reputation <= 20) return ReputationTier.UNKNOWN;
    if (reputation <= 40) return ReputationTier.NEWCOMER;
    if (reputation <= 60) return ReputationTier.ESTABLISHED;
    if (reputation <= 80) return ReputationTier.POPULAR;
    return ReputationTier.LEGENDARY;
  }

  static getTierColor(reputation: number): number {
    if (reputation <= 20) return 0x9ca3af;
    if (reputation <= 40) return 0x60a5fa;
    if (reputation <= 60) return 0x4ade80;
    if (reputation <= 80) return 0xfbbf24;
    return 0xc084fc;
  }

  static updateMomentum(currentMomentum: number, avgSatisfaction: number): number {
    let momentum = currentMomentum;
    if (avgSatisfaction >= 0.7) {
      momentum += 1;
    } else if (avgSatisfaction >= 0.5) {
      // Mediocre days slowly lose momentum
      if (momentum > 0) momentum -= 0.5;
    } else if (avgSatisfaction < 0.4) {
      momentum -= 2;
    } else {
      // Decay toward 0
      if (momentum > 0) momentum -= 1;
      else if (momentum < 0) momentum += 0.5;
    }
    return clamp(Math.round(momentum * 10) / 10, -10, 10);
  }

  static getMomentumBonus(momentum: number): number {
    if (momentum >= 8) return 1.5;
    if (momentum >= 5) return 0.5;
    if (momentum <= -8) return -1.5;
    if (momentum <= -5) return -0.5;
    return 0;
  }

  static updateStreak(currentStreak: number, avgSatisfaction: number): number {
    if (avgSatisfaction >= 0.6) {
      return currentStreak >= 0 ? currentStreak + 1 : 1;
    } else if (avgSatisfaction < 0.4) {
      return currentStreak <= 0 ? currentStreak - 1 : -1;
    }
    return 0;
  }

  static checkMilestone(
    reputation: number,
    reached: Record<string, boolean>,
  ): { milestone: string; cashReward: number; repBonus: number } | null {
    const milestones: { key: string; threshold: number; cash: number; rep: number }[] = [
      { key: 'rep_40', threshold: 40, cash: 25, rep: 1 },
      { key: 'rep_60', threshold: 60, cash: 50, rep: 1 },
      { key: 'rep_80', threshold: 80, cash: 100, rep: 2 },
    ];

    for (const m of milestones) {
      if (reputation >= m.threshold && !reached[m.key]) {
        return { milestone: m.key, cashReward: m.cash, repBonus: m.rep };
      }
    }
    return null;
  }
}
