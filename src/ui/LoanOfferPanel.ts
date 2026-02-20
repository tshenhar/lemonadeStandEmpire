import Phaser from 'phaser';
import { formatMoney } from '../utils/FormatUtils';
import { FONT_FAMILY } from '../utils/FontUtils';

export class LoanOfferPanel {
  private container: Phaser.GameObjects.Container;

  constructor(
    scene: Phaser.Scene,
    amount: number,
    interestRate: number,
    repaymentRate: number,
    onAccept: () => void,
    onDecline: () => void,
  ) {
    this.container = scene.add.container(480, 320);
    this.container.setDepth(500);
    this.container.setScrollFactor(0);

    // Dimmed overlay
    const overlay = scene.add.rectangle(0, 0, 960, 640, 0x000000, 0.6);
    overlay.setInteractive();
    this.container.add(overlay);

    // Panel
    const panelWidth = 380;
    const panelHeight = 300;
    const bg = scene.add.rectangle(0, 0, panelWidth, panelHeight, 0x1e293b, 0.95);
    bg.setStrokeStyle(2, 0xfbbf24);
    this.container.add(bg);

    // Title
    const title = scene.add.text(0, -panelHeight / 2 + 20, 'Emergency Loan Available', {
      fontSize: '13px',
      color: '#fbbf24',
      fontFamily: FONT_FAMILY,
    });
    title.setOrigin(0.5);
    this.container.add(title);

    // Flavor text
    const flavor = scene.add.text(0, -panelHeight / 2 + 42, "You're in debt! A local investor\nis willing to help.", {
      fontSize: '9px',
      color: '#94a3b8',
      fontFamily: FONT_FAMILY,
      align: 'center',
    });
    flavor.setOrigin(0.5);
    this.container.add(flavor);

    // Details
    const detailStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontSize: '10px',
      color: '#e2e8f0',
      fontFamily: FONT_FAMILY,
    };

    const details = [
      { label: 'Loan Amount', value: formatMoney(amount), color: '#4ade80' },
      { label: 'Daily Interest', value: `${Math.round(interestRate * 100)}%`, color: '#fbbf24' },
      { label: 'Auto-Repayment', value: `${Math.round(repaymentRate * 100)}% of daily sales`, color: '#60a5fa' },
    ];

    details.forEach((d, i) => {
      const y = -panelHeight / 2 + 72 + i * 20;
      const label = scene.add.text(-panelWidth / 2 + 30, y, d.label, detailStyle);
      this.container.add(label);
      const val = scene.add.text(panelWidth / 2 - 30, y, d.value, {
        ...detailStyle,
        color: d.color,
      });
      val.setOrigin(1, 0);
      this.container.add(val);
    });

    // Explanation
    const explainY = -panelHeight / 2 + 142;
    const explain = scene.add.text(0, explainY, '30% of daily sales go toward\nrepayment. Interest compounds daily.', {
      fontSize: '8px',
      color: '#93c5fd',
      fontFamily: FONT_FAMILY,
      align: 'center',
    });
    explain.setOrigin(0.5);
    this.container.add(explain);

    // Warning
    const warnY = explainY + 36;
    const warn = scene.add.text(0, warnY, 'If debt exceeds 3x the loan,\nit\'s forgiven but reputation drops -10', {
      fontSize: '8px',
      color: '#ef4444',
      fontFamily: FONT_FAMILY,
      align: 'center',
    });
    warn.setOrigin(0.5);
    this.container.add(warn);

    // Buttons
    const btnY = panelHeight / 2 - 35;

    // Accept button (green)
    const acceptBg = scene.add.rectangle(-70, btnY, 120, 30, 0x4ade80);
    acceptBg.setStrokeStyle(2, 0x22c55e);
    acceptBg.setInteractive({ useHandCursor: true });
    acceptBg.on('pointerover', () => acceptBg.setFillStyle(0x22c55e));
    acceptBg.on('pointerout', () => acceptBg.setFillStyle(0x4ade80));
    acceptBg.on('pointerdown', () => onAccept());
    this.container.add(acceptBg);

    const acceptLabel = scene.add.text(-70, btnY, 'Accept Loan', {
      fontSize: '10px',
      color: '#000000',
      fontFamily: FONT_FAMILY,
    });
    acceptLabel.setOrigin(0.5);
    this.container.add(acceptLabel);

    // Decline button (gray)
    const declineBg = scene.add.rectangle(70, btnY, 120, 30, 0x475569);
    declineBg.setStrokeStyle(2, 0x64748b);
    declineBg.setInteractive({ useHandCursor: true });
    declineBg.on('pointerover', () => declineBg.setFillStyle(0x64748b));
    declineBg.on('pointerout', () => declineBg.setFillStyle(0x475569));
    declineBg.on('pointerdown', () => onDecline());
    this.container.add(declineBg);

    const declineLabel = scene.add.text(70, btnY, 'Decline', {
      fontSize: '10px',
      color: '#e2e8f0',
      fontFamily: FONT_FAMILY,
    });
    declineLabel.setOrigin(0.5);
    this.container.add(declineLabel);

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
