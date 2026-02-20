import { GameSpeed } from '../types/Enums';

export class TimeSystem {
  private currentHour: number = 8;
  private elapsedMs: number = 0;
  private speed: GameSpeed = GameSpeed.NORMAL;
  private paused: boolean = false;

  // ~7 real seconds per game hour at 1x speed
  private static readonly MS_PER_GAME_HOUR = 7000;
  private static readonly START_HOUR = 8;
  private static readonly END_HOUR = 18;

  reset(): void {
    this.currentHour = TimeSystem.START_HOUR;
    this.elapsedMs = 0;
    this.paused = false;
  }

  setSpeed(speed: GameSpeed): void {
    this.speed = speed;
  }

  getSpeed(): GameSpeed {
    return this.speed;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  isPaused(): boolean {
    return this.paused;
  }

  update(deltaMs: number): { hourChanged: boolean; dayOver: boolean; currentHour: number } {
    if (this.paused) {
      return { hourChanged: false, dayOver: false, currentHour: this.currentHour };
    }

    this.elapsedMs += deltaMs * this.speed;
    const newHour = TimeSystem.START_HOUR + this.elapsedMs / TimeSystem.MS_PER_GAME_HOUR;
    const oldFloor = Math.floor(this.currentHour);
    const newFloor = Math.floor(newHour);
    this.currentHour = newHour;

    const hourChanged = newFloor > oldFloor;
    const dayOver = newHour >= TimeSystem.END_HOUR;

    return {
      hourChanged,
      dayOver,
      currentHour: Math.min(newHour, TimeSystem.END_HOUR),
    };
  }

  getCurrentHour(): number {
    return this.currentHour;
  }

  getProgress(): number {
    return (this.currentHour - TimeSystem.START_HOUR) / (TimeSystem.END_HOUR - TimeSystem.START_HOUR);
  }

  getStartHour(): number {
    return TimeSystem.START_HOUR;
  }

  getEndHour(): number {
    return TimeSystem.END_HOUR;
  }
}
