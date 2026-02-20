import { WeatherType } from '../types/Enums';
import { WeatherForecast } from '../types/GameState';
import { randomFloat, randomInt } from '../utils/MathUtils';

interface WeatherData {
  demandMult: number;
  tempMin: number;
  tempMax: number;
  idealIce: number;
  idealWater: number;
}

const WEATHER_DATA: Record<WeatherType, WeatherData> = {
  [WeatherType.SUNNY_HOT]:     { demandMult: 1.5, tempMin: 85, tempMax: 100, idealIce: 7, idealWater: 10 },
  [WeatherType.SUNNY_WARM]:    { demandMult: 1.2, tempMin: 72, tempMax: 84,  idealIce: 5, idealWater: 8 },
  [WeatherType.PARTLY_CLOUDY]: { demandMult: 1.0, tempMin: 65, tempMax: 80,  idealIce: 4, idealWater: 8 },
  [WeatherType.OVERCAST]:      { demandMult: 0.7, tempMin: 55, tempMax: 70,  idealIce: 3, idealWater: 7 },
  [WeatherType.RAINY]:         { demandMult: 0.3, tempMin: 50, tempMax: 65,  idealIce: 2, idealWater: 6 },
  [WeatherType.STORMY]:        { demandMult: 0.1, tempMin: 45, tempMax: 60,  idealIce: 1, idealWater: 5 },
};

// Markov transition probabilities
const TRANSITIONS: Record<WeatherType, Partial<Record<WeatherType, number>>> = {
  [WeatherType.SUNNY_HOT]:     { [WeatherType.SUNNY_HOT]: 0.4, [WeatherType.SUNNY_WARM]: 0.35, [WeatherType.PARTLY_CLOUDY]: 0.2, [WeatherType.OVERCAST]: 0.05 },
  [WeatherType.SUNNY_WARM]:    { [WeatherType.SUNNY_HOT]: 0.2, [WeatherType.SUNNY_WARM]: 0.35, [WeatherType.PARTLY_CLOUDY]: 0.3, [WeatherType.OVERCAST]: 0.1, [WeatherType.RAINY]: 0.05 },
  [WeatherType.PARTLY_CLOUDY]: { [WeatherType.SUNNY_WARM]: 0.2, [WeatherType.PARTLY_CLOUDY]: 0.3, [WeatherType.OVERCAST]: 0.3, [WeatherType.RAINY]: 0.15, [WeatherType.STORMY]: 0.05 },
  [WeatherType.OVERCAST]:      { [WeatherType.SUNNY_WARM]: 0.1, [WeatherType.PARTLY_CLOUDY]: 0.2, [WeatherType.OVERCAST]: 0.3, [WeatherType.RAINY]: 0.3, [WeatherType.STORMY]: 0.1 },
  [WeatherType.RAINY]:         { [WeatherType.PARTLY_CLOUDY]: 0.1, [WeatherType.OVERCAST]: 0.25, [WeatherType.RAINY]: 0.35, [WeatherType.STORMY]: 0.2, [WeatherType.SUNNY_WARM]: 0.1 },
  [WeatherType.STORMY]:        { [WeatherType.RAINY]: 0.4, [WeatherType.OVERCAST]: 0.3, [WeatherType.STORMY]: 0.2, [WeatherType.PARTLY_CLOUDY]: 0.1 },
};

export class WeatherSystem {
  static getWeatherData(weather: WeatherType): WeatherData {
    return WEATHER_DATA[weather];
  }

  static getDemandMultiplier(weather: WeatherType): number {
    return WEATHER_DATA[weather].demandMult;
  }

  static getIdealRecipe(weather: WeatherType): { lemons: number; sugar: number; water: number; ice: number } {
    const data = WEATHER_DATA[weather];
    // Hotter = more ice, more sugar for refreshment, more lemons for tartness
    const idealLemons = weather === WeatherType.SUNNY_HOT ? 5 :
                        weather === WeatherType.SUNNY_WARM ? 4 :
                        weather === WeatherType.PARTLY_CLOUDY ? 4 :
                        weather === WeatherType.OVERCAST ? 3 : 3;
    const idealSugar = weather === WeatherType.SUNNY_HOT ? 5 :
                       weather === WeatherType.SUNNY_WARM ? 4 :
                       weather === WeatherType.PARTLY_CLOUDY ? 4 : 3;
    return {
      lemons: idealLemons,
      sugar: idealSugar,
      water: data.idealWater,
      ice: data.idealIce,
    };
  }

  static generateNextWeather(current: WeatherType): WeatherType {
    const transitions = TRANSITIONS[current];
    const roll = Math.random();
    let cumulative = 0;
    for (const [weather, prob] of Object.entries(transitions)) {
      cumulative += prob!;
      if (roll <= cumulative) {
        return weather as WeatherType;
      }
    }
    return current;
  }

  static generateTemp(weather: WeatherType): number {
    const data = WEATHER_DATA[weather];
    return randomInt(data.tempMin, data.tempMax);
  }

  static generateForecast(currentWeather: WeatherType): WeatherForecast {
    const tomorrow = this.generateNextWeather(currentWeather);
    const dayAfter = this.generateNextWeather(tomorrow);
    return {
      today: currentWeather,
      tomorrow,
      dayAfter,
      todayTemp: this.generateTemp(currentWeather),
      tomorrowTemp: this.generateTemp(tomorrow),
      dayAfterTemp: this.generateTemp(dayAfter),
    };
  }

  static advanceDay(forecast: WeatherForecast): WeatherForecast {
    // Tomorrow becomes today, dayAfter becomes tomorrow, generate new dayAfter
    const newDayAfter = this.generateNextWeather(forecast.dayAfter);
    return {
      today: forecast.tomorrow,
      tomorrow: forecast.dayAfter,
      dayAfter: newDayAfter,
      todayTemp: forecast.tomorrowTemp,
      tomorrowTemp: forecast.dayAfterTemp,
      dayAfterTemp: this.generateTemp(newDayAfter),
    };
  }

  static getWeatherLabel(weather: WeatherType): string {
    switch (weather) {
      case WeatherType.SUNNY_HOT: return 'Sunny & Hot';
      case WeatherType.SUNNY_WARM: return 'Sunny & Warm';
      case WeatherType.PARTLY_CLOUDY: return 'Partly Cloudy';
      case WeatherType.OVERCAST: return 'Overcast';
      case WeatherType.RAINY: return 'Rainy';
      case WeatherType.STORMY: return 'Stormy';
    }
  }

  static getWeatherEmoji(weather: WeatherType): string {
    switch (weather) {
      case WeatherType.SUNNY_HOT: return '☀️';
      case WeatherType.SUNNY_WARM: return '🌤';
      case WeatherType.PARTLY_CLOUDY: return '⛅';
      case WeatherType.OVERCAST: return '☁️';
      case WeatherType.RAINY: return '🌧';
      case WeatherType.STORMY: return '⛈';
    }
  }

  static getPriceElasticity(weather: WeatherType): number {
    // Hot days = lower elasticity (customers tolerate higher prices)
    switch (weather) {
      case WeatherType.SUNNY_HOT: return 0.6;
      case WeatherType.SUNNY_WARM: return 0.8;
      case WeatherType.PARTLY_CLOUDY: return 1.0;
      case WeatherType.OVERCAST: return 1.3;
      case WeatherType.RAINY: return 1.6;
      case WeatherType.STORMY: return 2.0;
    }
  }
}
