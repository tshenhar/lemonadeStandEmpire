import Phaser from 'phaser';
import { GameState } from '../types/GameState';
import { RecipeSystem } from '../systems/RecipeSystem';
import { EconomySystem } from '../systems/EconomySystem';
import { formatMoney } from '../utils/FormatUtils';
import { FONT_FAMILY } from '../utils/FontUtils';

export class PricingPanel {
  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private priceText: Phaser.GameObjects.Text;
  private labelText: Phaser.GameObjects.Text;
  private marginText: Phaser.GameObjects.Text;
  private profitText: Phaser.GameObjects.Text;
  private onPriceChange: (price: number) => void;
  private state: GameState;

  constructor(scene: Phaser.Scene, state: GameState, onChange: (price: number) => void) {
    this.scene = scene;
    this.onPriceChange = onChange;
    this.state = state;

    this.container = scene.add.container(460, 455);
    this.container.setDepth(200);
    this.container.setScrollFactor(0);

    // Background
    const bg = scene.add.rectangle(110, 85, 220, 170, 0x1e293b, 0.92);
    bg.setStrokeStyle(2, 0x475569);
    this.container.add(bg);

    // Title
    const title = scene.add.text(110, 14, 'PRICE / CUP', {
      fontSize: '8px', color: '#fbbf24', fontFamily: FONT_FAMILY,
    });
    title.setOrigin(0.5);
    this.container.add(title);

    // Minus button
    const minusBg = scene.add.rectangle(30, 55, 60, 24, 0x334155);
    minusBg.setStrokeStyle(1, 0x475569);
    minusBg.setInteractive({ useHandCursor: true });
    minusBg.on('pointerdown', () => {
      const newPrice = Math.max(0.25, Math.round((this.state.pricePerCup - 0.25) * 100) / 100);
      this.state.pricePerCup = newPrice;
      this.onPriceChange(newPrice);
      this.updateDisplay(this.state);
    });
    minusBg.on('pointerover', () => minusBg.setFillStyle(0x475569));
    minusBg.on('pointerout', () => minusBg.setFillStyle(0x334155));
    this.container.add(minusBg);

    const minusLabel = scene.add.text(30, 55, '-$0.25', {
      fontSize: '7px', color: '#ef4444', fontFamily: FONT_FAMILY,
    });
    minusLabel.setOrigin(0.5);
    this.container.add(minusLabel);

    // Price display
    this.priceText = scene.add.text(110, 52, '', {
      fontSize: '14px', color: '#ffffff', fontFamily: FONT_FAMILY,
    });
    this.priceText.setOrigin(0.5, 0);
    this.container.add(this.priceText);

    // Plus button
    const plusBg = scene.add.rectangle(190, 55, 60, 24, 0x334155);
    plusBg.setStrokeStyle(1, 0x475569);
    plusBg.setInteractive({ useHandCursor: true });
    plusBg.on('pointerdown', () => {
      const newPrice = Math.min(5.0, Math.round((this.state.pricePerCup + 0.25) * 100) / 100);
      this.state.pricePerCup = newPrice;
      this.onPriceChange(newPrice);
      this.updateDisplay(this.state);
    });
    plusBg.on('pointerover', () => plusBg.setFillStyle(0x475569));
    plusBg.on('pointerout', () => plusBg.setFillStyle(0x334155));
    this.container.add(plusBg);

    const plusLabel = scene.add.text(190, 55, '+$0.25', {
      fontSize: '7px', color: '#4ade80', fontFamily: FONT_FAMILY,
    });
    plusLabel.setOrigin(0.5);
    this.container.add(plusLabel);

    // Label (too cheap / fair / expensive)
    this.labelText = scene.add.text(110, 82, '', {
      fontSize: '8px', fontFamily: FONT_FAMILY,
    });
    this.labelText.setOrigin(0.5, 0);
    this.container.add(this.labelText);

    // Margin
    this.marginText = scene.add.text(110, 102, '', {
      fontSize: '7px', color: '#94a3b8', fontFamily: FONT_FAMILY,
    });
    this.marginText.setOrigin(0.5, 0);
    this.container.add(this.marginText);

    // Profit per cup
    this.profitText = scene.add.text(110, 118, '', {
      fontSize: '7px', color: '#94a3b8', fontFamily: FONT_FAMILY,
    });
    this.profitText.setOrigin(0.5, 0);
    this.container.add(this.profitText);

    this.updateDisplay(state);
  }

  updateDisplay(state: GameState): void {
    this.state = state;
    const quality = RecipeSystem.calculateQuality(state.recipe, state.weatherForecast.today);
    const fairPrice = RecipeSystem.calculateFairPrice(quality);
    const cogs = RecipeSystem.calculateCOGS(state.recipe);
    const margin = EconomySystem.calculateMargin(state.pricePerCup, cogs);
    const profit = EconomySystem.calculateProfitPerCup(state.pricePerCup, cogs);
    const label = RecipeSystem.getPriceLabel(state.pricePerCup, fairPrice);
    const labelColor = RecipeSystem.getPriceLabelColor(state.pricePerCup, fairPrice);

    this.priceText.setText(formatMoney(state.pricePerCup));
    this.labelText.setText(label);
    this.labelText.setColor('#' + labelColor.toString(16).padStart(6, '0'));
    this.marginText.setText(`Margin: ${Math.round(margin * 100)}%`);
    this.profitText.setText(`Profit/cup: ${formatMoney(profit)}`);
  }

  setVisible(visible: boolean): void {
    this.container.setVisible(visible);
  }

  destroy(): void {
    this.container.destroy();
  }
}
