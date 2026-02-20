import Phaser from 'phaser';
import { GameState } from '../types/GameState';
import { formatMoney } from '../utils/FormatUtils';
import { FONT_FAMILY } from '../utils/FontUtils';

export class GameOverPanel {
  private container: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, state: GameState, onMainMenu: () => void) {
    this.container = scene.add.container(480, 320);
    this.container.setDepth(600);
    this.container.setScrollFactor(0);

    // Dimmed overlay
    const overlay = scene.add.rectangle(0, 0, 960, 640, 0x000000, 0.75);
    overlay.setInteractive();
    this.container.add(overlay);

    // Panel
    const panelWidth = 400;
    const panelHeight = 340;
    const bg = scene.add.rectangle(0, 0, panelWidth, panelHeight, 0x1e293b, 0.95);
    bg.setStrokeStyle(2, 0xef4444);
    this.container.add(bg);

    let y = -panelHeight / 2 + 24;

    // Title
    const title = scene.add.text(0, y, 'BANKRUPT', {
      fontSize: '18px',
      color: '#ef4444',
      fontFamily: FONT_FAMILY,
    });
    title.setOrigin(0.5);
    this.container.add(title);
    y += 30;

    // Subtitle
    const subtitle = scene.add.text(0, y, "You couldn't repay your debts.\nYour lemonade empire has closed.", {
      fontSize: '9px',
      color: '#94a3b8',
      fontFamily: FONT_FAMILY,
      align: 'center',
    });
    subtitle.setOrigin(0.5);
    this.container.add(subtitle);
    y += 38;

    // Stats
    const statStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontSize: '10px',
      color: '#e2e8f0',
      fontFamily: FONT_FAMILY,
    };
    const valStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontSize: '10px',
      color: '#4ade80',
      fontFamily: FONT_FAMILY,
    };

    const totalRevenue = state.daySummaries.reduce((sum, d) => sum + d.revenue, 0);
    const totalProfit = state.daySummaries.reduce((sum, d) => sum + d.profit, 0);
    const bestDay = state.daySummaries.length > 0
      ? state.daySummaries.reduce((best, d) => d.profit > best.profit ? d : best)
      : null;

    const stats = [
      { label: 'Days Survived', value: `${state.day - 1}` },
      { label: 'Total Cups Sold', value: `${state.totalCupsSold}` },
      { label: 'Total Revenue', value: formatMoney(totalRevenue) },
      { label: 'Total Profit', value: formatMoney(totalProfit), color: totalProfit >= 0 ? '#4ade80' : '#ef4444' },
      { label: 'Best Day', value: bestDay ? `Day ${bestDay.day} (${formatMoney(bestDay.profit)})` : 'N/A' },
      { label: 'Final Reputation', value: `${Math.round(state.reputation)}` },
    ];

    stats.forEach((s) => {
      const label = scene.add.text(-panelWidth / 2 + 40, y, s.label, statStyle);
      this.container.add(label);
      const val = scene.add.text(panelWidth / 2 - 40, y, s.value, {
        ...valStyle,
        color: s.color || '#4ade80',
      });
      val.setOrigin(1, 0);
      this.container.add(val);
      y += 20;
    });

    y += 12;

    // Return to menu button
    const btnBg = scene.add.rectangle(0, y, 180, 34, 0x475569);
    btnBg.setStrokeStyle(2, 0x64748b);
    btnBg.setInteractive({ useHandCursor: true });
    btnBg.on('pointerover', () => btnBg.setFillStyle(0x64748b));
    btnBg.on('pointerout', () => btnBg.setFillStyle(0x475569));
    btnBg.on('pointerdown', () => onMainMenu());
    this.container.add(btnBg);

    const btnLabel = scene.add.text(0, y, 'Return to Menu', {
      fontSize: '10px',
      color: '#e2e8f0',
      fontFamily: FONT_FAMILY,
    });
    btnLabel.setOrigin(0.5);
    this.container.add(btnLabel);

    // Animate in
    this.container.setScale(0.8);
    this.container.setAlpha(0);
    scene.tweens.add({
      targets: this.container,
      scale: 1,
      alpha: 1,
      duration: 400,
      ease: 'Back.easeOut',
    });
  }

  destroy(): void {
    this.container.destroy();
  }
}
