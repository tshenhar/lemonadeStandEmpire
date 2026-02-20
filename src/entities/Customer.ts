import Phaser from 'phaser';
import { Satisfaction, CustomerRequest, CustomerSegment } from '../types/Enums';
import { FONT_FAMILY } from '../utils/FontUtils';
type CustomerState = 'walking_to_stand' | 'at_stand' | 'walking_away' | 'idle'
                   | 'walking_to_queue' | 'waiting_in_queue';

// Tint colors for customer variety — natural human skin tones
const CUSTOMER_TINTS = [
  0xffe0bd, // light / fair
  0xffcd94, // peach
  0xf1c27d, // warm beige
  0xe0ac69, // tan
  0xc68642, // brown
  0xa0522d, // medium-dark
  0x8d5524, // dark brown
  0xd2a679, // olive
];

export class Customer extends Phaser.GameObjects.Container {
  private characterSprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Rectangle;
  private emoji: Phaser.GameObjects.Text;
  private moveTarget: { x: number; y: number } | null = null;
  private speed: number = 60;
  private customerState: CustomerState = 'idle';
  private waitTimer: number = 0;
  private onComplete?: () => void;
  private usesSprite: boolean = false;
  private hasWalkAnims: boolean = false;
  public gameSpeedMultiplier: number = 1;
  public willBuy: boolean = false;
  public satisfaction: Satisfaction = Satisfaction.NEUTRAL;
  public satisfactionScore: number = 0;
  public assignedStandId: string = 'town_park';
  public segment: CustomerSegment = CustomerSegment.REGULAR;
  public isReturning: boolean = false;

  // Customer request system
  public request: CustomerRequest = CustomerRequest.NONE;
  private requestBubble: Phaser.GameObjects.Container | null = null;
  private returningBadge: Phaser.GameObjects.Arc | null = null;
  private segmentLabel: Phaser.GameObjects.Text | null = null;

  // Precomputed purchase decision (set by TownScene before queueing)
  public precomputedSatisfaction: number = 0;
  public precomputedSatisfactionEnum: Satisfaction = Satisfaction.NEUTRAL;
  public precomputedQuality: number = 0;
  public precomputedTipMultiplier: number = 1;

  // Queue patience system
  public maxPatience: number = 15000;     // ms at 1x speed
  public currentPatience: number = 15000;
  public patienceStage: 0 | 1 | 2 | 3 = 0;
  public onLeaveStand?: () => void;
  public onImpatientLeave?: () => void;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y);

    // Prefer hero spritesheet with walk animations
    if (scene.textures.exists('hero') && scene.anims.exists('hero-walk-right')) {
      const sprite = new Phaser.GameObjects.Sprite(scene, 0, 0, 'hero', 1);
      sprite.setScale(2.5);
      // Apply a random tint for customer variety
      const tint = CUSTOMER_TINTS[Math.floor(Math.random() * CUSTOMER_TINTS.length)];
      sprite.setTint(tint);
      this.characterSprite = sprite;
      this.usesSprite = true;
      this.hasWalkAnims = true;
      this.add(sprite);
    } else if (scene.textures.exists('npc')) {
      // Fallback: NPC spritesheet portraits
      const totalFrames = scene.textures.get('npc').frameTotal - 1;
      const frame = Phaser.Math.Between(0, Math.max(0, totalFrames - 1));
      const sprite = new Phaser.GameObjects.Sprite(scene, 0, 0, 'npc', frame);
      sprite.setScale(2.5);
      this.characterSprite = sprite;
      this.usesSprite = true;
      this.add(sprite);
    } else {
      // Final fallback: colored rectangle NPC
      // Clothing colors for body
      const clothingColors = [0x3b82f6, 0x64748b, 0x8b5cf6, 0xf97316, 0x06b6d4, 0xd946ef];
      const clothingColor = clothingColors[Math.floor(Math.random() * clothingColors.length)];
      const body = new Phaser.GameObjects.Rectangle(scene, 0, 2, 12, 16, clothingColor);
      this.add(body);
      // Head uses natural skin tones
      const skinTones = [0xffe0bd, 0xffcd94, 0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524];
      const skinColor = skinTones[Math.floor(Math.random() * skinTones.length)];
      const head = new Phaser.GameObjects.Rectangle(scene, 0, -8, 10, 10, skinColor);
      head.setStrokeStyle(1, 0xb8860b);
      this.add(head);
      // Eyes
      this.add(new Phaser.GameObjects.Rectangle(scene, -2, -9, 2, 2, 0x1e293b));
      this.add(new Phaser.GameObjects.Rectangle(scene, 2, -9, 2, 2, 0x1e293b));
      this.characterSprite = body;
    }

    this.emoji = new Phaser.GameObjects.Text(scene, 0, -22, '', {
      fontSize: '8px',
      fontFamily: FONT_FAMILY,
      color: '#ffffff',
    });
    this.emoji.setOrigin(0.5);
    this.emoji.setVisible(false);
    this.add(this.emoji);

    scene.add.existing(this as Phaser.GameObjects.Container);
  }

  setSegment(segment: CustomerSegment): void {
    this.segment = segment;

    // Show a text label below the customer for non-regular segments
    if (segment === CustomerSegment.REGULAR) return;

    const labelInfo: Record<string, { text: string; color: string }> = {
      [CustomerSegment.WORKER]:  { text: 'Worker',  color: '#60a5fa' },
      [CustomerSegment.FAMILY]:  { text: 'Family',  color: '#fbbf24' },
      [CustomerSegment.TOURIST]: { text: 'Tourist', color: '#f472b6' },
      [CustomerSegment.CRITIC]:  { text: 'Critic',  color: '#c084fc' },
    };

    const info = labelInfo[segment];
    if (!info) return;

    this.segmentLabel = new Phaser.GameObjects.Text(this.scene, 0, 14, info.text, {
      fontSize: '5px',
      color: info.color,
      fontFamily: FONT_FAMILY,
    });
    this.segmentLabel.setOrigin(0.5);
    this.add(this.segmentLabel);
  }

  markReturning(): void {
    this.isReturning = true;
    // Show a small yellow star/circle above head
    this.returningBadge = new Phaser.GameObjects.Arc(this.scene, 0, -28, 4, 0, 360, false, 0xfbbf24);
    this.returningBadge.setStrokeStyle(1, 0xf59e0b);
    this.add(this.returningBadge);
  }

  getCustomerState(): string {
    return this.customerState;
  }

  assignRequest(request: CustomerRequest): void {
    this.request = request;
  }

  showRequestBubble(): void {
    if (this.request === CustomerRequest.NONE) return;

    this.requestBubble = new Phaser.GameObjects.Container(this.scene, 0, -35);

    const bubbleBg = new Phaser.GameObjects.Rectangle(this.scene, 0, 0, 50, 18, 0xffffff, 0.9);
    bubbleBg.setStrokeStyle(1, 0x475569);
    this.requestBubble.add(bubbleBg);

    let requestText = '';
    switch (this.request) {
      case CustomerRequest.EXTRA_ICE: requestText = 'Ice!'; break;
      case CustomerRequest.MORE_SUGAR: requestText = 'Sugar!'; break;
      case CustomerRequest.EXTRA_LEMONS: requestText = 'Lemon!'; break;
    }

    const text = new Phaser.GameObjects.Text(this.scene, 0, 0, requestText, {
      fontSize: '7px',
      fontFamily: FONT_FAMILY,
      color: '#1e293b',
    });
    text.setOrigin(0.5);
    this.requestBubble.add(text);

    // Small triangle pointer
    const pointer = new Phaser.GameObjects.Triangle(this.scene, 0, 12, 0, 0, 6, 6, 12, 0, 0xffffff);
    pointer.setStrokeStyle(1, 0x475569);
    this.requestBubble.add(pointer);

    this.add(this.requestBubble);
  }

  hideRequestBubble(): void {
    this.requestBubble?.destroy();
    this.requestBubble = null;
  }

  private playWalkAnim(dx: number, dy: number): void {
    if (!this.hasWalkAnims || !(this.characterSprite instanceof Phaser.GameObjects.Sprite)) return;

    // Pick animation based on dominant direction
    let animKey: string;
    if (Math.abs(dx) > Math.abs(dy)) {
      animKey = dx > 0 ? 'hero-walk-right' : 'hero-walk-left';
    } else {
      animKey = dy > 0 ? 'hero-walk-down' : 'hero-walk-up';
    }

    // Only change animation if it's different from what's playing
    if (this.characterSprite.anims.currentAnim?.key !== animKey) {
      this.characterSprite.play(animKey);
    }
  }

  private stopWalkAnim(): void {
    if (!this.hasWalkAnims || !(this.characterSprite instanceof Phaser.GameObjects.Sprite)) return;
    this.characterSprite.stop();
    // Set idle frame (facing down)
    this.characterSprite.setFrame(1);
  }

  walkTo(x: number, y: number, onArrive?: () => void): void {
    this.moveTarget = { x, y };
    this.onComplete = onArrive;
    this.customerState = 'walking_to_stand';

    const dx = x - this.x;
    const dy = y - this.y;

    if (this.hasWalkAnims) {
      this.playWalkAnim(dx, dy);
    } else if (this.usesSprite && this.characterSprite instanceof Phaser.GameObjects.Sprite) {
      this.characterSprite.setFlipX(dx < 0);
    }
  }

  walkToQueue(x: number, y: number, onArrive?: () => void): void {
    this.moveTarget = { x, y };
    this.onComplete = onArrive;
    this.customerState = 'walking_to_queue';

    const dx = x - this.x;
    const dy = y - this.y;

    if (this.hasWalkAnims) {
      this.playWalkAnim(dx, dy);
    } else if (this.usesSprite && this.characterSprite instanceof Phaser.GameObjects.Sprite) {
      this.characterSprite.setFlipX(dx < 0);
    }
  }

  startWaiting(): void {
    this.customerState = 'waiting_in_queue';
    this.stopWalkAnim();
  }

  updateQueuePosition(x: number, y: number): void {
    // Smoothly tween to new queue position
    this.scene.tweens.add({
      targets: this,
      x, y,
      duration: 300,
      ease: 'Power2',
    });
  }

  isInQueue(): boolean {
    return this.customerState === 'waiting_in_queue' || this.customerState === 'walking_to_queue';
  }

  walkAway(x: number, y: number, onGone?: () => void): void {
    this.moveTarget = { x, y };
    this.onComplete = onGone;
    this.customerState = 'walking_away';

    const dx = x - this.x;
    const dy = y - this.y;

    if (this.hasWalkAnims) {
      this.playWalkAnim(dx, dy);
    } else if (this.usesSprite && this.characterSprite instanceof Phaser.GameObjects.Sprite) {
      this.characterSprite.setFlipX(dx < 0);
    }
  }

  showReaction(satisfaction: Satisfaction): void {
    this.satisfaction = satisfaction;
    let emojiChar: string;
    let color: string;
    switch (satisfaction) {
      case Satisfaction.HAPPY:
        emojiChar = ':D';
        color = '#4ade80';
        break;
      case Satisfaction.NEUTRAL:
        emojiChar = ':|';
        color = '#fbbf24';
        break;
      case Satisfaction.SAD:
        emojiChar = ':(';
        color = '#ef4444';
        break;
    }
    this.emoji.setText(emojiChar);
    this.emoji.setColor(color);
    this.emoji.setVisible(true);

    this.stopWalkAnim();
    this.customerState = 'at_stand';
    this.waitTimer = 1500;
  }

  showRefusal(): void {
    this.emoji.setText('X');
    this.emoji.setColor('#ef4444');
    this.emoji.setVisible(true);
    this.stopWalkAnim();
    this.customerState = 'at_stand';
    this.waitTimer = 800;
  }

  private updatePatienceEmoji(): void {
    switch (this.patienceStage) {
      case 0: this.emoji.setVisible(false); break;
      case 1: this.emoji.setText('...'); this.emoji.setColor('#94a3b8'); this.emoji.setVisible(true); break;
      case 2: this.emoji.setText('..!'); this.emoji.setColor('#fbbf24'); this.emoji.setVisible(true); break;
      case 3: this.emoji.setText('!!!'); this.emoji.setColor('#ef4444'); this.emoji.setVisible(true); break;
    }
  }

  leaveImpatiently(): void {
    this.customerState = 'walking_away';
    this.emoji.setText('!!!');
    this.emoji.setColor('#ef4444');
    this.emoji.setVisible(true);
    this.onImpatientLeave?.();
    const exitX = Math.random() > 0.5 ? 980 : -20;
    this.walkAway(exitX, this.y + Phaser.Math.Between(-20, 20), () => {
      this.destroy();
    });
  }

  update(_time: number, delta: number): void {
    const effectiveDelta = delta * this.gameSpeedMultiplier;

    // Queue patience countdown
    if (this.customerState === 'waiting_in_queue') {
      this.currentPatience -= effectiveDelta;

      const ratio = this.currentPatience / this.maxPatience;
      const newStage: 0 | 1 | 2 | 3 = ratio > 0.67 ? 0 : ratio > 0.33 ? 1 : ratio > 0.10 ? 2 : 3;
      if (newStage !== this.patienceStage) {
        this.patienceStage = newStage;
        this.updatePatienceEmoji();
      }

      // Leave chance when angry (stage 3)
      if (this.patienceStage === 3) {
        if (Math.random() < 0.20 * (effectiveDelta / 1000)) {
          this.leaveImpatiently();
        }
      }
      return;
    }

    if (this.customerState === 'at_stand') {
      this.waitTimer -= effectiveDelta;
      if (this.waitTimer <= 0) {
        this.emoji.setVisible(false);
        this.onLeaveStand?.();
        const exitX = Math.random() > 0.5 ? 980 : -20;
        this.walkAway(exitX, this.y + Phaser.Math.Between(-30, 30), () => {
          this.destroy();
        });
      }
      return;
    }

    if (!this.moveTarget) return;

    const dx = this.moveTarget.x - this.x;
    const dy = this.moveTarget.y - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < 3) {
      this.x = this.moveTarget.x;
      this.y = this.moveTarget.y;
      this.moveTarget = null;
      this.stopWalkAnim();
      if (this.onComplete) {
        const cb = this.onComplete;
        this.onComplete = undefined;
        cb();
      }
      return;
    }

    const step = (this.speed * effectiveDelta) / 1000;
    this.x += (dx / dist) * step;
    this.y += (dy / dist) * step;

    // Update animation direction while walking
    if (this.hasWalkAnims) {
      this.playWalkAnim(dx, dy);
    } else if (!this.usesSprite) {
      // Flip fallback sprite based on direction
      this.characterSprite.setScale(dx < 0 ? -1 : 1, 1);
    }
  }
}
