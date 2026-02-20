import Phaser from 'phaser';
import { GameState } from '../types/GameState';
import { FONT_FAMILY } from '../utils/FontUtils';

export class FeedbackPanel {
  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private onContinue: () => void;

  constructor(scene: Phaser.Scene, state: GameState, onContinue: () => void) {
    this.scene = scene;
    this.onContinue = onContinue;

    this.container = scene.add.container(480, 320);
    this.container.setDepth(500);
    this.container.setScrollFactor(0);

    // Dimmed overlay
    const overlay = scene.add.rectangle(0, 0, 960, 640, 0x000000, 0.6);
    overlay.setInteractive(); // block clicks through
    this.container.add(overlay);

    // Pick quotes
    const buyerQuotes = this.pickQuotes(state.customerFeedbacks, 3);
    const nonBuyerQuotes = this.pickQuotes(state.nonBuyerFeedbacks, 2);
    const totalQuotes = buyerQuotes.length + nonBuyerQuotes.length;

    // Panel height adapts to content
    const baseHeight = 120;
    const quoteHeight = totalQuotes * 22;
    const sectionHeaders = (buyerQuotes.length > 0 ? 28 : 0) + (nonBuyerQuotes.length > 0 ? 28 : 0);
    const panelHeight = Math.max(200, baseHeight + quoteHeight + sectionHeaders);

    // Panel background
    const bg = scene.add.rectangle(0, 0, 400, panelHeight, 0x1e293b, 0.95);
    bg.setStrokeStyle(2, 0xfbbf24);
    this.container.add(bg);

    // Title
    const titleText = scene.add.text(0, -panelHeight / 2 + 20, `What Customers Said - Day ${state.day}`, {
      fontSize: '12px', color: '#fbbf24', fontFamily: FONT_FAMILY, fontStyle: 'bold',
    });
    titleText.setOrigin(0.5);
    this.container.add(titleText);

    let yPos = -panelHeight / 2 + 48;

    // No feedback case
    if (totalQuotes === 0) {
      const noFeedback = scene.add.text(0, yPos, 'No customer feedback today.', {
        fontSize: '8px', color: '#94a3b8', fontFamily: FONT_FAMILY,
        fontStyle: 'italic',
      });
      noFeedback.setOrigin(0.5);
      this.container.add(noFeedback);
      yPos += 24;
    }

    // Buyer quotes section
    if (buyerQuotes.length > 0) {
      const buyerHeader = scene.add.text(-170, yPos, 'Happy Customers:', {
        fontSize: '8px', color: '#4ade80', fontFamily: FONT_FAMILY, fontStyle: 'bold',
      });
      this.container.add(buyerHeader);
      yPos += 22;

      buyerQuotes.forEach((quote) => {
        const emoji = this.pickBuyerEmoji();
        const quoteText = scene.add.text(-160, yPos, `${emoji} "${quote}"`, {
          fontSize: '7px', color: '#86efac', fontFamily: FONT_FAMILY,
          fontStyle: 'italic',
          wordWrap: { width: 340 },
        });
        this.container.add(quoteText);
        yPos += 20;
      });

      yPos += 6;
    }

    // Non-buyer quotes section
    if (nonBuyerQuotes.length > 0) {
      const nonBuyerHeader = scene.add.text(-170, yPos, 'Customers Who Passed:', {
        fontSize: '8px', color: '#f87171', fontFamily: FONT_FAMILY, fontStyle: 'bold',
      });
      this.container.add(nonBuyerHeader);
      yPos += 22;

      nonBuyerQuotes.forEach((quote) => {
        const quoteText = scene.add.text(-160, yPos, `"${quote}"`, {
          fontSize: '7px', color: '#fca5a5', fontFamily: FONT_FAMILY,
          fontStyle: 'italic',
          wordWrap: { width: 340 },
        });
        this.container.add(quoteText);
        yPos += 20;
      });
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

    const btnText = scene.add.text(0, btnY, 'Continue', {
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

  private pickQuotes(source: string[], max: number): string[] {
    if (source.length === 0) return [];
    const shuffled = [...source].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, Math.min(max, shuffled.length));
  }

  private pickBuyerEmoji(): string {
    const emojis = [':)', ':D', '=)'];
    return emojis[Math.floor(Math.random() * emojis.length)];
  }

  destroy(): void {
    this.container.destroy();
  }
}
