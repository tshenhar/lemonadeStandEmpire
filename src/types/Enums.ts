export enum GamePhase {
  MORNING = 'morning',
  DAY = 'day',
  EVENING = 'evening',
}

export enum WeatherType {
  SUNNY_HOT = 'sunny_hot',
  SUNNY_WARM = 'sunny_warm',
  PARTLY_CLOUDY = 'partly_cloudy',
  OVERCAST = 'overcast',
  RAINY = 'rainy',
  STORMY = 'stormy',
}

export enum ReputationTier {
  UNKNOWN = 'Unknown',
  NEWCOMER = 'Newcomer',
  ESTABLISHED = 'Established',
  POPULAR = 'Popular',
  LEGENDARY = 'Legendary',
}

export enum MarketingType {
  NONE = 'none',
  CARDBOARD_SIGN = 'cardboard_sign',
  FLYER_HANDOUT = 'flyer_handout',
}

export enum Satisfaction {
  HAPPY = 'happy',
  NEUTRAL = 'neutral',
  SAD = 'sad',
}

export enum GameSpeed {
  NORMAL = 1,
  FAST = 2,
  FASTEST = 4,
}

export enum CustomerRequest {
  NONE = 'none',
  EXTRA_ICE = 'extra_ice',
  MORE_SUGAR = 'more_sugar',
  EXTRA_LEMONS = 'extra_lemons',
}

export enum CustomerSegment {
  REGULAR = 'regular',
  WORKER = 'worker',
  FAMILY = 'family',
  TOURIST = 'tourist',
  CRITIC = 'critic',
}
