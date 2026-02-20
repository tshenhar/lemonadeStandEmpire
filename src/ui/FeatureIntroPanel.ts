import Phaser from 'phaser';
import { FONT_FAMILY } from '../utils/FontUtils';

export interface FeatureIntro {
  id: string;
  title: string;
  description: string;
  bullets?: string[];
  icon?: string;
}

export class FeatureIntroPanel {
  private container: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, intro: FeatureIntro, onDismiss: () => void) {
    this.container = scene.add.container(480, 320);
    this.container.setDepth(600);
    this.container.setScrollFactor(0);

    // Dimmed overlay
    const overlay = scene.add.rectangle(0, 0, 960, 640, 0x000000, 0.6);
    overlay.setInteractive(); // block clicks
    this.container.add(overlay);

    // Panel background
    const panelWidth = 360;
    const bulletCount = intro.bullets?.length || 0;
    const panelHeight = 160 + bulletCount * 18;
    const bg = scene.add.rectangle(0, 0, panelWidth, panelHeight, 0x1e293b, 0.95);
    bg.setStrokeStyle(2, 0xfbbf24);
    this.container.add(bg);

    // Icon (optional)
    let yOffset = -panelHeight / 2 + 22;
    if (intro.icon) {
      const icon = scene.add.text(0, yOffset, intro.icon, {
        fontSize: '18px',
        fontFamily: FONT_FAMILY,
      });
      icon.setOrigin(0.5);
      this.container.add(icon);
      yOffset += 24;
    }

    // Title
    const title = scene.add.text(0, yOffset, intro.title, {
      fontSize: '13px',
      color: '#fbbf24',
      fontFamily: FONT_FAMILY,
    });
    title.setOrigin(0.5);
    this.container.add(title);
    yOffset += 22;

    // Description
    const desc = scene.add.text(0, yOffset, intro.description, {
      fontSize: '9px',
      color: '#e2e8f0',
      fontFamily: FONT_FAMILY,
      align: 'center',
      wordWrap: { width: panelWidth - 40 },
    });
    desc.setOrigin(0.5);
    this.container.add(desc);
    yOffset += desc.height + 12;

    // Bullet points
    if (intro.bullets) {
      for (const bullet of intro.bullets) {
        const bulletText = scene.add.text(0, yOffset, `- ${bullet}`, {
          fontSize: '8px',
          color: '#94a3b8',
          fontFamily: FONT_FAMILY,
          align: 'center',
          wordWrap: { width: panelWidth - 60 },
        });
        bulletText.setOrigin(0.5);
        this.container.add(bulletText);
        yOffset += 18;
      }
    }

    // "Got it!" button
    const btnY = panelHeight / 2 - 25;
    const btnBg = scene.add.rectangle(0, btnY, 100, 28, 0x4ade80);
    btnBg.setStrokeStyle(2, 0x22c55e);
    btnBg.setInteractive({ useHandCursor: true });
    btnBg.on('pointerover', () => btnBg.setFillStyle(0x22c55e));
    btnBg.on('pointerout', () => btnBg.setFillStyle(0x4ade80));
    btnBg.on('pointerdown', () => {
      this.destroy();
      onDismiss();
    });
    this.container.add(btnBg);

    const btnLabel = scene.add.text(0, btnY, 'Got it!', {
      fontSize: '10px',
      color: '#000000',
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
      duration: 300,
      ease: 'Back.easeOut',
    });
  }

  destroy(): void {
    this.container.destroy();
  }
}
