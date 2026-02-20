import { GameState, StandLocation, ExpansionOffer } from '../types/GameState';
import { CustomerSegment } from '../types/Enums';

const AVAILABLE_LOCATIONS: StandLocation[] = [
  {
    id: 'town_park',
    name: 'Town Park',
    cost: 0,
    dailyRent: 0,
    trafficMultiplier: 1.0,
    purchased: true,
  },
  {
    id: 'main_street',
    name: 'Main Street',
    cost: 500,
    dailyRent: 10,
    trafficMultiplier: 1.3,
    purchased: false,
  },
  {
    id: 'beach_boardwalk',
    name: 'Beach Boardwalk',
    cost: 750,
    dailyRent: 15,
    trafficMultiplier: 1.5,
    purchased: false,
  },
  {
    id: 'school_district',
    name: 'School District',
    cost: 400,
    dailyRent: 8,
    trafficMultiplier: 1.1,
    purchased: false,
  },
  {
    id: 'business_district',
    name: 'Business District',
    cost: 1000,
    dailyRent: 20,
    trafficMultiplier: 1.4,
    purchased: false,
  },
];

export class ExpansionSystem {
  private static STAND_POSITIONS: Record<string, { x: number; y: number }> = {
    town_park:         { x: 480, y: 280 },
    main_street:       { x: 160, y: 260 },
    beach_boardwalk:   { x: 780, y: 150 },
    school_district:   { x: 180, y: 420 },
    business_district: { x: 760, y: 310 },
  };

  private static STAND_AFFINITIES: Record<string, Record<string, number>> = {
    town_park: {
      [CustomerSegment.REGULAR]: 1.2,
      [CustomerSegment.FAMILY]: 1.1,
      default: 1.0,
    },
    main_street: {
      [CustomerSegment.TOURIST]: 1.4,
      default: 0.9,
    },
    beach_boardwalk: {
      [CustomerSegment.TOURIST]: 1.6,
      [CustomerSegment.FAMILY]: 1.3,
      default: 0.8,
    },
    school_district: {
      [CustomerSegment.FAMILY]: 1.5,
      default: 0.9,
    },
    business_district: {
      [CustomerSegment.WORKER]: 1.6,
      [CustomerSegment.CRITIC]: 1.3,
      default: 0.8,
    },
  };

  private static PRIME_HOURS: Record<string, { startHour: number; endHour: number; bonus: number }> = {
    town_park:         { startHour: 10, endHour: 14, bonus: 0.20 },
    main_street:       { startHour: 12, endHour: 14, bonus: 0.30 },
    beach_boardwalk:   { startHour: 13, endHour: 17, bonus: 0.40 },
    school_district:   { startHour: 15, endHour: 17, bonus: 0.40 },
    business_district: { startHour: 11, endHour: 13, bonus: 0.60 },
  };

  static getSegmentAffinity(standId: string, segment: CustomerSegment): number {
    const affinities = this.STAND_AFFINITIES[standId];
    if (!affinities) return 1.0;
    return affinities[segment] ?? affinities['default'] ?? 1.0;
  }

  static getPrimeHourBonus(standId: string, hour: number): number {
    const prime = this.PRIME_HOURS[standId];
    if (!prime) return 0;
    if (hour >= prime.startHour && hour <= prime.endHour) return prime.bonus;
    return 0;
  }

  static getStandAffinityInfo(standId: string): { segment: string; multiplier: number }[] {
    const affinities = this.STAND_AFFINITIES[standId];
    if (!affinities) return [];
    return Object.entries(affinities)
      .filter(([key]) => key !== 'default')
      .map(([segment, multiplier]) => ({ segment, multiplier }));
  }

  static getStandPosition(id: string): { x: number; y: number } {
    return this.STAND_POSITIONS[id] || { x: 480, y: 280 };
  }

  static getMapScale(purchasedCount: number): number {
    if (purchasedCount <= 1) return 1.0;
    if (purchasedCount === 2) return 0.85;
    if (purchasedCount === 3) return 0.75;
    return 0.65;
  }

  /**
   * Check if an expansion offer should be generated this morning.
   * 30% chance per day starting on day 5, picks a random unpurchased location.
   */
  static checkForOffer(state: GameState): ExpansionOffer | null {
    if (state.day < 5) return null;

    // Check if existing offer is still valid
    if (state.expansionOffered && state.expansionOffered.expiresDay >= state.day) {
      return state.expansionOffered;
    }

    // Clear expired offers
    state.expansionOffered = null;

    // 30% chance of a new offer
    if (Math.random() > 0.3) return null;

    // Find unpurchased locations
    const ownedIds = new Set(state.stands.filter(s => s.purchased).map(s => s.id));
    const available = AVAILABLE_LOCATIONS.filter(loc => !ownedIds.has(loc.id));

    if (available.length === 0) return null;

    // Pick a random available location
    const location = { ...available[Math.floor(Math.random() * available.length)], purchased: false };
    const offer: ExpansionOffer = {
      location,
      expiresDay: state.day + 1, // offer lasts for 2 days (today and tomorrow)
    };

    return offer;
  }

  /**
   * Purchase a stand location. Deducts cost from cash and adds to stands.
   * Returns true if purchase was successful.
   */
  static purchaseStand(state: GameState, locationId: string): boolean {
    // Find the offer
    if (!state.expansionOffered || state.expansionOffered.location.id !== locationId) {
      return false;
    }

    const location = state.expansionOffered.location;

    // Check if player can afford it
    if (state.cash < location.cost) {
      return false;
    }

    // Check if already owned
    if (state.stands.some(s => s.id === locationId && s.purchased)) {
      return false;
    }

    // Deduct cost
    state.cash -= location.cost;

    // Add to stands
    state.stands.push({
      ...location,
      purchased: true,
    });

    // Clear the offer
    state.expansionOffered = null;

    return true;
  }

  /**
   * Get total daily rent from all purchased stands.
   */
  static getDailyRent(state: GameState): number {
    return state.stands
      .filter(s => s.purchased)
      .reduce((total, s) => total + s.dailyRent, 0);
  }

  /**
   * Get combined traffic multiplier from all purchased stands.
   * Multiple stands stack additively: base 1.0 + sum of bonus multipliers.
   * e.g. Town Park (1.0) + Main Street (1.3) = 1.0 + 0.3 = 1.3x total
   */
  static getTrafficMultiplier(state: GameState): number {
    const purchased = state.stands.filter(s => s.purchased);
    if (purchased.length <= 1) return 1.0;

    // Base location is 1.0x, each additional location adds its bonus above 1.0
    let multiplier = 1.0;
    for (const stand of purchased) {
      if (stand.id !== 'town_park') {
        multiplier += (stand.trafficMultiplier - 1.0);
      }
    }

    return multiplier;
  }

  /**
   * Estimate how many additional customers a location could bring per day.
   */
  static estimateAdditionalCustomers(state: GameState, location: StandLocation): number {
    if (state.daySummaries.length === 0) return 0;

    // Use recent average daily customers
    const recent = state.daySummaries.slice(-3);
    const avgCustomers = recent.reduce((sum, s) => sum + s.customersTotal, 0) / recent.length;

    // The new location's traffic bonus above 1.0
    const bonus = location.trafficMultiplier - 1.0;

    return Math.round(avgCustomers * bonus);
  }

  /**
   * Get all available (not yet purchased) locations for display.
   */
  static getAvailableLocations(state: GameState): StandLocation[] {
    const ownedIds = new Set(state.stands.filter(s => s.purchased).map(s => s.id));
    return AVAILABLE_LOCATIONS.filter(loc => !ownedIds.has(loc.id));
  }
}
