import Phaser from 'phaser';
import { GameState } from '../types/GameState';
import { SHOP_ITEMS } from '../systems/SupplySystem';
import { formatMoney } from '../utils/FormatUtils';
import { FONT_FAMILY } from '../utils/FontUtils';

export class ShopPanel {
  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private stockTexts: Map<string, Phaser.GameObjects.Text> = new Map();
  private priceTexts: Map<string, Phaser.GameObjects.Text> = new Map();
  private buy1Texts: Map<string, Phaser.GameObjects.Text> = new Map();
  private buyBulkTexts: Map<string, Phaser.GameObjects.Text> = new Map();
  private onBuy: (key: string, bulk: boolean) => void;

  constructor(scene: Phaser.Scene, state: GameState, onBuy: (key: string, bulk: boolean) => void) {
    this.scene = scene;
    this.onBuy = onBuy;

    this.container = scene.add.container(690, 455);
    this.container.setDepth(200);
    this.container.setScrollFactor(0);

    const bg = scene.add.rectangle(135, 85, 270, 170, 0x1e293b, 0.92);
    bg.setStrokeStyle(2, 0x475569);
    this.container.add(bg);

    const title = scene.add.text(135, 14, 'SUPPLY SHOP', {
      fontSize: '8px', color: '#fbbf24', fontFamily: FONT_FAMILY,
    });
    title.setOrigin(0.5);
    this.container.add(title);

    const names = ['Lemons', 'Sugar', 'Water', 'Ice'];
    SHOP_ITEMS.forEach((item, i) => {
      const y = 38 + i * 32;

      const label = scene.add.text(8, y, names[i], {
        fontSize: '7px', color: '#e2e8f0', fontFamily: FONT_FAMILY,
      });
      this.container.add(label);

      const stock = scene.add.text(75, y, '', {
        fontSize: '7px', color: '#94a3b8', fontFamily: FONT_FAMILY,
      });
      this.stockTexts.set(item.key, stock);
      this.container.add(stock);

      // Price indicator
      const priceText = scene.add.text(75, y + 12, '', {
        fontSize: '7px', color: '#94a3b8', fontFamily: FONT_FAMILY,
      });
      this.priceTexts.set(item.key, priceText);
      this.container.add(priceText);

      // Buy 1 button
      const buy1Bg = scene.add.rectangle(148, y + 5, 56, 16, 0x334155);
      buy1Bg.setStrokeStyle(1, 0x475569);
      buy1Bg.setInteractive({ useHandCursor: true });
      buy1Bg.on('pointerdown', () => this.onBuy(item.key, false));
      buy1Bg.on('pointerover', () => buy1Bg.setFillStyle(0x475569));
      buy1Bg.on('pointerout', () => buy1Bg.setFillStyle(0x334155));
      this.container.add(buy1Bg);

      const buy1Text = scene.add.text(148, y + 5, '', {
        fontSize: '7px', color: '#4ade80', fontFamily: FONT_FAMILY,
      });
      buy1Text.setOrigin(0.5);
      this.buy1Texts.set(item.key, buy1Text);
      this.container.add(buy1Text);

      // Buy bulk button
      const buyBulkBg = scene.add.rectangle(218, y + 5, 66, 16, 0x334155);
      buyBulkBg.setStrokeStyle(1, 0x475569);
      buyBulkBg.setInteractive({ useHandCursor: true });
      buyBulkBg.on('pointerdown', () => this.onBuy(item.key, true));
      buyBulkBg.on('pointerover', () => buyBulkBg.setFillStyle(0x475569));
      buyBulkBg.on('pointerout', () => buyBulkBg.setFillStyle(0x334155));
      this.container.add(buyBulkBg);

      const buyBulkText = scene.add.text(218, y + 5, '', {
        fontSize: '7px', color: '#60a5fa', fontFamily: FONT_FAMILY,
      });
      buyBulkText.setOrigin(0.5);
      this.buyBulkTexts.set(item.key, buyBulkText);
      this.container.add(buyBulkText);
    });

    this.updateDisplay(state);
  }

  updateDisplay(state: GameState): void {
    SHOP_ITEMS.forEach(item => {
      const stockText = this.stockTexts.get(item.key);
      if (stockText) {
        const amount = state.supplies[item.key];
        stockText.setText(`x${amount}`);
        stockText.setColor(amount < 5 ? '#ef4444' : '#94a3b8');
      }

      const multiplier = state.supplyPriceMultipliers?.[item.key] ?? 1;
      const unitPrice = Math.round(item.unitCost * multiplier * 100) / 100;
      const bulkPrice = Math.round(item.bulkCost * multiplier * 100) / 100;

      // Price indicator with arrow
      const priceText = this.priceTexts.get(item.key);
      if (priceText) {
        if (multiplier > 1.2) {
          priceText.setText(`${formatMoney(unitPrice)} ▲▲`);
          priceText.setColor('#dc2626');
        } else if (multiplier > 1.05) {
          priceText.setText(`${formatMoney(unitPrice)} ▲`);
          priceText.setColor('#ef4444');
        } else if (multiplier < 0.95) {
          priceText.setText(`${formatMoney(unitPrice)} ▼`);
          priceText.setColor('#4ade80');
        } else {
          priceText.setText(`${formatMoney(unitPrice)}`);
          priceText.setColor('#94a3b8');
        }
      }

      // Update button labels with prices
      const buy1Text = this.buy1Texts.get(item.key);
      if (buy1Text) {
        buy1Text.setText(`+1 ${formatMoney(unitPrice)}`);
      }
      const buyBulkText = this.buyBulkTexts.get(item.key);
      if (buyBulkText) {
        buyBulkText.setText(`+${item.bulkAmount} ${formatMoney(bulkPrice)}`);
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
