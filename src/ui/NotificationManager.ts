import Phaser from 'phaser';
import { FONT_FAMILY } from '../utils/FontUtils';

interface Notification {
  text: string;
  color: number;
  container: Phaser.GameObjects.Container;
  timer: number;
}

export class NotificationManager {
  private scene: Phaser.Scene;
  private notifications: Notification[] = [];
  private yStart: number = 56;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  show(text: string, color: number = 0xffffff, duration: number = 3000): void {
    duration *= 2;
    const y = this.yStart + this.notifications.length * 30;
    const container = this.scene.add.container(480, y);
    container.setDepth(1000);
    container.setScrollFactor(0);

    const bg = this.scene.add.rectangle(0, 0, 500, 24, 0x000000, 0.8);
    bg.setStrokeStyle(1, color);
    container.add(bg);

    const label = this.scene.add.text(0, 0, text, {
      fontSize: '7px',
      color: '#' + color.toString(16).padStart(6, '0'),
      fontFamily: FONT_FAMILY,
      wordWrap: { width: 480 },
    });
    label.setOrigin(0.5);
    container.add(label);

    container.setAlpha(0);
    this.scene.tweens.add({
      targets: container,
      alpha: 1,
      duration: 200,
    });

    const notif: Notification = { text, color, container, timer: duration };
    this.notifications.push(notif);
  }

  showMoney(amount: number, x: number, y: number): void {
    const color = amount >= 0 ? '#4ade80' : '#ef4444';
    const prefix = amount >= 0 ? '+' : '';
    const text = this.scene.add.text(x, y, `${prefix}$${Math.abs(amount).toFixed(2)}`, {
      fontSize: '8px',
      color,
      fontFamily: FONT_FAMILY,
    });
    text.setOrigin(0.5);
    text.setDepth(900);

    this.scene.tweens.add({
      targets: text,
      y: y - 30,
      alpha: 0,
      duration: 1200,
      ease: 'Power2',
      onComplete: () => text.destroy(),
    });
  }

  update(delta: number): void {
    for (let i = this.notifications.length - 1; i >= 0; i--) {
      this.notifications[i].timer -= delta;
      if (this.notifications[i].timer <= 0) {
        const n = this.notifications[i];
        this.scene.tweens.add({
          targets: n.container,
          alpha: 0,
          duration: 300,
          onComplete: () => {
            n.container?.destroy();
          },
        });
        this.notifications.splice(i, 1);
      }
    }
  }

  clear(): void {
    this.notifications.forEach(n => n.container.destroy());
    this.notifications = [];
  }
}
