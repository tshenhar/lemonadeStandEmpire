import Phaser from 'phaser';
import { GamePhase, GameSpeed, MarketingType, WeatherType, CustomerRequest, Satisfaction, CustomerSegment } from '../types/Enums';
import { GameState, DaySummary, createDefaultGameState } from '../types/GameState';
import { WeatherSystem } from '../systems/WeatherSystem';
import { RecipeSystem } from '../systems/RecipeSystem';
import { EconomySystem } from '../systems/EconomySystem';
import { CustomerSystem } from '../systems/CustomerSystem';
import { SupplySystem, SHOP_ITEMS } from '../systems/SupplySystem';
import { ReputationSystem } from '../systems/ReputationSystem';
import { MarketingSystem } from '../systems/MarketingSystem';
import { EventSystem, MidDayEvent } from '../systems/EventSystem';
import { LoyaltySystem } from '../systems/LoyaltySystem';
import { TimeSystem } from '../systems/TimeSystem';
import { SaveSystem } from '../systems/SaveSystem';
import { LoanSystem } from '../systems/LoanSystem';
import { ExpansionSystem } from '../systems/ExpansionSystem';
import { AudioSystem } from '../systems/AudioSystem';
import { HUD } from '../ui/HUD';
import { RecipePanel } from '../ui/RecipePanel';
import { PricingPanel } from '../ui/PricingPanel';
import { ShopPanel } from '../ui/ShopPanel';
import { SummaryPanel } from '../ui/SummaryPanel';
import { FeedbackPanel } from '../ui/FeedbackPanel';
import { ForecastPanel } from '../ui/ForecastPanel';
import { ExpansionPanel } from '../ui/ExpansionPanel';
import { FeatureIntroPanel, FeatureIntro } from '../ui/FeatureIntroPanel';
import { GameOverPanel } from '../ui/GameOverPanel';
import { LoanOfferPanel } from '../ui/LoanOfferPanel';
import { NotificationManager } from '../ui/NotificationManager';
import { LemonadeStand } from '../entities/LemonadeStand';
import { Customer } from '../entities/Customer';
import { formatMoney } from '../utils/FormatUtils';
import { FONT_FAMILY } from '../utils/FontUtils';
import { clamp } from '../utils/MathUtils';

// Queue system constants
const MAX_SERVING = 3;
const QUEUE_SPACING = 22;
const SERVICE_TIME_MS = 1172;

// Patience by customer segment (ms at 1x speed)
const SEGMENT_PATIENCE: Record<string, number> = {
  [CustomerSegment.WORKER]: 10000,
  [CustomerSegment.FAMILY]: 18000,
  [CustomerSegment.TOURIST]: 12000,
  [CustomerSegment.REGULAR]: 15000,
  [CustomerSegment.CRITIC]: 8000,
};

export class TownScene extends Phaser.Scene {
  private state!: GameState;
  private timeSystem!: TimeSystem;
  private hud!: HUD;
  private recipePanel!: RecipePanel;
  private pricingPanel!: PricingPanel;
  private shopPanel!: ShopPanel;
  private summaryPanel: SummaryPanel | null = null;
  private feedbackPanel: FeedbackPanel | null = null;
  private forecastPanel: ForecastPanel | null = null;
  private expansionPanel: ExpansionPanel | null = null;
  private notifications!: NotificationManager;
  private stands: Map<string, LemonadeStand> = new Map();
  private customers: Customer[] = [];
  private hourAccumulator: number = 0;
  private slot: number = 0;
  private dayStatsPanel: Phaser.GameObjects.Container | null = null;

  // Town visuals
  private townBg!: Phaser.GameObjects.Container;
  private weatherOverlay!: Phaser.GameObjects.Rectangle;
  private rainParticles: Phaser.GameObjects.Rectangle[] = [];
  private rainEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;

  // Morning UI
  private weatherBar: Phaser.GameObjects.Container | null = null;
  private morningPanel: Phaser.GameObjects.Container | null = null;
  private marketingPanel: Phaser.GameObjects.Container | null = null;
  private openButton: Phaser.GameObjects.Container | null = null;

  // Tutorial
  private tutorialOverlay: Phaser.GameObjects.Container | null = null;

  // Pause menu
  private pauseMenu: Phaser.GameObjects.Container | null = null;
  private wasPausedBeforeMenu: boolean = false;

  // Customer request system
  private activeRequestCustomer: Customer | null = null;
  private requestOverlay: Phaser.GameObjects.Container | null = null;
  private requestTimer: Phaser.Time.TimerEvent | null = null;

  // Mid-day events
  private midDayEventModal: Phaser.GameObjects.Container | null = null;
  private midDayEventFired: boolean = false;
  private satisfactionPenalty: number = 0;
  private satisfactionPenaltyCount: number = 0;
  private bloggerVisitToday: boolean = false;

  // New game flag (prevents auto-save until player manually saves)
  private isNewGame: boolean = false;

  // Closing time: day is over, but queued customers still finishing
  private isClosing: boolean = false;

  // Queue system
  private standQueues: Map<string, Customer[]> = new Map();
  private servingCount: Map<string, number> = new Map();

  // Loan offer
  private loanOfferPanel: LoanOfferPanel | null = null;

  // Feature intro system
  private featureIntroPanel: FeatureIntroPanel | null = null;
  private featureIntroQueue: FeatureIntro[] = [];

  constructor() {
    super({ key: 'TownScene' });
  }

  init(data: { slot: number; newGame: boolean }): void {
    // Clean up from any previous game
    this.time.removeAllEvents();
    this.customers.forEach(c => { if (c.active) c.destroy(); });
    this.customers = [];
    this.stands = new Map();
    this.hourAccumulator = 0;
    this.midDayEventFired = false;
    this.satisfactionPenalty = 0;
    this.satisfactionPenaltyCount = 0;
    this.bloggerVisitToday = false;
    this.wasPausedBeforeMenu = false;
    this.activeRequestCustomer = null;
    this.isClosing = false;

    // Destroy any lingering UI panels
    this.summaryPanel?.destroy(); this.summaryPanel = null;
    this.feedbackPanel?.destroy(); this.feedbackPanel = null;
    this.forecastPanel?.destroy(); this.forecastPanel = null;
    this.expansionPanel?.destroy(); this.expansionPanel = null;
    this.weatherBar?.destroy(); this.weatherBar = null;
    this.morningPanel?.destroy(); this.morningPanel = null;
    this.marketingPanel?.destroy(); this.marketingPanel = null;
    this.openButton?.destroy(); this.openButton = null;
    this.tutorialOverlay?.destroy(); this.tutorialOverlay = null;
    this.pauseMenu?.destroy(); this.pauseMenu = null;
    this.requestOverlay?.destroy(); this.requestOverlay = null;
    this.midDayEventModal?.destroy(); this.midDayEventModal = null;
    this.dayStatsPanel?.destroy(); this.dayStatsPanel = null;
    this.featureIntroPanel?.destroy(); this.featureIntroPanel = null;
    this.featureIntroQueue = [];
    this.loanOfferPanel?.destroy(); this.loanOfferPanel = null;

    // Reset rain particles
    this.rainParticles = [];
    this.rainEmitter = null;

    // Reset queue system
    this.standQueues = new Map();
    this.servingCount = new Map();

    // Now set up the new game state
    this.slot = data.slot || 0;
    this.isNewGame = data.newGame;
    if (data.newGame) {
      this.state = createDefaultGameState();
    } else {
      const loaded = SaveSystem.load(this.slot);
      this.state = loaded || createDefaultGameState();
    }
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#87ceeb');
    this.timeSystem = new TimeSystem();
    this.notifications = new NotificationManager(this);
    AudioSystem.init(this);
    AudioSystem.stopMusic();

    this.createTown();
    this.createStands();
    this.createWeatherOverlay();

    this.hud = new HUD(this, (speed: GameSpeed) => this.setSpeed(speed));

    this.recipePanel = new RecipePanel(this, this.state, (recipe) => {
      this.state.recipe = { ...recipe };
      this.recipePanel.updateDisplay(this.state);
      this.pricingPanel.updateDisplay(this.state);
    });

    this.pricingPanel = new PricingPanel(this, this.state, (price) => {
      this.state.pricePerCup = price;
      this.pricingPanel.updateDisplay(this.state);
    });

    this.shopPanel = new ShopPanel(this, this.state, (key, bulk) => {
      this.handleBuySupply(key, bulk);
    });

    // Speed control via keyboard (all speeds always available)
    this.input.keyboard!.on('keydown-ONE', () => this.setSpeed(GameSpeed.NORMAL));
    this.input.keyboard!.on('keydown-TWO', () => this.setSpeed(GameSpeed.FAST));
    this.input.keyboard!.on('keydown-THREE', () => this.setSpeed(GameSpeed.FASTEST));
    this.input.keyboard!.on('keydown-SPACE', () => {
      if (this.state.phase === GamePhase.DAY) {
        this.timeSystem.setPaused(!this.timeSystem.isPaused());
      }
    });
    this.input.keyboard!.on('keydown-ESC', () => {
      if (this.pauseMenu) {
        this.closePauseMenu();
      } else {
        this.showPauseMenu();
      }
    });

    this.enterPhase(this.state.phase);

    // Tutorial for day 1
    if (!this.state.tutorialComplete && this.state.day === 1 && this.state.tutorialStep === 0) {
      this.showTutorial(0);
    }
  }

  update(time: number, delta: number): void {
    this.hud.updateDisplay(this.state);
    this.notifications.update(delta);
    this.updateWeatherVisuals();

    // Update all customers
    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];
      if (c.active) {
        c.gameSpeedMultiplier = this.state.gameSpeed;
        c.update(time, delta);
      } else {
        this.customers.splice(i, 1);
      }
    }

    if (this.state.phase === GamePhase.DAY) {
      this.updateDayPhase(delta);
    }
  }

  // ─── TOWN RENDERING ────────────────────────────────────────────

  private createTown(): void {
    this.townBg = this.add.container(0, 0);

    // Grass background - tiled if available, solid color fallback
    if (this.textures.exists('grass-1')) {
      for (let gx = 0; gx < 960; gx += 32) {
        for (let gy = 0; gy < 640; gy += 32) {
          const keys = ['grass-1', 'grass-2', 'grass-3'];
          const key = keys[Math.floor(Math.random() * keys.length)];
          if (this.textures.exists(key)) {
            const tile = this.add.image(gx + 16, gy + 16, key);
            tile.setScale(2);
            this.townBg.add(tile);
          }
        }
      }
    } else {
      const grass = this.add.rectangle(480, 320, 960, 640, 0x7ec850);
      this.townBg.add(grass);
    }

    // Paths
    const mainPath = this.add.rectangle(480, 360, 960, 40, 0xd4a574);
    mainPath.setStrokeStyle(1, 0xc49a6c);
    this.townBg.add(mainPath);

    const vertPath = this.add.rectangle(480, 200, 40, 360, 0xd4a574);
    vertPath.setStrokeStyle(1, 0xc49a6c);
    this.townBg.add(vertPath);

    // Houses/Buildings - framing the lemonade stand at (480, 280)
    this.createBuilding(120, 140, 0xe74c3c, 'CAFE');    // top-left
    this.createBuilding(840, 140, 0x3498db, 'SHOP');     // top-right
    this.createBuilding(120, 290, 0x9b59b6, 'HOME');     // mid-left
    this.createBuilding(840, 290, 0xe67e22, 'HOME');     // mid-right

    // Trees - large decorative trees around the edges
    const treePositions: [number, number, string][] = [
      [40, 80, 'tree-1'], [200, 60, 'tree-2'],
      [760, 60, 'tree-1'], [920, 80, 'tree-2'],
      [40, 450, 'tree-2'], [920, 450, 'tree-1'],
      [300, 200, 'tree-1'], [660, 200, 'tree-2'],
    ];
    treePositions.forEach(([x, y, key]) => {
      if (this.textures.exists(key)) {
        const tree = this.add.image(x, y, key);
        tree.setScale(1.2);
        this.townBg.add(tree);
      } else {
        // Fallback procedural tree
        const trunk = this.add.rectangle(x, y + 10, 8, 20, 0x8B6914);
        this.townBg.add(trunk);
        const canopy = this.add.circle(x, y - 8, 16, 0x228B22);
        this.townBg.add(canopy);
      }
    });

    // Bushes and plants - around buildings and paths, NOT in bottom UI zone
    const decorPositions = [
      // Around left buildings
      [70, 180], [170, 190], [70, 330], [170, 330],
      // Around right buildings
      [790, 180], [890, 190], [790, 330], [890, 330],
      // Along the main path
      [300, 395], [400, 390], [560, 395], [660, 390],
      // Park area around lemonade stand
      [430, 250], [530, 250], [450, 310], [510, 310],
    ];
    decorPositions.forEach(([x, y], i) => {
      const bushKeys = ['bush-1', 'bush-2', 'plant-1', 'plant-2'];
      const key = bushKeys[i % bushKeys.length];
      if (this.textures.exists(key)) {
        const sprite = this.add.image(x, y, key);
        sprite.setScale(2);
        this.townBg.add(sprite);
      } else {
        const colors = [0xff6b6b, 0xffd93d, 0xff85a2, 0xc084fc];
        const flower = this.add.circle(x, y, 4, colors[i % 4]);
        this.townBg.add(flower);
      }
    });

    // Benches along path
    const bench1 = this.add.rectangle(350, 345, 24, 10, 0x8B6914);
    bench1.setStrokeStyle(1, 0x654321);
    this.townBg.add(bench1);
    const bench2 = this.add.rectangle(600, 345, 24, 10, 0x8B6914);
    bench2.setStrokeStyle(1, 0x654321);
    this.townBg.add(bench2);

    // Park area around lemonade stand - small decorative fence posts
    const fencePosts = [[420, 240], [540, 240], [420, 320], [540, 320]];
    fencePosts.forEach(([x, y]) => {
      const post = this.add.rectangle(x, y, 4, 8, 0x8B6914);
      post.setStrokeStyle(1, 0x654321);
      this.townBg.add(post);
    });

    this.townBg.setDepth(0);

    // Apply zoom when multiple stands
    const purchasedCount = this.state.stands.filter(s => s.purchased).length;
    if (purchasedCount > 1) {
      const scale = ExpansionSystem.getMapScale(purchasedCount);
      this.townBg.setScale(scale);
      this.townBg.setPosition(480 * (1 - scale), 320 * (1 - scale));
    }
  }

  private createStands(): void {
    // Destroy any existing stands
    this.stands.forEach(stand => stand.destroy());
    this.stands.clear();

    const purchased = this.state.stands.filter(s => s.purchased);
    const purchasedCount = purchased.length;
    const scale = ExpansionSystem.getMapScale(purchasedCount);

    for (const loc of purchased) {
      const pos = ExpansionSystem.getStandPosition(loc.id);
      let x = pos.x;
      let y = pos.y;

      // When zoomed out, adjust positions to match scaled townBg
      if (purchasedCount > 1) {
        x = 480 * (1 - scale) + pos.x * scale;
        y = 320 * (1 - scale) + pos.y * scale;
      }

      const stand = new LemonadeStand(this, x, y, loc.id, loc.name);
      stand.setDepth(10);

      if (purchasedCount > 1) {
        stand.setScale(scale);
      }

      this.stands.set(loc.id, stand);
    }
  }

  private regenerateMap(): void {
    // Destroy old visuals
    this.townBg.destroy();
    this.weatherOverlay.destroy();
    this.rainParticles.forEach(r => r.destroy());
    this.rainParticles = [];
    this.rainEmitter?.destroy();
    this.rainEmitter = null;

    // Rebuild
    this.createTown();
    this.createStands();
    this.createWeatherOverlay();
  }

  private createBuilding(x: number, y: number, color: number, label: string): void {
    const darken = (c: number, amt: number) => {
      const r = Math.max(0, ((c >> 16) & 0xff) - amt);
      const g = Math.max(0, ((c >> 8) & 0xff) - amt);
      const b = Math.max(0, (c & 0xff) - amt);
      return (r << 16) | (g << 8) | b;
    };

    // Building body
    const body = this.add.rectangle(x, y, 64, 52, color);
    body.setStrokeStyle(2, darken(color, 40));
    this.townBg.add(body);

    // Roof
    const roofColor = darken(color, 60);
    const roof = this.add.rectangle(x, y - 32, 72, 12, roofColor);
    roof.setStrokeStyle(1, darken(roofColor, 30));
    this.townBg.add(roof);
    // Roof peak
    const peak = this.add.triangle(x, y - 42, 0, 10, 20, 0, 40, 10, roofColor);
    this.townBg.add(peak);

    // Door
    const door = this.add.rectangle(x, y + 16, 14, 22, 0x654321);
    door.setStrokeStyle(1, 0x4a3015);
    this.townBg.add(door);
    // Door knob
    const knob = this.add.circle(x + 4, y + 16, 1.5, 0xfbbf24);
    this.townBg.add(knob);

    // Windows
    const window1 = this.add.rectangle(x - 18, y - 4, 12, 12, 0x87ceeb);
    window1.setStrokeStyle(2, 0x654321);
    this.townBg.add(window1);
    // Window cross
    this.townBg.add(this.add.rectangle(x - 18, y - 4, 1, 12, 0x654321));
    this.townBg.add(this.add.rectangle(x - 18, y - 4, 12, 1, 0x654321));

    const window2 = this.add.rectangle(x + 18, y - 4, 12, 12, 0x87ceeb);
    window2.setStrokeStyle(2, 0x654321);
    this.townBg.add(window2);
    this.townBg.add(this.add.rectangle(x + 18, y - 4, 1, 12, 0x654321));
    this.townBg.add(this.add.rectangle(x + 18, y - 4, 12, 1, 0x654321));

    // Label sign
    const signBg = this.add.rectangle(x, y - 48, label.length * 8 + 12, 12, 0x1e293b, 0.8);
    signBg.setStrokeStyle(1, 0xfbbf24);
    this.townBg.add(signBg);
    const text = this.add.text(x, y - 48, label, {
      fontSize: '6px', color: '#fbbf24', fontFamily: FONT_FAMILY,
    });
    text.setOrigin(0.5);
    this.townBg.add(text);
  }

  private createWeatherOverlay(): void {
    this.weatherOverlay = this.add.rectangle(480, 320, 960, 640, 0x000000, 0);
    this.weatherOverlay.setDepth(50);

    // Create raindrop texture for particle emitter
    if (!this.textures.exists('raindrop')) {
      const gfx = this.add.graphics();
      gfx.fillStyle(0x93c5fd, 0.7);
      gfx.fillRect(0, 0, 2, 8);
      gfx.generateTexture('raindrop', 2, 8);
      gfx.destroy();
    }

    // Create rain particle emitter (starts paused)
    this.rainEmitter = this.add.particles(0, -10, 'raindrop', {
      x: { min: 0, max: 960 },
      y: -10,
      speedY: { min: 250, max: 450 },
      speedX: { min: -20, max: 20 },
      lifespan: 1800,
      frequency: 40,
      quantity: 3,
      alpha: { start: 0.7, end: 0.2 },
      scale: { min: 0.5, max: 1.0 },
      emitting: false,
    });
    this.rainEmitter.setDepth(55);
  }

  private updateWeatherVisuals(): void {
    const weather = this.state.weatherForecast.today;
    const isDay = this.state.phase === GamePhase.DAY;

    switch (weather) {
      case WeatherType.SUNNY_HOT:
      case WeatherType.SUNNY_WARM:
        this.weatherOverlay.setFillStyle(0xffff00, 0.03);
        this.setRainIntensity(0);
        break;
      case WeatherType.PARTLY_CLOUDY:
        this.weatherOverlay.setFillStyle(0x000000, 0);
        this.setRainIntensity(0);
        break;
      case WeatherType.OVERCAST:
        this.weatherOverlay.setFillStyle(0x475569, 0.15);
        this.setRainIntensity(0);
        break;
      case WeatherType.RAINY:
        this.weatherOverlay.setFillStyle(0x1e3a5f, 0.25);
        this.setRainIntensity(isDay ? 1 : 0);
        break;
      case WeatherType.STORMY:
        this.weatherOverlay.setFillStyle(0x0f172a, 0.35);
        this.setRainIntensity(isDay ? 2 : 0);
        break;
    }

    // Clean up legacy rain particles (backward compat)
    for (let i = this.rainParticles.length - 1; i >= 0; i--) {
      const drop = this.rainParticles[i];
      drop.y += 8;
      if (drop.y > 650) {
        drop.destroy();
        this.rainParticles.splice(i, 1);
      }
    }
  }

  private setRainIntensity(level: number): void {
    if (!this.rainEmitter) return;
    if (level === 0) {
      this.rainEmitter.stop();
    } else if (level === 1) {
      this.rainEmitter.setFrequency(50, 2);
      this.rainEmitter.start();
    } else {
      // Stormy: heavier rain
      this.rainEmitter.setFrequency(25, 4);
      this.rainEmitter.start();
    }
  }

  // ─── PHASE MANAGEMENT ──────────────────────────────────────────

  private enterPhase(phase: GamePhase): void {
    this.state.phase = phase;
    this.clearPhaseUI();

    switch (phase) {
      case GamePhase.MORNING:
        this.enterMorning();
        break;
      case GamePhase.DAY:
        this.enterDay();
        break;
      case GamePhase.EVENING:
        this.enterEvening();
        break;
    }
  }

  private clearPhaseUI(): void {
    this.weatherBar?.destroy();
    this.weatherBar = null;
    this.morningPanel?.destroy();
    this.morningPanel = null;
    this.marketingPanel?.destroy();
    this.marketingPanel = null;
    this.openButton?.destroy();
    this.openButton = null;
    this.dayStatsPanel?.destroy();
    this.dayStatsPanel = null;
    this.summaryPanel?.destroy();
    this.summaryPanel = null;
    this.feedbackPanel?.destroy();
    this.feedbackPanel = null;
    this.forecastPanel?.destroy();
    this.forecastPanel = null;
    this.expansionPanel?.destroy();
    this.expansionPanel = null;

    // Clean up request/event/feature-intro UI
    this.dismissRequestUI();
    this.activeRequestCustomer = null;
    this.midDayEventModal?.destroy();
    this.midDayEventModal = null;
    this.featureIntroPanel?.destroy();
    this.featureIntroPanel = null;
    this.featureIntroQueue = [];
    this.loanOfferPanel?.destroy();
    this.loanOfferPanel = null;

    // Hide persistent panels so they don't appear behind overlays (e.g. evening summary)
    this.recipePanel.setVisible(false);
    this.pricingPanel.setVisible(false);
    this.shopPanel.setVisible(false);
  }

  // ─── MORNING PHASE ─────────────────────────────────────────────

  private enterMorning(): void {
    this.timeSystem.reset();
    this.bloggerVisitToday = false;

    // Generate weather for new day (not day 1 which has default weather)
    if (this.state.day > 1) {
      this.state.weatherForecast = WeatherSystem.advanceDay(this.state.weatherForecast);
    }

    // Tick chain effects (reduce days, remove expired) — unlocked day 8+
    if (this.state.day >= 8) {
      this.state.activeChainEffects = EventSystem.tickChainEffects(this.state.activeChainEffects);
      if (this.state.activeChainEffects.length > 0) {
        const chainRepMod = EventSystem.getChainReputationMod(this.state.activeChainEffects);
        if (chainRepMod !== 0) {
          this.state.reputation = clamp(this.state.reputation + chainRepMod, 0, 100);
        }
      }

      // Show active chain effects
      for (const effect of this.state.activeChainEffects) {
        this.time.delayedCall(300, () => {
          this.notifications.show(`Active: ${effect.description} (${effect.daysRemaining}d)`, 0xc084fc, 4000);
        });
      }
    }

    // Calculate dynamic supply prices — unlocked day 6+
    if (this.state.day >= 6) {
      this.state.supplyPriceMultipliers = SupplySystem.calculateDailyPrices(
        this.state.weatherForecast.today,
        this.state.activeEvent,
      );

      // Apply inventory pressure to supply prices
      const inventoryPressure = SupplySystem.calculateInventoryPressure(this.state.supplies);
      for (const key of Object.keys(inventoryPressure)) {
        this.state.supplyPriceMultipliers[key] *= inventoryPressure[key];
        this.state.supplyPriceMultipliers[key] = Math.round(this.state.supplyPriceMultipliers[key] * 100) / 100;
      }
    } else {
      this.state.supplyPriceMultipliers = { lemons: 1, sugar: 1, water: 1, ice: 1 };
    }

    // Check recurring character visits
    const quality = RecipeSystem.calculateQuality(this.state.recipe, this.state.weatherForecast.today);
    const recurringVisit = EventSystem.checkRecurringVisit(
      this.state.day, this.state.reputation, quality,
      this.state.lastInspectorDay, this.state.lastBloggerDay,
    );
    if (recurringVisit) {
      if (recurringVisit.characterId === 'inspector') {
        this.state.lastInspectorDay = this.state.day;
      } else if (recurringVisit.characterId === 'blogger') {
        this.state.lastBloggerDay = this.state.day;
        this.bloggerVisitToday = true;
      }
      this.state.reputation = clamp(this.state.reputation + recurringVisit.reputationChange, 0, 100);
      if (recurringVisit.chainEffect) {
        this.state.activeChainEffects.push(recurringVisit.chainEffect);
      }
      this.time.delayedCall(800, () => {
        this.notifications.show(
          `${recurringVisit.name}: ${recurringVisit.description}`,
          0xc084fc, 5000,
        );
      });
    }

    // Check rival spawn
    if (EventSystem.checkRivalSpawn(this.state.day, this.state.reputation, this.state.rivalActive)) {
      this.state.rivalActive = true;
      this.state.rivalDaysOutperformed = 0;
      this.time.delayedCall(1200, () => {
        this.notifications.show(
          'A rival lemonade stand has opened nearby! Outperform them 3 days to drive them away. (-10% traffic)',
          0xef4444, 6000,
        );
      });
    }

    // Recipe mastery tracking — unlocked day 4+
    if (this.state.day >= 4) {
      if (this.state.previousRecipe && RecipeSystem.isSameRecipe(this.state.recipe, this.state.previousRecipe)) {
        this.state.recipeMasteryDays++;
      } else {
        this.state.recipeMasteryDays = 0;
      }

      // Check recipe discovery
      const discovery = RecipeSystem.checkDiscovery(this.state.recipe, this.state.discoveredRecipes);
      if (discovery) {
        this.state.discoveredRecipes.push(discovery);
        const variantInfo = RecipeSystem.getVariantInfo(discovery);
        this.time.delayedCall(1500, () => {
          this.notifications.show(
            `New recipe discovered: ${variantInfo?.name || discovery}!`,
            0xfbbf24, 5000,
          );
        });
      }
      this.state.activeRecipeVariant = RecipeSystem.detectVariant(this.state.recipe);
    }

    // Roll for event (reputation-filtered) — unlocked day 6+
    if (this.state.day >= 6) {
      this.state.activeEvent = EventSystem.rollForEvent(this.state.reputation);
      if (this.state.activeEvent) {
        // Apply immediate supply effects
        if (this.state.activeEvent.supplyMod !== 0) {
          const result = EventSystem.applyEventToSupplies(this.state.activeEvent, this.state.supplies);
          this.state.supplies.lemons = result.lemons;
          this.state.supplies.sugar = result.sugar;
        }
        this.time.delayedCall(500, () => {
          this.notifications.show(
            `📰 ${this.state.activeEvent!.name}: ${this.state.activeEvent!.description}`,
            0xfbbf24,
            5000,
          );
        });
      }
    } else {
      this.state.activeEvent = null;
    }

    // Update price stubbornness tracking
    this.updatePriceStubbornness();

    // Update marketing carryover from previous day — unlocked day 6+
    if (this.state.day >= 6) {
      this.updateMarketingCarryover();
    } else {
      this.state.marketingCarryover = 0;
    }

    // Reset daily counters
    this.state.cupsSoldToday = 0;
    this.state.revenueToday = 0;
    this.state.customersToday = 0;
    this.state.satisfactionToday = [];
    this.state.customerFeedbacks = [];
    this.state.nonBuyerFeedbacks = [];
    this.state.currentHour = 8;
    this.state.returningCustomersToday = 0;

    // Loan: apply daily interest, check default, offer if eligible
    if (this.state.activeLoan) {
      this.state.activeLoan = LoanSystem.applyDailyInterest(this.state.activeLoan);
      if (LoanSystem.checkDefault(this.state.activeLoan)) {
        this.state.reputation = clamp(this.state.reputation - 10, 0, 100);
        this.state.activeLoan = null;
        this.notifications.show('Loan defaulted! Debt forgiven but reputation -10', 0xef4444, 5000);
      }
    }

    // Game over: player already has a loan and cash is still negative
    if (this.state.activeLoan && this.state.cash < 0) {
      this.showGameOver();
      return;
    }

    if (this.state.cash < 0 && !this.state.activeLoan) {
      const offer = LoanSystem.generateOffer(this.state);
      this.loanOfferPanel = new LoanOfferPanel(
        this, offer.amount, offer.interestRate, offer.repaymentRate,
        () => {
          // Accept
          this.state.activeLoan = {
            principal: offer.amount,
            balance: offer.amount,
            interestRate: offer.interestRate,
            dayTaken: this.state.day,
            repaymentRate: offer.repaymentRate,
          };
          this.state.cash = Math.round((this.state.cash + offer.amount) * 100) / 100;
          this.loanOfferPanel?.destroy();
          this.loanOfferPanel = null;
          this.hud.updateDisplay(this.state);
          this.notifications.show(`Loan accepted: +${formatMoney(offer.amount)}`, 0x4ade80, 3000);
        },
        () => {
          // Decline
          this.loanOfferPanel?.destroy();
          this.loanOfferPanel = null;
        },
      );
    }

    // Check unlocks BEFORE showing panels so marketing/forecast are available immediately
    this.checkUnlocks();

    // Check for feature introduction modals
    this.checkFeatureIntros();

    // Show panels
    this.recipePanel.setVisible(true);
    this.recipePanel.updateDisplay(this.state);
    this.pricingPanel.setVisible(true);
    this.pricingPanel.updateDisplay(this.state);
    this.shopPanel.setVisible(true);
    this.shopPanel.updateDisplay(this.state);

    // Show marketing panel
    if (this.state.unlocks.marketing || this.state.day >= 3) {
      this.showMarketingPanel();
    }

    // Show forecast
    if (this.state.unlocks.weatherForecast || this.state.day >= 3) {
      this.showForecastToast();
    }

    // Show profit forecast panel (day >= 3 and has history)
    if (this.state.day >= 3 && this.state.daySummaries.length >= 2) {
      this.forecastPanel = new ForecastPanel(this, this.state);
    }

    // Check for expansion offer (day >= 5)
    if (this.state.day >= 5) {
      const offer = ExpansionSystem.checkForOffer(this.state);
      if (offer) {
        this.state.expansionOffered = offer;
        this.time.delayedCall(800, () => {
          if (this.state.phase !== GamePhase.MORNING) return;
          this.expansionPanel = new ExpansionPanel(this, this.state, offer, () => {
            this.expansionPanel?.destroy();
            this.expansionPanel = null;
            this.regenerateMap();
          });
        });
      }
    }

    // Open for Business button
    this.createOpenButton();
  }

  /**
   * Track price stubbornness: if customers complained about price and player
   * did not lower it, increment the counter. Otherwise reset.
   */
  private updatePriceStubbornness(): void {
    if (this.state.daySummaries.length === 0) return;

    const lastSummary = this.state.daySummaries[this.state.daySummaries.length - 1];

    // Check if there were "too expensive" signals: low conversion + low satisfaction
    const hadPriceComplaints = lastSummary.customersTotal > 0 &&
      (lastSummary.cupsSold / lastSummary.customersTotal < 0.35 ||
       lastSummary.avgSatisfaction < 0.35);

    if (hadPriceComplaints) {
      // Did the player lower the price since last day?
      if (this.state.pricePerCup >= this.state.previousDayPrice) {
        // Price was not lowered despite complaints
        this.state.priceStubbornnessDays++;
      } else {
        // Player responded to feedback
        this.state.priceStubbornnessDays = Math.max(0, this.state.priceStubbornnessDays - 2);
      }
    } else {
      // No complaints, gradually reduce stubbornness
      this.state.priceStubbornnessDays = Math.max(0, this.state.priceStubbornnessDays - 1);
    }

    // Save current price for next day comparison
    this.state.previousDayPrice = this.state.pricePerCup;
  }

  /**
   * If marketing was used the previous day, carry over a small traffic bonus (+5%).
   */
  private updateMarketingCarryover(): void {
    if (this.state.daySummaries.length === 0) {
      this.state.marketingCarryover = 0;
      return;
    }

    const lastSummary = this.state.daySummaries[this.state.daySummaries.length - 1];
    // If marketing was used (cost > 0), give a 5% carryover bonus
    if (lastSummary.costMarketing > 0) {
      this.state.marketingCarryover = 0.05;
    } else {
      this.state.marketingCarryover = 0;
    }
  }

  private showMarketingPanel(): void {
    this.marketingPanel = this.add.container(480, 430);
    this.marketingPanel.setDepth(200);
    this.marketingPanel.setScrollFactor(0);

    const options = MarketingSystem.getOptions(this.state.day, this.state.unlocks);

    options.forEach((opt, i) => {
      const x = (i - (options.length - 1) / 2) * 120;
      const isSelected = opt.type === this.state.marketing;
      const bg = this.add.rectangle(x, 0, 110, 28, isSelected ? 0x4ade80 : 0x334155);
      bg.setStrokeStyle(1, isSelected ? 0x22c55e : 0x475569);
      bg.setInteractive({ useHandCursor: true });

      bg.on('pointerdown', () => {
        this.state.marketing = opt.type;
        this.marketingPanel?.destroy();
        this.showMarketingPanel();
      });

      const label = this.add.text(x, -4, opt.name, {
        fontSize: '7px',
        color: isSelected ? '#000000' : '#e2e8f0',
        fontFamily: FONT_FAMILY,
        align: 'center',
      });
      label.setOrigin(0.5);

      const cost = this.add.text(x, 6, opt.cost > 0 ? formatMoney(opt.cost) + '/day' : 'Free', {
        fontSize: '6px',
        color: isSelected ? '#1a1a1a' : '#94a3b8',
        fontFamily: FONT_FAMILY,
        align: 'center',
      });
      cost.setOrigin(0.5);

      this.marketingPanel!.add([bg, label, cost]);
    });
  }

  private showForecastToast(): void {
    // Persistent weather bar that stays during the entire morning phase
    this.weatherBar?.destroy();

    const f = this.state.weatherForecast;
    this.weatherBar = this.add.container(480, 52);
    this.weatherBar.setDepth(150);
    this.weatherBar.setScrollFactor(0);

    const bg = this.add.rectangle(0, 0, 500, 20, 0x0f172a, 0.85);
    bg.setStrokeStyle(1, 0x60a5fa);
    this.weatherBar.add(bg);

    const msg = `Today ${WeatherSystem.getWeatherEmoji(f.today)} ${f.todayTemp}F` +
      `  |  Tomorrow ${WeatherSystem.getWeatherEmoji(f.tomorrow)} ${f.tomorrowTemp}F` +
      `  |  Day After ${WeatherSystem.getWeatherEmoji(f.dayAfter)} ${f.dayAfterTemp}F`;

    const text = this.add.text(0, 0, msg, {
      fontSize: '7px',
      color: '#93c5fd',
      fontFamily: FONT_FAMILY,
    });
    text.setOrigin(0.5);
    this.weatherBar.add(text);
  }

  private createOpenButton(): void {
    this.openButton = this.add.container(480, 610);
    this.openButton.setDepth(300);
    this.openButton.setScrollFactor(0);

    const bg = this.add.rectangle(0, 0, 180, 28, 0x4ade80);
    bg.setStrokeStyle(2, 0x22c55e);
    bg.setInteractive({ useHandCursor: true });

    bg.on('pointerover', () => { bg.setFillStyle(0x22c55e); AudioSystem.playSFX('sfx-select', 0.3); });
    bg.on('pointerout', () => bg.setFillStyle(0x4ade80));
    bg.on('pointerdown', () => {
      AudioSystem.playSFX('sfx-enter');
      // Check if we have enough supplies
      if (!SupplySystem.canMakePitcher(this.state.supplies, this.state.recipe)) {
        // Give specific feedback about what's missing
        const s = this.state.supplies;
        const r = this.state.recipe;
        const missing: string[] = [];
        if (s.lemons < r.lemons) missing.push(`Lemons (have ${s.lemons}, need ${r.lemons})`);
        if (s.sugar < r.sugar) missing.push(`Sugar (have ${s.sugar}, need ${r.sugar})`);
        if (s.water < r.water) missing.push(`Water (have ${s.water}, need ${r.water})`);
        if (s.ice < r.ice) missing.push(`Ice (have ${s.ice}, need ${r.ice})`);
        this.notifications.show(`Need more: ${missing.join(', ')}. Buy supplies or adjust recipe!`, 0xef4444, 4000);
        return;
      }
      this.enterPhase(GamePhase.DAY);
    });

    const label = this.add.text(0, 0, 'Open for Business', {
      fontSize: '8px', color: '#000000', fontFamily: FONT_FAMILY, fontStyle: 'bold',
    });
    label.setOrigin(0.5);

    this.openButton.add([bg, label]);
  }

  // ─── DAY PHASE ─────────────────────────────────────────────────

  private enterDay(): void {
    this.recipePanel.setVisible(false);
    this.pricingPanel.setVisible(false);
    this.shopPanel.setVisible(false);

    this.timeSystem.reset();
    this.timeSystem.setSpeed(this.state.gameSpeed);

    // Reset mid-day event flag and satisfaction penalty
    this.midDayEventFired = false;
    this.satisfactionPenalty = 0;
    this.satisfactionPenaltyCount = 0;

    // Reset queue system for new day
    this.standQueues = new Map();
    this.servingCount = new Map();

    // Play weather-appropriate music
    const weather = this.state.weatherForecast.today;
    if (weather === WeatherType.RAINY || weather === WeatherType.STORMY || weather === WeatherType.OVERCAST) {
      AudioSystem.playMusic('music-rainy');
    } else {
      AudioSystem.playMusic('music-sunny');
    }

    AudioSystem.playSFX('sfx-enter');

    // Deduct marketing cost upfront
    const marketingCost = EconomySystem.getMarketingCost(this.state.marketing);
    this.state.cash -= marketingCost;

    // Deduct daily rent from all stands
    const rentCost = ExpansionSystem.getDailyRent(this.state);
    if (rentCost > 0) {
      this.state.cash -= rentCost;
    }

    // Initialize per-stand supplies
    const purchasedIds = this.state.stands.filter(s => s.purchased).map(s => s.id);
    this.state.standSupplies = SupplySystem.splitSupplies(this.state.supplies, purchasedIds);
    this.state.cupsSoldPerStand = {};
    purchasedIds.forEach(id => { this.state.cupsSoldPerStand[id] = 0; });

    this.showDayStats();

    // Spawn the first wave of customers immediately at 8 AM.
    // Without this, hourChanged only fires when the clock ticks from 8 to 9,
    // leaving a ~7 second gap with no customers at the start of the day.
    this.spawnCustomersForHour();

    // Tutorial check (day 3 marketing tutorial shows at start of day)
    if (!this.state.tutorialComplete && this.state.day === 3 && this.state.tutorialStep < 2) {
      this.time.delayedCall(500, () => this.showTutorial(2));
    }
  }

  private showDayStats(): void {
    this.dayStatsPanel = this.add.container(480, 600);
    this.dayStatsPanel.setDepth(200);
    this.dayStatsPanel.setScrollFactor(0);

    const bg = this.add.rectangle(0, 0, 400, 32, 0x1e293b, 0.85);
    bg.setStrokeStyle(1, 0x475569);
    this.dayStatsPanel.add(bg);

    const stats = this.add.text(0, 0, '', {
      fontSize: '11px', color: '#e2e8f0', fontFamily: FONT_FAMILY,
    });
    stats.setOrigin(0.5);
    stats.setName('statsText');
    this.dayStatsPanel.add(stats);
  }

  private updateDayPhase(delta: number): void {
    // If closing, wait for all queued/serving customers to finish
    if (this.isClosing) {
      const hasAtStand = this.customers.some(c =>
        c.active && c.getCustomerState() === 'at_stand',
      );
      if (!hasAtStand) {
        this.isClosing = false;
        this.enterPhase(GamePhase.EVENING);
      }
      return;
    }

    const result = this.timeSystem.update(delta);
    this.state.currentHour = result.currentHour;

    if (result.dayOver) {
      // Stop spawning new customers and cancel all pending service timers
      this.time.removeAllEvents();

      // Clear queues — we won't serve new customers after closing
      this.standQueues.clear();
      // Reset servingCount — it may be desynced from killed timers
      this.servingCount.clear();

      // Keep only at_stand customers (who already had completeSale and onLeaveStand set).
      // Destroy everyone else — walking, queued, or walking_to_stand customers whose
      // startServiceTimer was killed by removeAllEvents above.
      for (let i = this.customers.length - 1; i >= 0; i--) {
        const c = this.customers[i];
        if (!c.active || c.getCustomerState() !== 'at_stand') {
          if (c.active) c.destroy();
          this.customers.splice(i, 1);
        }
      }

      // Check if anyone is still at the stand showing their reaction
      const hasAtStand = this.customers.some(c => c.active && c.getCustomerState() === 'at_stand');
      if (hasAtStand) {
        this.isClosing = true;
        this.notifications.show('Closing time! Serving remaining customers...', 0xfbbf24);
      } else {
        this.enterPhase(GamePhase.EVENING);
      }
      return;
    }

    if (result.hourChanged) {
      this.spawnCustomersForHour();

      // Check for mid-day event (once per day, between hours 10-14) — unlocked day 6+
      if (this.state.day >= 6 && !this.midDayEventFired && result.currentHour >= 10 && result.currentHour <= 14 && !this.midDayEventModal) {
        const quality = RecipeSystem.calculateQuality(this.state.recipe, this.state.weatherForecast.today);
        const midDayEvent = EventSystem.rollForMidDayEvent(quality, this.state.pricePerCup);
        if (midDayEvent) {
          this.midDayEventFired = true;
          this.showMidDayEventModal(midDayEvent);
        }
      }
    }

    // Check if all stands are out of supplies
    const allExhausted = this.state.standSupplies.length > 0 &&
      this.state.standSupplies.every(ss => ss.exhausted);
    if (allExhausted && this.customers.length === 0) {
      this.notifications.show('All stands out of supplies! Closing early.', 0xef4444);
      this.enterPhase(GamePhase.EVENING);
      return;
    }

    // Update day stats display
    if (this.dayStatsPanel) {
      const statsText = this.dayStatsPanel.getByName('statsText') as Phaser.GameObjects.Text;
      if (statsText) {
        const revenue = this.state.revenueToday;
        statsText.setText(
          `☕ ${this.state.cupsSoldToday} cups | 💰 ${formatMoney(revenue)} | 👥 ${this.state.customersToday} visitors`
        );
      }
    }
  }

  private spawnCustomersForHour(): void {
    const weather = this.state.weatherForecast.today;
    let eventTrafficMod = this.state.activeEvent?.trafficMod || 0;
    // Add chain effect traffic modifiers
    eventTrafficMod += EventSystem.getChainTrafficMod(this.state.activeChainEffects);
    // Add rival penalty
    if (this.state.rivalActive) {
      eventTrafficMod -= 0.10;
    }
    const trafficMult = ExpansionSystem.getTrafficMultiplier(this.state);
    const baseCount = CustomerSystem.getCustomersThisHour(
      weather, this.state.marketing, this.state.reputation, eventTrafficMod,
      this.state.marketingCarryover, trafficMult,
    );

    // Get list of non-exhausted stand IDs
    const activeStandIds = this.state.standSupplies
      .filter(ss => !ss.exhausted)
      .map(ss => ss.standId);

    if (activeStandIds.length === 0) return;

    // Build per-stand spawn list: distribute base customers evenly, then add prime-hour bonuses
    const spawnList: string[] = [];
    const perStandBase = Math.floor(baseCount / activeStandIds.length);
    const remainder = baseCount % activeStandIds.length;

    for (let s = 0; s < activeStandIds.length; s++) {
      const standId = activeStandIds[s];
      const count = perStandBase + (s < remainder ? 1 : 0);
      for (let i = 0; i < count; i++) {
        spawnList.push(standId);
      }
      // Add prime-hour bonus customers for this stand
      const primeBonus = ExpansionSystem.getPrimeHourBonus(standId, this.state.currentHour);
      if (primeBonus > 0) {
        const bonusCount = Math.round(perStandBase * primeBonus);
        for (let i = 0; i < bonusCount; i++) {
          spawnList.push(standId);
        }
      }
    }

    for (let i = 0; i < spawnList.length; i++) {
      const standId = spawnList[i];
      this.time.delayedCall(i * 800, () => {
        if (this.state.phase !== GamePhase.DAY) return;
        // Verify this stand is still active
        const ss = this.state.standSupplies.find(s => s.standId === standId);
        if (!ss || ss.exhausted) return;
        this.spawnSingleCustomer(standId);
      });
    }
  }

  private spawnSingleCustomer(standId: string = 'town_park'): void {
    // Check per-stand supplies
    const standSupply = this.state.standSupplies.find(ss => ss.standId === standId);
    if (standSupply && standSupply.exhausted) return;
    if (standSupply && !SupplySystem.canMakePitcher(standSupply.supplies, this.state.recipe)) {
      standSupply.exhausted = true;
      const standLoc = this.state.stands.find(s => s.id === standId);
      this.notifications.show(`Stand at ${standLoc?.name || standId} is out of supplies!`, 0xef4444, 3000);
      return;
    }

    const stand = this.stands.get(standId);
    const servicePoint = stand ? stand.getServicePoint() : { x: 480, y: 310 };

    const startX = Math.random() > 0.5 ? -20 : 980;
    const startY = servicePoint.y + Phaser.Math.Between(-20, 20);

    const customer = new Customer(this, startX, startY);
    customer.setDepth(20);
    customer.assignedStandId = standId;

    // Assign customer segment and check returning status
    const segment = LoyaltySystem.assignSegment(this.state.currentHour, this.state.reputation, standId, this.state.day);
    customer.setSegment(segment);
    const isReturning = LoyaltySystem.isReturningCustomer(segment, this.state.customerLoyalty);
    if (isReturning) {
      customer.markReturning();
    }

    this.customers.push(customer);

    let quality = RecipeSystem.calculateQuality(this.state.recipe, this.state.weatherForecast.today);
    // Apply mastery bonus to quality
    quality = Math.min(100, quality + RecipeSystem.getMasteryBonus(this.state.recipeMasteryDays));

    const activeCount = this.customers.filter(c => c.active).length;

    // Get loyalty bonus
    const loyaltyBonus = LoyaltySystem.getLoyaltyBonus(segment, this.state.customerLoyalty);

    // Get recipe variant bonus
    const variantBonus = RecipeSystem.getVariantBonus(
      this.state.activeRecipeVariant, this.state.weatherForecast.today, segment,
    );

    // Combine bonuses
    const combinedBonus = {
      buyChanceBonus: loyaltyBonus.buyChanceBonus + variantBonus.buyChanceMod,
      satisfactionBonus: loyaltyBonus.satisfactionBonus + variantBonus.satisfactionMod,
    };

    // Check if price was dropped after complaints for satisfaction boost
    const priceDroppedAfterComplaints = this.state.previousDayPrice > this.state.pricePerCup &&
      this.state.daySummaries.length > 0 &&
      this.state.daySummaries[this.state.daySummaries.length - 1].avgSatisfaction < 0.4;

    const decision = CustomerSystem.evaluateCustomer(
      this.state.weatherForecast.today,
      this.state.reputation,
      this.state.marketing,
      this.state.pricePerCup,
      quality,
      this.state.priceStubbornnessDays,
      priceDroppedAfterComplaints,
      activeCount,
      combinedBonus,
    );

    this.state.customersToday++;

    if (!decision.willBuy) {
      const nonBuyerReasons = [
        'Too expensive for me',
        'Not in the mood',
        'Heard mixed reviews',
        "I'll pass today",
        'Looks too watery',
        'Price is too high',
        'Maybe next time',
        "I'm not thirsty",
      ];
      this.state.nonBuyerFeedbacks.push(
        nonBuyerReasons[Math.floor(Math.random() * nonBuyerReasons.length)]
      );
      // Walk past
      const exitX = startX < 0 ? 980 : -20;
      customer.walkTo(exitX, startY, () => {
        customer.destroy();
      });
      return;
    }

    // Assign customer request (~20% of buying customers) — unlocked day 4+
    if (this.state.day >= 4 && Math.random() < 0.2 && !this.activeRequestCustomer) {
      const requests = [CustomerRequest.EXTRA_ICE, CustomerRequest.MORE_SUGAR, CustomerRequest.EXTRA_LEMONS];
      customer.assignRequest(requests[Math.floor(Math.random() * requests.length)]);
    }

    // Store precomputed decision on customer for queue system
    customer.precomputedSatisfaction = decision.satisfactionScore;
    customer.precomputedSatisfactionEnum = decision.satisfaction;
    customer.precomputedQuality = quality;

    // Set patience based on segment
    const patience = SEGMENT_PATIENCE[segment] || 15000;
    customer.maxPatience = patience;
    customer.currentPatience = patience;

    // Walk toward the stand area first — only join queue/service on arrival
    const approachX = servicePoint.x + Phaser.Math.Between(-40, 40);
    const approachY = servicePoint.y + Phaser.Math.Between(20, 40);
    customer.walkTo(approachX, approachY, () => {
      this.assignToQueueOrService(customer, standId);
    });
  }

  private assignToQueueOrService(customer: Customer, standId: string): void {
    if (!customer.active) return;

    const stand = this.stands.get(standId);
    const servicePoint = stand ? stand.getServicePoint() : { x: 480, y: 310 };
    const serving = this.servingCount.get(standId) || 0;
    const queue = this.standQueues.get(standId) || [];

    if (serving < MAX_SERVING && queue.length === 0) {
      // Direct service — walk to service point
      this.servingCount.set(standId, serving + 1);
      customer.walkTo(servicePoint.x + Phaser.Math.Between(-20, 20), servicePoint.y, () => {
        this.startServiceTimer(customer, standId);
      });
    } else {
      // Join queue
      if (!this.standQueues.has(standId)) {
        this.standQueues.set(standId, []);
      }
      const standQueue = this.standQueues.get(standId)!;
      const queueIndex = standQueue.length;
      standQueue.push(customer);

      const queuePos = this.getQueuePosition(standId, queueIndex);
      customer.walkToQueue(queuePos.x, queuePos.y, () => {
        customer.startWaiting();
      });

      // Set up impatience callback
      customer.onImpatientLeave = () => {
        const q = this.standQueues.get(standId) || [];
        const idx = q.indexOf(customer);
        if (idx !== -1) q.splice(idx, 1);

        // Reposition remaining queue members
        q.forEach((c, i) => {
          const pos = this.getQueuePosition(standId, i);
          c.updateQueuePosition(pos.x, pos.y);
        });

        // Small reputation penalty
        this.state.reputation = Math.max(0, this.state.reputation - 0.5);
        this.showFloatingText('Left queue!', customer.x, customer.y - 30, '#ef4444');
      };
    }
  }

  private completeSale(customer: Customer, satisfactionScore: number, satisfaction: Satisfaction, quality: number, tipMultiplier: number = 1): void {
    const salePrice = Math.round(this.state.pricePerCup * tipMultiplier * 100) / 100;

    this.state.cupsSoldToday++;
    this.state.revenueToday += salePrice;
    this.state.cash += salePrice;

    // Apply satisfaction penalty from mid-day events
    let adjustedSatisfaction = satisfactionScore;
    if (this.satisfactionPenaltyCount > 0) {
      adjustedSatisfaction = Math.max(0, adjustedSatisfaction - this.satisfactionPenalty);
      this.satisfactionPenaltyCount--;
    }
    this.state.satisfactionToday.push(adjustedSatisfaction);

    // Consume from per-stand supplies
    const standId = customer.assignedStandId;
    const standSupply = this.state.standSupplies.find(ss => ss.standId === standId);
    if (!this.state.cupsSoldPerStand[standId]) this.state.cupsSoldPerStand[standId] = 0;
    this.state.cupsSoldPerStand[standId]++;
    const standCups = this.state.cupsSoldPerStand[standId];

    if (standSupply) {
      // Consume supplies at the start of each pitcher (cups 1, 9, 17, 25...)
      if (standCups % 8 === 1) {
        standSupply.supplies = SupplySystem.consumeForPitcher(standSupply.supplies, this.state.recipe);
      }
      // Check if stand ran out
      if (!SupplySystem.canMakePitcher(standSupply.supplies, this.state.recipe)) {
        standSupply.exhausted = true;
        const standLoc = this.state.stands.find(s => s.id === standId);
        this.notifications.show(`Stand at ${standLoc?.name || standId} is out of supplies!`, 0xef4444, 3000);
      }
    } else {
      // Fallback: consume from global supplies (single stand or legacy)
      if (this.state.cupsSoldToday % 8 === 1) {
        this.state.supplies = SupplySystem.consumeForPitcher(this.state.supplies, this.state.recipe);
      }
    }

    // Play purchase sound
    AudioSystem.playSFX('sfx-pick');

    // Floating money
    this.notifications.showMoney(salePrice, customer.x, customer.y - 20);

    // Show tip text if tipped
    if (tipMultiplier > 1) {
      this.showFloatingText('+TIP!', customer.x, customer.y - 45, '#4ade80');
    }

    // Update loyalty based on satisfaction
    this.state.customerLoyalty = LoyaltySystem.updateLoyalty(
      this.state.customerLoyalty, customer.segment, adjustedSatisfaction,
    );
    if (customer.isReturning) {
      this.state.returningCustomersToday++;
    }

    // Generate and show customer feedback
    const fairPrice = RecipeSystem.calculateFairPrice(quality);
    const feedback = CustomerSystem.generateFeedback(quality, this.state.pricePerCup, fairPrice, this.state.weatherForecast.today);
    this.state.customerFeedbacks.push(feedback);
    this.showFloatingFeedback(feedback, customer.x, customer.y - 35);

    // Show reaction
    customer.showReaction(satisfaction);

    // Warning if low on supplies (check assigned stand's supply)
    if (standSupply && !standSupply.exhausted) {
      const remaining = SupplySystem.cupsRemaining(standSupply.supplies, this.state.recipe);
      if (remaining <= 16 && remaining > 0) {
        const standLoc = this.state.stands.find(s => s.id === standId);
        this.notifications.show(`⚠️ ${standLoc?.name || 'Stand'}: ~${remaining} cups left!`, 0xfb923c, 2000);
      }
    }
  }

  // ─── CUSTOMER REQUEST UI ──────────────────────────────────────

  private showRequestUI(customer: Customer): void {
    this.dismissRequestUI();

    this.requestOverlay = this.add.container(customer.x, customer.y - 65);
    this.requestOverlay.setDepth(300);

    const bg = this.add.rectangle(0, 0, 130, 36, 0x1e293b, 0.9);
    bg.setStrokeStyle(1, 0xfbbf24);
    this.requestOverlay.add(bg);

    const buttons: { label: string; request: CustomerRequest; x: number }[] = [
      { label: 'Lemon', request: CustomerRequest.EXTRA_LEMONS, x: -42 },
      { label: 'Sugar', request: CustomerRequest.MORE_SUGAR, x: 0 },
      { label: 'Ice', request: CustomerRequest.EXTRA_ICE, x: 42 },
    ];

    buttons.forEach(btn => {
      const btnBg = this.add.rectangle(btn.x, 0, 38, 24, 0x334155);
      btnBg.setStrokeStyle(1, 0x475569);
      btnBg.setInteractive({ useHandCursor: true });

      btnBg.on('pointerover', () => btnBg.setFillStyle(0x475569));
      btnBg.on('pointerout', () => btnBg.setFillStyle(0x334155));
      btnBg.on('pointerdown', () => {
        this.resolveRequest(customer, btn.request);
      });

      const label = this.add.text(btn.x, 0, btn.label, {
        fontSize: '6px', color: '#e2e8f0', fontFamily: FONT_FAMILY,
      });
      label.setOrigin(0.5);

      this.requestOverlay!.add([btnBg, label]);
    });

    // Timer bar
    const timerBg = this.add.rectangle(0, 22, 120, 3, 0x475569);
    this.requestOverlay.add(timerBg);
    const timerFill = this.add.rectangle(-60, 22, 120, 3, 0xfbbf24);
    timerFill.setOrigin(0, 0.5);
    this.requestOverlay.add(timerFill);

    // Animate timer (4 seconds scaled by game speed)
    this.tweens.add({
      targets: timerFill,
      scaleX: 0,
      duration: 4000 / this.state.gameSpeed,
      ease: 'Linear',
    });

    // Timeout after 4 seconds (scaled by speed)
    this.requestTimer = this.time.delayedCall(4000 / this.state.gameSpeed, () => {
      this.resolveRequest(customer, CustomerRequest.NONE);
    });
  }

  private resolveRequest(customer: Customer, chosenRequest: CustomerRequest): void {
    if (!this.activeRequestCustomer || this.activeRequestCustomer !== customer) return;

    const correct = chosenRequest === customer.request && chosenRequest !== CustomerRequest.NONE;

    customer.hideRequestBubble();
    this.dismissRequestUI();

    const quality = RecipeSystem.calculateQuality(this.state.recipe, this.state.weatherForecast.today);
    const fairPrice = RecipeSystem.calculateFairPrice(quality);
    const activeCount = this.customers.filter(c => c.active).length;
    const tipMultiplier = correct ? 1.5 : 1;

    if (correct) {
      AudioSystem.playSFX('sfx-splash');
    }

    // Use real satisfaction formula with request result
    let satScore = EconomySystem.calculateSatisfaction(
      quality, this.state.pricePerCup, fairPrice,
      correct ? 'fulfilled' : 'failed',
      activeCount,
    );
    // Apply bonus/penalty on top
    satScore = clamp(satScore + (correct ? 0.15 : -0.1), 0, 1);

    let satisfaction: Satisfaction;
    if (satScore >= 0.7) satisfaction = Satisfaction.HAPPY;
    else if (satScore >= 0.4) satisfaction = Satisfaction.NEUTRAL;
    else satisfaction = Satisfaction.SAD;

    this.completeSale(
      customer,
      satScore,
      satisfaction,
      quality,
      tipMultiplier,
    );

    this.activeRequestCustomer = null;
  }

  private dismissRequestUI(): void {
    this.requestOverlay?.destroy();
    this.requestOverlay = null;
    this.requestTimer?.destroy();
    this.requestTimer = null;
  }

  // ─── MID-DAY EVENTS ────────────────────────────────────────────

  private showMidDayEventModal(event: MidDayEvent): void {
    // Pause game while modal is shown
    this.timeSystem.setPaused(true);
    AudioSystem.playSFX('sfx-enter');

    this.midDayEventModal = this.add.container(480, 320);
    this.midDayEventModal.setDepth(400);
    this.midDayEventModal.setScrollFactor(0);

    // Dim background
    const dim = this.add.rectangle(0, 0, 960, 640, 0x000000, 0.5);
    dim.setInteractive(); // block clicks through
    this.midDayEventModal.add(dim);

    // Panel
    const panel = this.add.rectangle(0, 0, 300, 180, 0x1e293b, 0.95);
    panel.setStrokeStyle(2, 0xfbbf24);
    this.midDayEventModal.add(panel);

    // Title
    const title = this.add.text(0, -72, event.title, {
      fontSize: '10px', color: '#fbbf24', fontFamily: FONT_FAMILY,
    });
    title.setOrigin(0.5);
    this.midDayEventModal.add(title);

    // Description
    const desc = this.add.text(0, -40, event.description, {
      fontSize: '7px', color: '#e2e8f0', fontFamily: FONT_FAMILY,
      align: 'center', wordWrap: { width: 260 },
    });
    desc.setOrigin(0.5);
    this.midDayEventModal.add(desc);

    // Option A button
    this.createEventButton(-70, 25, event.optionA.label, event.optionA.description, () => {
      this.resolveeMidDayEvent(event, 'A');
    });

    // Option B button
    this.createEventButton(70, 25, event.optionB.label, event.optionB.description, () => {
      this.resolveeMidDayEvent(event, 'B');
    });
  }

  private createEventButton(x: number, y: number, label: string, desc: string, onClick: () => void): void {
    const bg = this.add.rectangle(x, y, 120, 28, 0x334155);
    bg.setStrokeStyle(1, 0x475569);
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => bg.setFillStyle(0x475569));
    bg.on('pointerout', () => bg.setFillStyle(0x334155));
    bg.on('pointerdown', () => { AudioSystem.playSFX('sfx-enter'); onClick(); });

    const labelText = this.add.text(x, y - 3, label, {
      fontSize: '7px', color: '#fbbf24', fontFamily: FONT_FAMILY,
    });
    labelText.setOrigin(0.5);

    const descText = this.add.text(x, y + 50, desc, {
      fontSize: '5px', color: '#94a3b8', fontFamily: FONT_FAMILY,
      align: 'center', wordWrap: { width: 110 },
    });
    descText.setOrigin(0.5);

    this.midDayEventModal!.add([bg, labelText, descText]);
  }

  private resolveeMidDayEvent(event: MidDayEvent, choice: 'A' | 'B'): void {
    const result = event.resolve(choice);

    // Apply effects
    this.state.cash += result.cashChange;
    this.state.reputation = clamp(this.state.reputation + result.reputationChange, 0, 100);

    // Handle supply cost (positive = consume, negative = add lemons)
    if (result.supplyCost > 0) {
      // Consume from first non-exhausted stand's supply pool
      const activeStand = this.state.standSupplies.find(ss => !ss.exhausted);
      if (activeStand) {
        for (let i = 0; i < result.supplyCost && SupplySystem.canMakePitcher(activeStand.supplies, this.state.recipe); i++) {
          if (i % 8 === 0) {
            activeStand.supplies = SupplySystem.consumeForPitcher(activeStand.supplies, this.state.recipe);
          }
        }
      } else {
        for (let i = 0; i < result.supplyCost && SupplySystem.canMakePitcher(this.state.supplies, this.state.recipe); i++) {
          if (i % 8 === 0) {
            this.state.supplies = SupplySystem.consumeForPitcher(this.state.supplies, this.state.recipe);
          }
        }
      }
    } else if (result.supplyCost < 0) {
      // Add lemons to first non-exhausted stand or global
      const activeStand = this.state.standSupplies.find(ss => !ss.exhausted);
      if (activeStand) {
        activeStand.supplies.lemons += Math.abs(result.supplyCost);
      } else {
        this.state.supplies.lemons += Math.abs(result.supplyCost);
      }
    }

    // Apply satisfaction penalty for upcoming customers
    if (result.satisfactionPenalty > 0) {
      this.satisfactionPenalty = result.satisfactionPenalty;
      this.satisfactionPenaltyCount = result.satisfactionPenaltyCount;
    }

    // Spawn extra customers
    if (result.extraCustomers > 0) {
      for (let i = 0; i < result.extraCustomers; i++) {
        this.time.delayedCall(i * 600, () => {
          if (this.state.phase !== GamePhase.DAY) return;
          const currentActive = this.state.standSupplies
            .filter(ss => !ss.exhausted)
            .map(ss => ss.standId);
          if (currentActive.length === 0) return;
          const sid = currentActive[Math.floor(Math.random() * currentActive.length)];
          this.spawnSingleCustomer(sid);
        });
      }
    }

    // Show result notification
    this.notifications.show(result.message, result.cashChange >= 0 ? 0x4ade80 : 0xfb923c, 3000);

    // Clean up modal and resume
    this.midDayEventModal?.destroy();
    this.midDayEventModal = null;
    this.timeSystem.setPaused(false);
  }

  // ─── QUEUE SYSTEM ───────────────────────────────────────────────

  private getQueuePosition(standId: string, queueIndex: number): { x: number; y: number } {
    const stand = this.stands.get(standId);
    const servicePoint = stand ? stand.getServicePoint() : { x: 480, y: 310 };
    return {
      x: servicePoint.x,
      y: servicePoint.y + (MAX_SERVING * 10) + (queueIndex * QUEUE_SPACING),
    };
  }

  private advanceQueue(standId: string): void {
    const queue = this.standQueues.get(standId) || [];
    const serving = this.servingCount.get(standId) || 0;

    if (queue.length === 0 || serving >= MAX_SERVING) return;

    const next = queue.shift()!;
    const stand = this.stands.get(standId);
    const servicePoint = stand ? stand.getServicePoint() : { x: 480, y: 310 };

    this.servingCount.set(standId, serving + 1);

    next.walkTo(servicePoint.x + Phaser.Math.Between(-20, 20), servicePoint.y, () => {
      this.startServiceTimer(next, standId);
    });

    // Reposition remaining queue members
    queue.forEach((c, i) => {
      const pos = this.getQueuePosition(standId, i);
      c.updateQueuePosition(pos.x, pos.y);
    });
  }

  private startServiceTimer(customer: Customer, standId: string): void {
    const serviceTime = SERVICE_TIME_MS / this.state.gameSpeed;
    this.time.delayedCall(serviceTime, () => {
      if (!customer.active) return;

      // Apply wait penalty to satisfaction
      let adjustedSatisfaction = customer.precomputedSatisfaction;
      if (customer.maxPatience > 0) {
        const waitPenalty = (1 - customer.currentPatience / customer.maxPatience) * 0.3;
        adjustedSatisfaction = Math.max(0, adjustedSatisfaction - waitPenalty);
      }

      // Recalculate satisfaction enum from adjusted score
      let satisfaction: Satisfaction;
      if (adjustedSatisfaction >= 0.7) satisfaction = Satisfaction.HAPPY;
      else if (adjustedSatisfaction >= 0.4) satisfaction = Satisfaction.NEUTRAL;
      else satisfaction = Satisfaction.SAD;

      // If this customer has a request, show the request UI
      if (customer.request !== CustomerRequest.NONE && !this.activeRequestCustomer) {
        this.activeRequestCustomer = customer;
        customer.showRequestBubble();
        this.showRequestUI(customer);
        // Set up leave callback for request customers too
        customer.onLeaveStand = () => {
          this.servingCount.set(standId, Math.max(0, (this.servingCount.get(standId) || 1) - 1));
          this.advanceQueue(standId);
        };
        return;
      }

      this.completeSale(customer, adjustedSatisfaction, satisfaction, customer.precomputedQuality, customer.precomputedTipMultiplier);

      // Set up leave callback to advance queue
      customer.onLeaveStand = () => {
        this.servingCount.set(standId, Math.max(0, (this.servingCount.get(standId) || 1) - 1));
        this.advanceQueue(standId);
      };
    });
  }

  // ─── FLOATING TEXT HELPER ─────────────────────────────────────

  private showFloatingText(text: string, x: number, y: number, color: string): void {
    const floatText = this.add.text(x, y, text, {
      fontSize: '9px', color, fontFamily: FONT_FAMILY, fontStyle: 'bold',
    });
    floatText.setOrigin(0.5);
    floatText.setDepth(900);

    this.tweens.add({
      targets: floatText,
      y: y - 30,
      alpha: 0,
      duration: 1500,
      ease: 'Power2',
      onComplete: () => floatText.destroy(),
    });
  }

  // ─── EVENING PHASE ─────────────────────────────────────────────

  private enterEvening(): void {
    this.timeSystem.setPaused(true);
    AudioSystem.playMusic('music-evening', false);
    AudioSystem.playSFX('sfx-complete');

    // Clean up any active request UI
    this.dismissRequestUI();
    this.activeRequestCustomer = null;

    // Cancel all pending spawn/service timers
    this.time.removeAllEvents();

    // Destroy all active customers
    this.customers.forEach(c => { if (c.active) c.destroy(); });
    this.customers = [];

    // Clear queue system
    this.standQueues.clear();
    this.servingCount.clear();

    // Calculate day results for the P&L summary display.
    // NOTE: COGS (cost of goods sold) are NOT deducted from cash here because supply
    // costs were already paid when the player purchased them from the shop (in
    // handleBuySupply). The actual cash change for the day is: +revenue from cup
    // sales (added per sale during the day) and -marketing cost (deducted upfront
    // in enterDay). The COGS figures are informational for the summary panel only.
    const costs = EconomySystem.calculateDayCosts(this.state);
    const revenue = this.state.revenueToday;
    const profit = revenue - costs.totalCosts;

    // Update reputation
    const avgSat = this.state.satisfactionToday.length > 0
      ? this.state.satisfactionToday.reduce((a, b) => a + b, 0) / this.state.satisfactionToday.length
      : 0.5;
    const oldRep = this.state.reputation;

    // Apply event reputation modifier
    let repMod = 0;
    if (this.state.activeEvent) {
      repMod = this.state.activeEvent.reputationMod;
      this.state.reputation = clamp(this.state.reputation + repMod, 0, 100);
    }

    this.state.reputation = ReputationSystem.updateReputation(this.state.reputation, avgSat);

    // Reputation momentum/streaks/milestones — unlocked day 8+
    if (this.state.day >= 8) {
      this.state.reputationMomentum = ReputationSystem.updateMomentum(this.state.reputationMomentum, avgSat);
      const momentumBonus = ReputationSystem.getMomentumBonus(this.state.reputationMomentum);
      if (momentumBonus !== 0) {
        this.state.reputation = clamp(this.state.reputation + momentumBonus, 0, 100);
      }

      // Reputation streak
      this.state.reputationStreak = ReputationSystem.updateStreak(this.state.reputationStreak, avgSat);

      // Check milestones
      const milestone = ReputationSystem.checkMilestone(this.state.reputation, this.state.milestoneReached);
      if (milestone) {
        this.state.milestoneReached[milestone.milestone] = true;
        this.state.cash += milestone.cashReward;
        this.state.reputation = clamp(this.state.reputation + milestone.repBonus, 0, 100);
        this.notifications.show(
          `Milestone! Rep ${milestone.milestone.split('_')[1]} reached! +${formatMoney(milestone.cashReward)} bonus`,
          0xfbbf24, 5000,
        );
      }
    }

    const repChange = this.state.reputation - oldRep;

    // Recombine per-stand supplies before spoilage
    if (this.state.standSupplies.length > 0) {
      this.state.supplies = SupplySystem.recombineSupplies(this.state.standSupplies);
      this.state.standSupplies = [];
    }

    // Apply spoilage
    const spoilResult = SupplySystem.applyEndOfDaySpoilage(this.state.supplies);
    this.state.supplies = spoilResult.newSupplies;
    if (spoilResult.spoiled.lemons > 0) {
      this.notifications.show(`🍋 ${spoilResult.spoiled.lemons} lemons spoiled overnight`, 0xfb923c);
    }
    if (spoilResult.spoiled.ice > 0) {
      this.notifications.show(`🧊 Some ice melted overnight`, 0x93c5fd);
    }

    // Loan auto-repayment
    if (this.state.activeLoan && revenue > 0) {
      const repayment = LoanSystem.makeRepayment(this.state.activeLoan, revenue);
      this.state.cash = Math.round((this.state.cash - repayment.amountPaid) * 100) / 100;
      this.state.activeLoan = repayment.updatedLoan;
      if (repayment.updatedLoan) {
        this.notifications.show(
          `Loan payment: -${formatMoney(repayment.amountPaid)} (${formatMoney(repayment.updatedLoan.balance)} remaining)`,
          0xfbbf24, 4000,
        );
      } else {
        this.notifications.show('Loan paid off!', 0x4ade80, 4000);
      }
    }

    // Track progression
    if (profit > 0) this.state.profitableDays++;
    this.state.totalCupsSold += this.state.cupsSoldToday;

    // Generate tip
    const tip = this.generateTip(profit, avgSat, this.state.cupsSoldToday);

    // Resolve blogger visit if today
    if (this.bloggerVisitToday) {
      const bloggerEffect = EventSystem.resolveBloggerVisit(avgSat);
      if (bloggerEffect) {
        this.state.activeChainEffects.push(bloggerEffect);
        this.notifications.show(bloggerEffect.description, bloggerEffect.trafficMod >= 0 ? 0x4ade80 : 0xef4444, 4000);
      }
    }

    // Check rival outperformance
    if (this.state.rivalActive) {
      if (profit > 0 && avgSat >= 0.5) {
        this.state.rivalDaysOutperformed++;
        this.notifications.show(`Outperformed rival! (${this.state.rivalDaysOutperformed}/3)`, 0x4ade80, 3000);
      } else {
        this.state.rivalDaysOutperformed = Math.max(0, this.state.rivalDaysOutperformed - 1);
      }
      if (EventSystem.checkRivalDefeated(this.state.rivalDaysOutperformed)) {
        this.state.rivalActive = false;
        this.state.rivalDaysOutperformed = 0;
        this.notifications.show('The rival stand has closed! You won!', 0xfbbf24, 5000);
      }
    }

    // Check for TV interview chain effect
    if (this.state.activeEvent?.id === 'tv_interview') {
      this.state.activeChainEffects.push(EventSystem.createTVInterviewEffect());
    }

    // Apply variant reputation bonus — unlocked day 4+
    if (this.state.day >= 4) {
      const variantBonus = RecipeSystem.getVariantBonus(
        this.state.activeRecipeVariant, this.state.weatherForecast.today,
      );
      if (variantBonus.reputationMod > 0) {
        this.state.reputation = clamp(this.state.reputation + variantBonus.reputationMod, 0, 100);
      }
    }

    const summary: DaySummary = {
      day: this.state.day,
      cupsSold: this.state.cupsSoldToday,
      customersTotal: this.state.customersToday,
      revenue,
      ...costs,
      profit,
      reputationChange: repChange,
      avgSatisfaction: avgSat,
      weather: this.state.weatherForecast.today,
      tip,
      returningCustomers: this.state.returningCustomersToday,
    };
    this.state.daySummaries.push(summary);

    // Save previous recipe for mastery tracking and previous day price for stubbornness
    this.state.previousRecipe = { ...this.state.recipe };
    this.state.previousDayPrice = this.state.pricePerCup;

    // Check unlocks
    this.checkUnlocks();

    // Auto-save only if game has been manually saved to a slot
    if (!this.isNewGame) {
      SaveSystem.save(this.state, this.slot);
    }

    // Show feedback panel first, then summary on continue
    this.feedbackPanel = new FeedbackPanel(this, this.state, () => {
      this.feedbackPanel?.destroy();
      this.feedbackPanel = null;

      // Show P&L summary
      this.summaryPanel = new SummaryPanel(this, summary, this.state, () => {
        // Show end-of-day tutorial before advancing
        if (!this.state.tutorialComplete && this.state.day <= 2) {
          const tutorialStep = this.state.day; // day 1 → step 1, day 2 → step 2
          if (this.state.tutorialStep < tutorialStep) {
            this.showTutorial(tutorialStep);
          }
        }
        this.state.day++;
        this.enterPhase(GamePhase.MORNING);
      });
    });
  }

  private generateTip(profit: number, avgSat: number, cupsSold: number): string {
    if (cupsSold === 0) return 'No cups sold today! Try lowering your price or checking the weather.';
    if (profit < 0) return 'You lost money today. Check your costs vs pricing!';
    if (avgSat < 0.3) return 'Customers seem unhappy. Try improving your recipe quality.';
    if (avgSat < 0.5) return 'Room for improvement! Adjust recipe to match the weather.';
    if (profit > 0 && avgSat > 0.7) return 'Great day! Keep it up!';
    if (this.state.cash < 20) return 'Running low on cash. Consider cheaper marketing or lower supply costs.';
    return 'Solid day of business. Watch the weather forecast for tomorrow!';
  }

  private showGameOver(): void {
    this.clearPhaseUI();
    this.time.removeAllEvents();
    this.customers.forEach(c => { if (c.active) c.destroy(); });
    this.customers = [];

    // Delete the save so the slot is freed up
    SaveSystem.delete(this.slot);

    new GameOverPanel(this, this.state, () => {
      this.scene.start('MainMenuScene');
    });
  }

  private showFloatingFeedback(text: string, x: number, y: number): void {
    const feedbackText = this.add.text(x, y, text, {
      fontSize: '7px',
      color: '#a78bfa',
      fontFamily: FONT_FAMILY,
      fontStyle: 'italic',
    });
    feedbackText.setOrigin(0.5);
    feedbackText.setDepth(900);

    this.tweens.add({
      targets: feedbackText,
      y: y - 25,
      alpha: 0,
      duration: 2000,
      ease: 'Power2',
      onComplete: () => feedbackText.destroy(),
    });
  }


  // ─── SUPPLY SHOP ───────────────────────────────────────────────

  private handleBuySupply(key: string, bulk: boolean): void {
    const supplyKey = key as keyof typeof this.state.supplies;
    if (supplyKey === 'lemonAge') return;

    const item = SHOP_ITEMS.find(i => i.key === key);
    if (!item) return;

    // Apply dynamic price multiplier
    const priceMultiplier = this.state.supplyPriceMultipliers?.[key] ?? 1;
    const adjustedPrices = SupplySystem.getAdjustedPrice(item, priceMultiplier);
    const cost = bulk ? adjustedPrices.bulkCost : adjustedPrices.unitCost;

    if (this.state.cash < cost) {
      this.notifications.show('Not enough cash!', 0xef4444);
      return;
    }

    if (bulk) {
      const result = SupplySystem.buyBulk(this.state.supplies, key as any);
      this.state.supplies = result.newSupplies;
      this.state.cash -= adjustedPrices.bulkCost;
    } else {
      const result = SupplySystem.buySupplies(this.state.supplies, key as any, 1);
      this.state.supplies = result.newSupplies;
      this.state.cash -= adjustedPrices.unitCost;
    }

    this.shopPanel.updateDisplay(this.state);
    AudioSystem.playSFX('sfx-pick');
    this.notifications.show(`Bought ${bulk ? item.bulkAmount : 1} ${item.name}`, 0x4ade80, 1500);
  }

  // ─── SPEED CONTROL ─────────────────────────────────────────────

  private setSpeed(speed: GameSpeed): void {
    this.state.gameSpeed = speed;
    this.timeSystem.setSpeed(speed);
  }

  // ─── UNLOCKS ───────────────────────────────────────────────────

  private checkUnlocks(): void {
    const u = this.state.unlocks;

    if (!u.supplyShop && this.state.profitableDays >= 1) {
      u.supplyShop = true;
      this.notifications.show('🔓 Supply Shop unlocked!', 0xc084fc, 4000);
    }
    if (!u.weatherForecast && this.state.day >= 3) {
      u.weatherForecast = true;
      u.marketing = true;
      this.notifications.show('🔓 Weather Forecast & Marketing unlocked!', 0xc084fc, 4000);
    }
    // Level progression
    if (this.state.level < 2 && (this.state.cash >= 200 || this.state.day >= 5)) {
      this.state.level = 2;
      u.flyerMarketing = true;
      this.notifications.show('Level 2 reached! Flyer Marketing unlocked!', 0xc084fc, 4000);
    }
    if (this.state.level < 3 && (this.state.cash >= 500 || this.state.day >= 12)) {
      this.state.level = 3;
      this.notifications.show('Level 3 reached! Ingredient prices now fluctuate. Competitors are entering the market!', 0xc084fc, 5000);
    }

    if (!u.flyerMarketing && this.state.totalCupsSold >= 100) {
      u.flyerMarketing = true;
      this.notifications.show('Flyer Marketing unlocked!', 0xc084fc, 4000);
    }
    if (!u.speedControls && this.state.reputation >= 50) {
      u.speedControls = true;
      this.notifications.show('🔓 Speed Controls unlocked! Press 1/2 for speed.', 0xc084fc, 4000);
    }
    if (!u.speed3x && this.state.day >= 10) {
      u.speed3x = true;
      this.notifications.show('🔓 3x Speed unlocked! Press 3.', 0xc084fc, 4000);
    }
  }

  // ─── FEATURE INTROS ────────────────────────────────────────────

  private checkFeatureIntros(): void {
    const shown = this.state.featureIntrosShown;

    if (this.state.day >= 4 && !shown['customer_types']) {
      this.queueFeatureIntro({
        id: 'customer_types',
        title: 'Customer Types',
        description: 'Different customers now visit your stand throughout the day!',
        bullets: [
          'Workers come during lunch hours',
          'Families visit mornings & evenings',
          'Tourists appear randomly',
          'Some may have special requests',
        ],
      });
    }

    if (this.state.day >= 6 && !shown['random_events']) {
      this.queueFeatureIntro({
        id: 'random_events',
        title: 'Random Events',
        description: 'The world around you is getting more dynamic!',
        bullets: [
          'Morning events affect your day',
          'Mid-day choices with trade-offs',
          'Supply prices now fluctuate',
        ],
      });
    }

    if (this.state.day >= 8 && !shown['reputation_momentum']) {
      this.queueFeatureIntro({
        id: 'reputation_momentum',
        title: 'Reputation Momentum',
        description: 'Your reputation now has deeper mechanics!',
        bullets: [
          'Build streaks with consistent quality',
          'Hit milestones for cash bonuses',
          'Rivals may challenge your business',
          'Food critics can boost or hurt you',
        ],
      });
    }

    if (this.featureIntroQueue.length > 0) {
      this.showNextFeatureIntro();
    }
  }

  private queueFeatureIntro(intro: FeatureIntro): void {
    this.featureIntroQueue.push(intro);
  }

  private showNextFeatureIntro(): void {
    if (this.featureIntroQueue.length === 0) return;

    const intro = this.featureIntroQueue.shift()!;
    this.state.featureIntrosShown[intro.id] = true;

    this.featureIntroPanel = new FeatureIntroPanel(this, intro, () => {
      this.featureIntroPanel = null;
      this.showNextFeatureIntro();
    });
  }

  // ─── TUTORIAL ──────────────────────────────────────────────────

  private showTutorial(step: number): void {
    this.state.tutorialStep = step;
    this.tutorialOverlay?.destroy();

    const messages: string[] = [
      "Welcome to Lemonade Stand Empire! 🍋\nToday is your first day. Let's learn the basics!\n\nYour recipe is already set. Click 'Open for Business' to start selling!",
      "Great job on Day 1! 🎉\nTomorrow, try adjusting your recipe and price.\nWatch how the weather affects your customers!",
      "Day 3: Check the weather forecast! 🌤️\nRainy days mean fewer customers.\nAdjust your recipe - more ice on hot days!\n\nYou've also unlocked Marketing!",
    ];

    if (step >= messages.length) {
      this.state.tutorialComplete = true;
      return;
    }

    this.tutorialOverlay = this.add.container(480, 320);
    this.tutorialOverlay.setDepth(600);
    this.tutorialOverlay.setScrollFactor(0);

    const bg = this.add.rectangle(0, 0, 500, 120, 0x1e293b, 0.95);
    bg.setStrokeStyle(2, 0xfbbf24);
    this.tutorialOverlay.add(bg);

    const text = this.add.text(0, -15, messages[step], {
      fontSize: '10px', color: '#e2e8f0', fontFamily: FONT_FAMILY,
      align: 'center', wordWrap: { width: 460 },
    });
    text.setOrigin(0.5);
    this.tutorialOverlay.add(text);

    const dismiss = this.add.text(0, 45, '[ Got it! ]', {
      fontSize: '11px', color: '#fbbf24', fontFamily: FONT_FAMILY,
    });
    dismiss.setOrigin(0.5);
    dismiss.setInteractive({ useHandCursor: true });
    dismiss.on('pointerdown', () => {
      this.tutorialOverlay?.destroy();
      this.tutorialOverlay = null;
    });
    this.tutorialOverlay.add(dismiss);
  }

  private handleTutorialDay(): void {
    if (this.state.day === 2 && this.state.tutorialStep < 1) {
      this.time.delayedCall(500, () => this.showTutorial(1));
    } else if (this.state.day === 3 && this.state.tutorialStep < 2) {
      this.time.delayedCall(500, () => this.showTutorial(2));
    }
  }

  // ─── PAUSE MENU ──────────────────────────────────────────────

  private showPauseMenu(): void {
    if (this.pauseMenu) return;

    // Pause the game if in DAY phase
    this.wasPausedBeforeMenu = this.timeSystem.isPaused();
    if (this.state.phase === GamePhase.DAY) {
      this.timeSystem.setPaused(true);
    }

    const { width, height } = this.cameras.main;
    this.pauseMenu = this.add.container(0, 0);
    this.pauseMenu.setDepth(1000);
    this.pauseMenu.setScrollFactor(0);

    const dim = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.7);
    dim.setInteractive(); // block clicks through
    this.pauseMenu.add(dim);

    const panel = this.add.rectangle(width / 2, height / 2, 280, 220, 0x1e293b, 0.95);
    panel.setStrokeStyle(2, 0xfbbf24);
    this.pauseMenu.add(panel);

    const title = this.add.text(width / 2, height / 2 - 85, 'PAUSED', {
      fontSize: '12px', color: '#fbbf24', fontFamily: FONT_FAMILY,
    });
    title.setOrigin(0.5);
    this.pauseMenu.add(title);

    // Resume button
    this.createPauseButton(width / 2, height / 2 - 35, 'RESUME', () => {
      this.closePauseMenu();
    });

    // Save Game button
    this.createPauseButton(width / 2, height / 2 + 15, 'SAVE GAME', () => {
      this.pauseMenu?.destroy();
      this.pauseMenu = null;
      this.showSaveSlotsPause();
    });

    // Main Menu button
    this.createPauseButton(width / 2, height / 2 + 65, 'MAIN MENU', () => {
      this.closePauseMenu();
      this.scene.start('MainMenuScene');
    });
  }

  private createPauseButton(x: number, y: number, label: string, onClick: () => void): void {
    const bg = this.add.rectangle(x, y, 220, 32, 0x334155);
    bg.setStrokeStyle(1, 0x475569);
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => bg.setFillStyle(0x475569));
    bg.on('pointerout', () => bg.setFillStyle(0x334155));
    bg.on('pointerdown', onClick);

    const text = this.add.text(x, y, label, {
      fontSize: '8px', color: '#e2e8f0', fontFamily: FONT_FAMILY,
    });
    text.setOrigin(0.5);

    this.pauseMenu!.add([bg, text]);
  }

  private closePauseMenu(): void {
    this.pauseMenu?.destroy();
    this.pauseMenu = null;

    // Restore pause state
    if (this.state.phase === GamePhase.DAY && !this.wasPausedBeforeMenu) {
      this.timeSystem.setPaused(false);
    }
  }

  private showSaveSlotsPause(): void {
    const { width, height } = this.cameras.main;
    const overlay = this.add.container(0, 0);
    overlay.setDepth(1000);
    overlay.setScrollFactor(0);

    const dim = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.7);
    dim.setInteractive();
    overlay.add(dim);

    const panel = this.add.rectangle(width / 2, height / 2, 360, 280, 0x1e293b, 0.95);
    panel.setStrokeStyle(2, 0xfbbf24);
    overlay.add(panel);

    const title = this.add.text(width / 2, height / 2 - 110, 'SAVE GAME', {
      fontSize: '10px', color: '#fbbf24', fontFamily: FONT_FAMILY,
    });
    title.setOrigin(0.5);
    overlay.add(title);

    const saves = SaveSystem.getSlotInfo();
    saves.forEach((save, i) => {
      const y = height / 2 - 40 + i * 55;
      const slotBg = this.add.rectangle(width / 2, y, 300, 40, 0x334155);
      slotBg.setStrokeStyle(1, 0x475569);
      slotBg.setInteractive({ useHandCursor: true });

      let label: string;
      if (save.exists) {
        label = `Slot ${i + 1}: Day ${save.day}  $${save.cash!.toFixed(0)}`;
      } else {
        label = `Slot ${i + 1}: Empty`;
      }

      const slotText = this.add.text(width / 2, y, label, {
        fontSize: '7px', color: '#e2e8f0', fontFamily: FONT_FAMILY,
      });
      slotText.setOrigin(0.5);

      slotBg.on('pointerover', () => slotBg.setFillStyle(0x475569));
      slotBg.on('pointerout', () => slotBg.setFillStyle(0x334155));
      slotBg.on('pointerdown', () => {
        SaveSystem.save(this.state, i);
        this.slot = i;
        this.isNewGame = false;  // Enable auto-save from now on
        this.notifications.show(`Game saved to Slot ${i + 1}!`, 0x4ade80, 2000);
        overlay.destroy();
        // Restore pause state
        if (this.state.phase === GamePhase.DAY && !this.wasPausedBeforeMenu) {
          this.timeSystem.setPaused(false);
        }
      });

      overlay.add([slotBg, slotText]);
    });

    const closeBtn = this.add.text(width / 2, height / 2 + 120, '[ BACK ]', {
      fontSize: '7px', color: '#ef4444', fontFamily: FONT_FAMILY,
    });
    closeBtn.setOrigin(0.5);
    closeBtn.setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => {
      overlay.destroy();
      this.showPauseMenu();
    });
    overlay.add(closeBtn);
  }
}
