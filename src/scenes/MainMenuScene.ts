import Phaser from 'phaser';
import { SaveSystem } from '../systems/SaveSystem';
import { AudioSystem } from '../systems/AudioSystem';
import { FONT_FAMILY } from '../utils/FontUtils';

export class MainMenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MainMenuScene' });
  }

  create(): void {
    const { width, height } = this.cameras.main;

    this.cameras.main.setBackgroundColor('#1a1a2e');

    // Start menu music
    AudioSystem.init(this);
    AudioSystem.playMusic('music-menu');

    // Decorative lemon
    const lemon = this.add.ellipse(width / 2, 150, 60, 45, 0xfde047);
    lemon.setStrokeStyle(3, 0xeab308);
    this.tweens.add({
      targets: lemon,
      y: 145,
      scaleX: 1.05,
      scaleY: 0.95,
      duration: 1500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Leaf
    const leaf = this.add.ellipse(width / 2 + 25, 130, 20, 10, 0x4ade80);
    leaf.setAngle(-30);
    this.tweens.add({
      targets: leaf,
      angle: -25,
      duration: 1500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Title
    const title = this.add.text(width / 2, 215, 'LEMONADE\n STAND\nEMPIRE', {
      fontSize: '20px',
      color: '#fbbf24',
      fontFamily: FONT_FAMILY,
      align: 'center',
      lineSpacing: 6,
    });
    title.setOrigin(0.5);

    // Subtitle
    const subtitle = this.add.text(width / 2, 300, 'Build your lemonade business!', {
      fontSize: '7px',
      color: '#94a3b8',
      fontFamily: FONT_FAMILY,
    });
    subtitle.setOrigin(0.5);

    const saves = SaveSystem.getSlotInfo();
    const hasSave = saves.some(s => s.exists);

    let yPos = 350;

    this.createButton(width / 2, yPos, 'NEW GAME', () => {
      // Find first empty slot
      const emptySlot = saves.find(s => !s.exists);
      if (emptySlot) {
        this.scene.start('TownScene', { slot: emptySlot.slot, newGame: true });
      } else {
        // All slots full — let user pick one to overwrite
        this.showSaveSlots('new');
      }
    });
    yPos += 50;

    if (hasSave) {
      this.createButton(width / 2, yPos, 'CONTINUE', () => {
        this.showSaveSlots('load');
      });
      yPos += 50;
    }

    this.add.text(width / 2, height - 30, 'v0.1.0', {
      fontSize: '6px',
      color: '#475569',
      fontFamily: FONT_FAMILY,
    }).setOrigin(0.5);
  }

  private createButton(x: number, y: number, label: string, onClick: () => void): Phaser.GameObjects.Container {
    const container = this.add.container(x, y);

    const bg = this.add.rectangle(0, 0, 200, 36, 0x334155);
    bg.setStrokeStyle(2, 0xfbbf24);
    bg.setInteractive({ useHandCursor: true });

    bg.on('pointerover', () => { bg.setFillStyle(0x475569); AudioSystem.playSFX('sfx-select', 0.3); });
    bg.on('pointerout', () => bg.setFillStyle(0x334155));
    bg.on('pointerdown', () => { AudioSystem.playSFX('sfx-enter'); onClick(); });

    const text = this.add.text(0, 0, label, {
      fontSize: '10px',
      color: '#fbbf24',
      fontFamily: FONT_FAMILY,
    });
    text.setOrigin(0.5);

    container.add([bg, text]);
    return container;
  }

  private showSaveSlots(mode: 'new' | 'load' | 'save', state?: any): void {
    const { width, height } = this.cameras.main;
    const overlay = this.add.container(0, 0);
    overlay.setDepth(100);

    const dim = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.7);
    dim.setInteractive();
    overlay.add(dim);

    const panel = this.add.rectangle(width / 2, height / 2, 360, 280, 0x1e293b, 0.95);
    panel.setStrokeStyle(2, 0xfbbf24);
    overlay.add(panel);

    let titleText = 'LOAD GAME';
    if (mode === 'new') titleText = 'OVERWRITE SLOT';
    if (mode === 'save') titleText = 'SAVE GAME';

    const title = this.add.text(width / 2, height / 2 - 110, titleText, {
      fontSize: '10px', color: '#fbbf24', fontFamily: FONT_FAMILY,
    });
    title.setOrigin(0.5);
    overlay.add(title);

    if (mode === 'new') {
      const hint = this.add.text(width / 2, height / 2 - 90, 'All slots full. Pick one to overwrite.', {
        fontSize: '6px', color: '#ef4444', fontFamily: FONT_FAMILY,
      });
      hint.setOrigin(0.5);
      overlay.add(hint);
    }

    const saves = SaveSystem.getSlotInfo();
    saves.forEach((save, i) => {
      const y = height / 2 - 40 + i * 55;
      const slotBg = this.add.rectangle(width / 2, y, 300, 40, 0x334155);
      slotBg.setStrokeStyle(1, 0x475569);
      slotBg.setInteractive({ useHandCursor: true });

      let label: string;
      if (save.exists) {
        label = `Slot ${i + 1}: Day ${save.day}  $${save.cash!.toFixed(0)}`;
      } else {
        label = `Slot ${i + 1}: Empty`;
      }

      const slotText = this.add.text(width / 2, y, label, {
        fontSize: '7px', color: '#e2e8f0', fontFamily: FONT_FAMILY,
      });
      slotText.setOrigin(0.5);

      slotBg.on('pointerover', () => slotBg.setFillStyle(0x475569));
      slotBg.on('pointerout', () => slotBg.setFillStyle(0x334155));
      slotBg.on('pointerdown', () => {
        if (mode === 'new') {
          // Overwrite with new game
          SaveSystem.delete(i);
          this.scene.start('TownScene', { slot: i, newGame: true });
        } else if (mode === 'load' && save.exists) {
          this.scene.start('TownScene', { slot: i, newGame: false });
        }
      });

      overlay.add([slotBg, slotText]);
    });

    const closeBtn = this.add.text(width / 2, height / 2 + 120, '[ BACK ]', {
      fontSize: '7px', color: '#ef4444', fontFamily: FONT_FAMILY,
    });
    closeBtn.setOrigin(0.5);
    closeBtn.setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => overlay.destroy());
    overlay.add(closeBtn);
  }
}
