import Phaser from 'phaser';
import { GameState } from '../types/GameState';
import { ForecastSystem } from '../systems/ForecastSystem';
import { formatMoney } from '../utils/FormatUtils';
import { FONT_FAMILY } from '../utils/FontUtils';

export class ForecastPanel {
  private container: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, state: GameState) {
    const forecast = ForecastSystem.generateForecast(state);

    this.container = scene.add.container(480, 175);
    this.container.setDepth(200);
    this.container.setScrollFactor(0);

    const panelWidth = 340;
    const warningCount = Math.min(forecast.warnings.length, 3);
    const panelHeight = 100 + warningCount * 16;

    // Background
    const profitPositive = forecast.estimatedProfit >= 0;
    const borderColor = profitPositive ? 0x4ade80 : 0xef4444;
    const bg = scene.add.rectangle(0, 0, panelWidth, panelHeight, 0x1e293b, 0.92);
    bg.setStrokeStyle(2, borderColor);
    this.container.add(bg);

    // Title
    const confidenceLabel = forecast.confidence === 'high' ? 'HIGH' :
                            forecast.confidence === 'medium' ? 'MED' : 'LOW';
    const title = scene.add.text(0, -panelHeight / 2 + 12, `Profit Forecast [${confidenceLabel}]`, {
      fontSize: '11px',
      color: '#fbbf24',
      fontFamily: FONT_FAMILY,
    });
    title.setOrigin(0.5);
    this.container.add(title);

    // Stats
    const style: Phaser.Types.GameObjects.Text.TextStyle = {
      fontSize: '10px',
      color: '#e2e8f0',
      fontFamily: FONT_FAMILY,
    };

    const rows = [
      { label: 'Est. Customers', value: `${forecast.estimatedCustomers}` },
      { label: 'Est. Cups Sold', value: `${forecast.estimatedCupsSold}` },
      { label: 'Est. Revenue', value: formatMoney(forecast.estimatedRevenue), color: '#4ade80' },
      { label: 'Est. Costs', value: `-${formatMoney(forecast.estimatedCosts)}`, color: '#ef4444' },
      { label: 'Est. Profit', value: formatMoney(forecast.estimatedProfit), color: profitPositive ? '#4ade80' : '#ef4444' },
    ];

    rows.forEach((row, i) => {
      const y = -panelHeight / 2 + 28 + i * 14;
      const label = scene.add.text(-panelWidth / 2 + 12, y, row.label, style);
      this.container.add(label);

      const val = scene.add.text(panelWidth / 2 - 12, y, row.value, {
        ...style,
        color: row.color || '#e2e8f0',
      });
      val.setOrigin(1, 0);
      this.container.add(val);
    });

    // Warnings
    if (forecast.warnings.length > 0) {
      const warningStartY = -panelHeight / 2 + 28 + rows.length * 14 + 8;
      forecast.warnings.slice(0, 3).forEach((warning, i) => {
        const warnText = scene.add.text(-panelWidth / 2 + 16, warningStartY + i * 16, `! ${warning}`, {
          fontSize: '8px',
          color: '#fb923c',
          fontFamily: FONT_FAMILY,
          wordWrap: { width: panelWidth - 32 },
        });
        this.container.add(warnText);
      });
    }

    // Animate in
    this.container.setAlpha(0);
    this.container.setScale(0.9);
    scene.tweens.add({
      targets: this.container,
      alpha: 1,
      scale: 1,
      duration: 300,
      ease: 'Power2',
    });
  }

  destroy(): void {
    this.container.destroy();
  }
}
