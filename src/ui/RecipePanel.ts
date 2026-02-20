import Phaser from 'phaser';
import { GameState, Recipe } from '../types/GameState';
import { RecipeSystem, RECIPE_VARIANTS } from '../systems/RecipeSystem';
import { LoyaltySystem } from '../systems/LoyaltySystem';
import { formatMoney } from '../utils/FormatUtils';
import { FONT_FAMILY } from '../utils/FontUtils';

type SliderKey = 'lemons' | 'sugar' | 'water' | 'ice';

interface SliderConfig {
  key: SliderKey;
  label: string;
  min: number;
  max: number;
  color: number;
}

const SLIDERS: SliderConfig[] = [
  { key: 'lemons', label: 'Lemons', min: 1, max: 8, color: 0xfde047 },
  { key: 'sugar', label: 'Sugar', min: 1, max: 8, color: 0xffffff },
  { key: 'water', label: 'Water', min: 4, max: 12, color: 0x60a5fa },
  { key: 'ice', label: 'Ice', min: 0, max: 8, color: 0x93c5fd },
];

export class RecipePanel {
  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private qualityText: Phaser.GameObjects.Text;
  private cogsText: Phaser.GameObjects.Text;
  private variantText: Phaser.GameObjects.Text;
  private masteryText: Phaser.GameObjects.Text;
  private discoveredText: Phaser.GameObjects.Text;
  private affinityText: Phaser.GameObjects.Text;
  private sliderValues: Map<SliderKey, Phaser.GameObjects.Text> = new Map();
  private sliderBars: Map<SliderKey, Phaser.GameObjects.Rectangle> = new Map();
  private onRecipeChange: (recipe: Recipe) => void;
  private currentRecipe: Recipe;

  constructor(scene: Phaser.Scene, state: GameState, onChange: (recipe: Recipe) => void) {
    this.scene = scene;
    this.onRecipeChange = onChange;
    this.currentRecipe = { ...state.recipe };

    this.container = scene.add.container(20, 455);
    this.container.setDepth(200);
    this.container.setScrollFactor(0);

    // Background
    const bg = scene.add.rectangle(215, 85, 430, 170, 0x1e293b, 0.92);
    bg.setStrokeStyle(2, 0x475569);
    this.container.add(bg);

    // Title
    const title = scene.add.text(215, 14, 'RECIPE (per pitcher)', {
      fontSize: '8px', color: '#fbbf24', fontFamily: FONT_FAMILY,
    });
    title.setOrigin(0.5);
    this.container.add(title);

    // Sliders
    SLIDERS.forEach((cfg, i) => {
      const y = 36 + i * 32;
      this.createSlider(cfg, y);
    });

    // Quality display
    this.qualityText = scene.add.text(310, 36, '', {
      fontSize: '8px', color: '#4ade80', fontFamily: FONT_FAMILY,
    });
    this.container.add(this.qualityText);

    // COGS display
    this.cogsText = scene.add.text(310, 56, '', {
      fontSize: '7px', color: '#94a3b8', fontFamily: FONT_FAMILY,
    });
    this.container.add(this.cogsText);

    // Active variant name
    this.variantText = scene.add.text(310, 76, '', {
      fontSize: '7px', color: '#93c5fd', fontFamily: FONT_FAMILY,
    });
    this.container.add(this.variantText);

    // Mastery indicator
    this.masteryText = scene.add.text(310, 93, '', {
      fontSize: '7px', color: '#c084fc', fontFamily: FONT_FAMILY,
    });
    this.container.add(this.masteryText);

    // Discovered recipes
    this.discoveredText = scene.add.text(310, 110, '', {
      fontSize: '7px', color: '#94a3b8', fontFamily: FONT_FAMILY,
      wordWrap: { width: 120 },
    });
    this.container.add(this.discoveredText);

    // Segment affinity hints
    this.affinityText = scene.add.text(310, 127, '', {
      fontSize: '7px', color: '#94a3b8', fontFamily: FONT_FAMILY,
      wordWrap: { width: 120 },
    });
    this.container.add(this.affinityText);

    this.updateDisplay(state);
  }

  private createSlider(cfg: SliderConfig, y: number): void {
    // Label
    const label = this.scene.add.text(20, y, cfg.label, {
      fontSize: '7px', color: '#e2e8f0', fontFamily: FONT_FAMILY,
    });
    this.container.add(label);

    // Minus button
    const minusBg = this.scene.add.rectangle(120, y + 5, 22, 18, 0x334155);
    minusBg.setStrokeStyle(1, 0x475569);
    minusBg.setInteractive({ useHandCursor: true });
    this.container.add(minusBg);

    const minus = this.scene.add.text(120, y + 5, '-', {
      fontSize: '10px', color: '#ef4444', fontFamily: FONT_FAMILY,
    });
    minus.setOrigin(0.5);
    this.container.add(minus);

    minusBg.on('pointerdown', () => {
      if (this.currentRecipe[cfg.key] > cfg.min) {
        this.currentRecipe[cfg.key]--;
        this.onRecipeChange(this.currentRecipe);
      }
    });
    minusBg.on('pointerover', () => minusBg.setFillStyle(0x475569));
    minusBg.on('pointerout', () => minusBg.setFillStyle(0x334155));

    // Value
    const valueText = this.scene.add.text(150, y + 5, '', {
      fontSize: '8px', color: '#ffffff', fontFamily: FONT_FAMILY,
    });
    valueText.setOrigin(0.5);
    this.sliderValues.set(cfg.key, valueText);
    this.container.add(valueText);

    // Plus button
    const plusBg = this.scene.add.rectangle(180, y + 5, 22, 18, 0x334155);
    plusBg.setStrokeStyle(1, 0x475569);
    plusBg.setInteractive({ useHandCursor: true });
    this.container.add(plusBg);

    const plus = this.scene.add.text(180, y + 5, '+', {
      fontSize: '10px', color: '#4ade80', fontFamily: FONT_FAMILY,
    });
    plus.setOrigin(0.5);
    this.container.add(plus);

    plusBg.on('pointerdown', () => {
      if (this.currentRecipe[cfg.key] < cfg.max) {
        this.currentRecipe[cfg.key]++;
        this.onRecipeChange(this.currentRecipe);
      }
    });
    plusBg.on('pointerover', () => plusBg.setFillStyle(0x475569));
    plusBg.on('pointerout', () => plusBg.setFillStyle(0x334155));

    // Bar background
    const barBg = this.scene.add.rectangle(248, y + 5, 80, 10, 0x334155);
    this.container.add(barBg);

    // Bar fill
    const barFill = this.scene.add.rectangle(209, y + 5, 0, 8, cfg.color);
    barFill.setOrigin(0, 0.5);
    this.sliderBars.set(cfg.key, barFill);
    this.container.add(barFill);
  }

  updateDisplay(state: GameState): void {
    this.currentRecipe = { ...state.recipe };
    const weather = state.weatherForecast.today;
    const quality = RecipeSystem.calculateQuality(this.currentRecipe, weather);
    const cogs = RecipeSystem.calculateCOGS(this.currentRecipe);

    // Add mastery bonus to quality display
    const masteryBonus = RecipeSystem.getMasteryBonus(state.recipeMasteryDays ?? 0);
    const displayQuality = Math.min(100, quality + masteryBonus);

    this.qualityText.setText(`Quality: ${displayQuality}${masteryBonus > 0 ? ` (+${masteryBonus})` : ''}`);
    this.qualityText.setColor('#' + RecipeSystem.getQualityColor(displayQuality).toString(16).padStart(6, '0'));
    this.cogsText.setText(`Cost/cup: ${formatMoney(cogs)}`);

    // Show active variant
    const variant = RecipeSystem.detectVariant(this.currentRecipe);
    const variantInfo = RecipeSystem.getVariantInfo(variant);
    if (variantInfo && variant !== 'classic') {
      this.variantText.setText(variantInfo.name);
      this.variantText.setColor(variantInfo.color);
    } else {
      this.variantText.setText('Classic');
      this.variantText.setColor('#94a3b8');
    }

    // Show mastery
    const masteryDays = state.recipeMasteryDays ?? 0;
    if (masteryDays > 0) {
      this.masteryText.setText(`Mastery: ${Math.min(masteryDays, 5)}/5`);
    } else {
      this.masteryText.setText('');
    }

    // Show discovered recipes
    const discovered = state.discoveredRecipes ?? ['classic'];
    if (discovered.length > 1) {
      const names = discovered
        .map(id => RECIPE_VARIANTS.find(v => v.id === id)?.name)
        .filter(Boolean);
      this.discoveredText.setText(`Found: ${names.join(', ')}`);
    } else {
      this.discoveredText.setText('');
    }

    // Show segment affinities for current variant
    const affinities = RecipeSystem.getVariantAffinities(variant);
    if (affinities.length > 0) {
      const likes = affinities.filter(a => a.type === 'positive').map(a => LoyaltySystem.getSegmentLabel(a.segment));
      const dislikes = affinities.filter(a => a.type === 'negative').map(a => LoyaltySystem.getSegmentLabel(a.segment));
      let text = '';
      if (likes.length > 0) text += `+${likes.join(', ')}`;
      if (dislikes.length > 0) text += `${text ? '\n' : ''}-${dislikes.join(', ')}`;
      this.affinityText.setText(text);
      this.affinityText.setColor('#93c5fd');
    } else {
      this.affinityText.setText('');
    }

    SLIDERS.forEach(cfg => {
      const valueText = this.sliderValues.get(cfg.key);
      if (valueText) {
        valueText.setText(String(this.currentRecipe[cfg.key]));
      }
      const bar = this.sliderBars.get(cfg.key);
      if (bar) {
        const pct = (this.currentRecipe[cfg.key] - cfg.min) / (cfg.max - cfg.min);
        bar.width = 78 * pct;
      }
    });
  }

  setVisible(visible: boolean): void {
    this.container.setVisible(visible);
  }

  destroy(): void {
    this.container.destroy();
  }
}
