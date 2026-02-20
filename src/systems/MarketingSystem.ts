import { MarketingType } from '../types/Enums';
import { EconomySystem } from './EconomySystem';

export interface MarketingOption {
  type: MarketingType;
  name: string;
  cost: number;
  trafficBonus: number;
  description: string;
  unlockDay: number;
}

const MARKETING_OPTIONS: MarketingOption[] = [
  {
    type: MarketingType.NONE,
    name: 'No Marketing',
    cost: 0,
    trafficBonus: 0,
    description: 'Rely on foot traffic alone',
    unlockDay: 0,
  },
  {
    type: MarketingType.CARDBOARD_SIGN,
    name: 'Cardboard Sign',
    cost: 5,
    trafficBonus: 0.15,
    description: '+15% customer traffic',
    unlockDay: 1,
  },
  {
    type: MarketingType.FLYER_HANDOUT,
    name: 'Flyer Handout',
    cost: 15,
    trafficBonus: 0.30,
    description: '+30% customer traffic',
    unlockDay: 5,
  },
];

export class MarketingSystem {
  static getOptions(day: number, unlocks: { marketing: boolean; flyerMarketing: boolean }): MarketingOption[] {
    if (!unlocks.marketing) return [MARKETING_OPTIONS[0]];
    return MARKETING_OPTIONS.filter(opt => {
      if (opt.type === MarketingType.FLYER_HANDOUT && !unlocks.flyerMarketing) return false;
      return true;
    });
  }

  static getOption(type: MarketingType): MarketingOption {
    return MARKETING_OPTIONS.find(o => o.type === type)!;
  }

  static getTotalTrafficBonus(marketing: MarketingType, reputation: number): number {
    const marketingBonus = EconomySystem.getMarketingTrafficBonus(marketing);
    const womBonus = EconomySystem.getWordOfMouthBonus(reputation);
    return marketingBonus + womBonus;
  }
}
