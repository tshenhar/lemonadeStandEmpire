import Phaser from 'phaser';
import { GameState, ExpansionOffer } from '../types/GameState';
import { ExpansionSystem } from '../systems/ExpansionSystem';
import { formatMoney } from '../utils/FormatUtils';
import { FONT_FAMILY } from '../utils/FontUtils';

export class ExpansionPanel {
  private container: Phaser.GameObjects.Container;
  private onComplete: () => void;

  constructor(scene: Phaser.Scene, state: GameState, offer: ExpansionOffer, onComplete: () => void) {
    this.onComplete = onComplete;

    this.container = scene.add.container(480, 320);
    this.container.setDepth(500);
    this.container.setScrollFactor(0);

    // Dimmed overlay
    const overlay = scene.add.rectangle(0, 0, 960, 640, 0x000000, 0.6);
    overlay.setInteractive(); // block clicks
    this.container.add(overlay);

    // Panel background
    const panelWidth = 380;
    const panelHeight = 280;
    const bg = scene.add.rectangle(0, 0, panelWidth, panelHeight, 0x1e293b, 0.95);
    bg.setStrokeStyle(2, 0xfbbf24);
    this.container.add(bg);

    // Title
    const title = scene.add.text(0, -panelHeight / 2 + 18, 'New Location Available!', {
      fontSize: '14px',
      color: '#fbbf24',
      fontFamily: FONT_FAMILY,
    });
    title.setOrigin(0.5);
    this.container.add(title);

    // Location name
    const locName = scene.add.text(0, -panelHeight / 2 + 42, offer.location.name, {
      fontSize: '16px',
      color: '#e2e8f0',
      fontFamily: FONT_FAMILY,
      fontStyle: 'bold',
    });
    locName.setOrigin(0.5);
    this.container.add(locName);

    // Details
    const style: Phaser.Types.GameObjects.Text.TextStyle = {
      fontSize: '11px',
      color: '#e2e8f0',
      fontFamily: FONT_FAMILY,
    };

    const details = [
      { label: 'Purchase Cost', value: formatMoney(offer.location.cost) },
      { label: 'Daily Rent', value: `${formatMoney(offer.location.dailyRent)}/day` },
      { label: 'Traffic Bonus', value: `+${Math.round((offer.location.trafficMultiplier - 1.0) * 100)}%` },
    ];

    details.forEach((detail, i) => {
      const y = -panelHeight / 2 + 68 + i * 18;
      const label = scene.add.text(-panelWidth / 2 + 30, y, detail.label, style);
      this.container.add(label);
      const val = scene.add.text(panelWidth / 2 - 30, y, detail.value, {
        ...style,
        color: '#4ade80',
      });
      val.setOrigin(1, 0);
      this.container.add(val);
    });

    // Estimated impact
    const additionalCustomers = ExpansionSystem.estimateAdditionalCustomers(state, offer.location);
    const impactY = -panelHeight / 2 + 130;
    const impact = scene.add.text(0, impactY, `Could add ~${additionalCustomers} customers/day`, {
      fontSize: '11px',
      color: '#60a5fa',
      fontFamily: FONT_FAMILY,
    });
    impact.setOrigin(0.5);
    this.container.add(impact);

    // Expiry notice
    const expiryY = impactY + 20;
    const expiry = scene.add.text(0, expiryY, `Offer expires after Day ${offer.expiresDay}`, {
      fontSize: '10px',
      color: '#94a3b8',
      fontFamily: FONT_FAMILY,
    });
    expiry.setOrigin(0.5);
    this.container.add(expiry);

    // Cash display
    const cashY = expiryY + 22;
    const cashDisplay = scene.add.text(0, cashY, `Your Cash: ${formatMoney(state.cash)}`, {
      fontSize: '11px',
      color: state.cash >= offer.location.cost ? '#4ade80' : '#ef4444',
      fontFamily: FONT_FAMILY,
    });
    cashDisplay.setOrigin(0.5);
    this.container.add(cashDisplay);

    // Buttons
    const btnY = panelHeight / 2 - 35;
    const canAfford = state.cash >= offer.location.cost;

    // Buy button
    const buyBg = scene.add.rectangle(-70, btnY, 120, 30, canAfford ? 0x4ade80 : 0x475569);
    buyBg.setStrokeStyle(2, canAfford ? 0x22c55e : 0x64748b);
    if (canAfford) {
      buyBg.setInteractive({ useHandCursor: true });
      buyBg.on('pointerover', () => buyBg.setFillStyle(0x22c55e));
      buyBg.on('pointerout', () => buyBg.setFillStyle(0x4ade80));
      buyBg.on('pointerdown', () => {
        ExpansionSystem.purchaseStand(state, offer.location.id);
        this.onComplete();
      });
    }
    this.container.add(buyBg);

    const buyLabel = scene.add.text(-70, btnY, canAfford ? 'Buy' : "Can't afford", {
      fontSize: '10px',
      color: canAfford ? '#000000' : '#94a3b8',
      fontFamily: FONT_FAMILY,
    });
    buyLabel.setOrigin(0.5);
    this.container.add(buyLabel);

    // Pass button
    const passBg = scene.add.rectangle(70, btnY, 120, 30, 0x475569);
    passBg.setStrokeStyle(2, 0x64748b);
    passBg.setInteractive({ useHandCursor: true });
    passBg.on('pointerover', () => passBg.setFillStyle(0x64748b));
    passBg.on('pointerout', () => passBg.setFillStyle(0x475569));
    passBg.on('pointerdown', () => {
      this.onComplete();
    });
    this.container.add(passBg);

    const passLabel = scene.add.text(70, btnY, 'Pass', {
      fontSize: '10px',
      color: '#e2e8f0',
      fontFamily: FONT_FAMILY,
    });
    passLabel.setOrigin(0.5);
    this.container.add(passLabel);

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

  destroy(): void {
    this.container.destroy();
  }
}
