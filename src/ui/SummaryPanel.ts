import Phaser from 'phaser';
import { DaySummary, GameState } from '../types/GameState';
import { formatMoney } from '../utils/FormatUtils';
import { WeatherSystem } from '../systems/WeatherSystem';
import { FONT_FAMILY } from '../utils/FontUtils';

export class SummaryPanel {
  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private onContinue: () => void;

  constructor(scene: Phaser.Scene, summary: DaySummary, state: GameState, onContinue: () => void) {
    this.scene = scene;
    this.onContinue = onContinue;

    this.container = scene.add.container(480, 320);
    this.container.setDepth(500);
    this.container.setScrollFactor(0);

    // Dimmed overlay
    const overlay = scene.add.rectangle(0, 0, 960, 640, 0x000000, 0.6);
    overlay.setInteractive(); // block clicks through
    this.container.add(overlay);

    const hasChart = state.daySummaries.length >= 2;
    const multiStandCount = state.stands.filter(s => s.purchased).length;
    const extraStandRows = multiStandCount > 1 ? (multiStandCount + 1) : 0; // +1 for blank separator row
    const hasMomentum = (state.reputationMomentum ?? 0) !== 0 ? 1 : 0;
    const panelHeight = (hasChart ? 440 : 380) + (extraStandRows + hasMomentum) * 17;

    // Panel background
    const bg = scene.add.rectangle(0, 0, 420, panelHeight, 0x1e293b, 0.95);
    bg.setStrokeStyle(2, 0xfbbf24);
    this.container.add(bg);

    const topY = -panelHeight / 2 + 20;

    // Title
    const titleText = scene.add.text(0, topY, `Day ${summary.day} Summary`, {
      fontSize: '12px', color: '#fbbf24', fontFamily: FONT_FAMILY,
    });
    titleText.setOrigin(0.5);
    this.container.add(titleText);

    // Weather
    const weatherLabel = WeatherSystem.getWeatherLabel(summary.weather);
    const weatherLine = scene.add.text(0, topY + 22, `${weatherLabel}`, {
      fontSize: '7px', color: '#94a3b8', fontFamily: FONT_FAMILY,
    });
    weatherLine.setOrigin(0.5);
    this.container.add(weatherLine);

    const style: Phaser.Types.GameObjects.Text.TextStyle = {
      fontSize: '7px', color: '#e2e8f0', fontFamily: FONT_FAMILY,
    };

    const rows: [string, string, string?][] = [
      ['Cups Sold', `${summary.cupsSold}/${summary.customersTotal}`],
      ['Returning', `${summary.returningCustomers ?? 0}`],
      ['Revenue', formatMoney(summary.revenue), '#4ade80'],
      ['', ''],
      ['  Lemons', `-${formatMoney(summary.costLemons)}`],
      ['  Sugar', `-${formatMoney(summary.costSugar)}`],
      ['  Water', `-${formatMoney(summary.costWater)}`],
      ['  Ice', `-${formatMoney(summary.costIce)}`],
      ['  Marketing', `-${formatMoney(summary.costMarketing)}`],
      ['  Rent', `-${formatMoney(summary.costRent)}`],
      ['Total Costs', `-${formatMoney(summary.totalCosts)}`, '#ef4444'],
      ['', ''],
      ['NET PROFIT', formatMoney(summary.profit), summary.profit >= 0 ? '#4ade80' : '#ef4444'],
      ['', ''],
      ['Cash', formatMoney(state.cash)],
      ['Reputation', `${Math.round(state.reputation)} (${summary.reputationChange >= 0 ? '+' : ''}${summary.reputationChange.toFixed(1)})`],
    ];

    // Add momentum row if momentum is non-zero
    const momentum = state.reputationMomentum ?? 0;
    if (momentum !== 0) {
      const momentumColor = momentum > 0 ? '#4ade80' : '#ef4444';
      const streak = state.reputationStreak ?? 0;
      let momentumLabel = `Momentum ${momentum > 0 ? '+' : ''}${momentum}`;
      if (Math.abs(streak) >= 2) momentumLabel += ` (${streak > 0 ? '+' : ''}${streak} streak)`;
      rows.push(['Momentum', momentumLabel, momentumColor]);
    }

    // Add per-stand breakdown if multiple stands
    const purchasedStands = state.stands.filter(s => s.purchased);
    if (purchasedStands.length > 1 && state.cupsSoldPerStand) {
      rows.push(['', '']);
      for (const stand of purchasedStands) {
        const cups = state.cupsSoldPerStand[stand.id] ?? 0;
        rows.push([`  ${stand.name}`, `${cups} cups`]);
      }
    }

    const rowStartY = topY + 45;
    rows.forEach((row, i) => {
      const y = rowStartY + i * 17;
      if (row[0]) {
        const label = scene.add.text(-180, y, row[0], style);
        this.container.add(label);
        const val = scene.add.text(180, y, row[1], {
          ...style,
          color: row[2] || '#e2e8f0',
        });
        val.setOrigin(1, 0);
        this.container.add(val);
      }
    });

    // Tip
    const tipY = rowStartY + rows.length * 17 + 5;
    if (summary.tip) {
      const tip = scene.add.text(0, tipY, summary.tip, {
        fontSize: '6px', color: '#fbbf24', fontFamily: FONT_FAMILY,
        wordWrap: { width: 360 },
        align: 'center',
      });
      tip.setOrigin(0.5, 0);
      this.container.add(tip);
    }

    // Profit Trend Chart (show if at least 2 days of data)
    if (hasChart) {
      const chartY = tipY + 28;
      this.drawProfitChart(state.daySummaries, chartY);
    }

    // Continue button
    const btnY = panelHeight / 2 - 30;
    const btn = scene.add.rectangle(0, btnY, 160, 30, 0x4ade80);
    btn.setStrokeStyle(2, 0x22c55e);
    btn.setInteractive({ useHandCursor: true });
    let clicked = false;
    btn.on('pointerdown', () => {
      if (clicked) return;
      clicked = true;
      this.onContinue();
    });
    btn.on('pointerover', () => btn.setFillStyle(0x22c55e));
    btn.on('pointerout', () => btn.setFillStyle(0x4ade80));
    this.container.add(btn);

    const btnText = scene.add.text(0, btnY, 'Next Day', {
      fontSize: '8px', color: '#000000', fontFamily: FONT_FAMILY,
    });
    btnText.setOrigin(0.5);
    this.container.add(btnText);

    // Animate in
    this.container.setScale(0.8);
    this.container.setAlpha(0);
    scene.tweens.add({
      targets: this.container,
      scale: 1,
      alpha: 1,
      duration: 300,
      ease: 'Back.easeOut',
    });
  }

  private drawProfitChart(summaries: DaySummary[], chartY: number): void {
    const chartW = 340;
    const chartH = 50;
    const chartX = -chartW / 2;

    // Chart label
    const label = this.scene.add.text(0, chartY - 2, 'Profit Trend', {
      fontSize: '6px', color: '#94a3b8', fontFamily: FONT_FAMILY,
    });
    label.setOrigin(0.5);
    this.container.add(label);

    // Chart background
    const chartBg = this.scene.add.rectangle(0, chartY + chartH / 2 + 8, chartW + 10, chartH + 10, 0x0f172a, 0.5);
    chartBg.setStrokeStyle(1, 0x334155);
    this.container.add(chartBg);

    // Use last 10 days max
    const recent = summaries.slice(-10);
    if (recent.length < 2) return;

    const profits = recent.map(s => s.profit);
    const minProfit = Math.min(...profits, 0);
    const maxProfit = Math.max(...profits, 1);
    const range = maxProfit - minProfit || 1;

    const gfx = this.scene.add.graphics();
    gfx.setDepth(501);

    // Zero line
    const zeroY = chartY + 8 + chartH - ((0 - minProfit) / range) * chartH;
    gfx.lineStyle(1, 0x475569, 0.5);
    gfx.lineBetween(chartX, zeroY, chartX + chartW, zeroY);

    // Draw profit line
    gfx.lineStyle(2, 0x4ade80, 1);
    gfx.beginPath();

    const points: { x: number; y: number }[] = [];
    recent.forEach((s, i) => {
      const px = chartX + (i / (recent.length - 1)) * chartW;
      const py = chartY + 8 + chartH - ((s.profit - minProfit) / range) * chartH;
      points.push({ x: px, y: py });
      if (i === 0) {
        gfx.moveTo(px, py);
      } else {
        gfx.lineTo(px, py);
      }
    });
    gfx.strokePath();

    // Draw dots at each data point
    points.forEach((pt, i) => {
      const profit = recent[i].profit;
      const dotColor = profit >= 0 ? 0x4ade80 : 0xef4444;
      gfx.fillStyle(dotColor, 1);
      gfx.fillCircle(pt.x, pt.y, 3);
    });

    // Day labels at start and end
    const startLabel = this.scene.add.text(chartX, chartY + chartH + 12, `D${recent[0].day}`, {
      fontSize: '5px', color: '#64748b', fontFamily: FONT_FAMILY,
    });
    this.container.add(startLabel);

    const endLabel = this.scene.add.text(chartX + chartW, chartY + chartH + 12, `D${recent[recent.length - 1].day}`, {
      fontSize: '5px', color: '#64748b', fontFamily: FONT_FAMILY,
    });
    endLabel.setOrigin(1, 0);
    this.container.add(endLabel);

    this.container.add(gfx);
  }

  destroy(): void {
    // Destroy immediately to prevent blocking overlay from persisting
    this.container.destroy();
  }
}
