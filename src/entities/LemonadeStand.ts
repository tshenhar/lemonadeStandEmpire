import Phaser from 'phaser';
import { FONT_FAMILY } from '../utils/FontUtils';

export class LemonadeStand extends Phaser.GameObjects.Container {
  private standBase: Phaser.GameObjects.Rectangle;
  private standTop: Phaser.GameObjects.Rectangle;
  private signText: Phaser.GameObjects.Text;
  private cupIcon: Phaser.GameObjects.Rectangle;
  public locationId: string;

  constructor(scene: Phaser.Scene, x: number, y: number, locationId: string = 'town_park', locationName: string = 'Town Park') {
    super(scene, x, y);
    this.locationId = locationId;

    // Stand legs
    const legL = new Phaser.GameObjects.Rectangle(scene, -18, 18, 4, 12, 0xd97706);
    legL.setStrokeStyle(1, 0xb45309);
    this.add(legL);
    const legR = new Phaser.GameObjects.Rectangle(scene, 18, 18, 4, 12, 0xd97706);
    legR.setStrokeStyle(1, 0xb45309);
    this.add(legR);

    // Stand body (counter/table)
    this.standBase = new Phaser.GameObjects.Rectangle(scene, 0, 8, 52, 20, 0xf59e0b);
    this.standBase.setStrokeStyle(2, 0xd97706);
    this.add(this.standBase);

    // Counter front panel detail
    const panelDetail = new Phaser.GameObjects.Rectangle(scene, 0, 10, 44, 12, 0xfbbf24);
    panelDetail.setStrokeStyle(1, 0xf59e0b);
    this.add(panelDetail);

    // Awning - striped effect (alternating red/white stripes)
    this.standTop = new Phaser.GameObjects.Rectangle(scene, 0, -10, 60, 14, 0xef4444);
    this.standTop.setStrokeStyle(2, 0xdc2626);
    this.add(this.standTop);

    // Awning stripes
    for (let sx = -24; sx <= 24; sx += 12) {
      const stripe = new Phaser.GameObjects.Rectangle(scene, sx, -10, 5, 14, 0xffffff, 0.3);
      this.add(stripe);
    }

    // Awning edge (scalloped bottom)
    for (let sx = -26; sx <= 26; sx += 8) {
      const scallop = new Phaser.GameObjects.Arc(scene, sx, -3, 3, 0, 360, false, 0xef4444);
      this.add(scallop);
    }

    // Awning poles
    const poleL = new Phaser.GameObjects.Rectangle(scene, -28, 0, 2, 20, 0x8B6914);
    poleL.setStrokeStyle(1, 0x654321);
    this.add(poleL);
    const poleR = new Phaser.GameObjects.Rectangle(scene, 28, 0, 2, 20, 0x8B6914);
    poleR.setStrokeStyle(1, 0x654321);
    this.add(poleR);

    // Sign on awning
    this.signText = new Phaser.GameObjects.Text(scene, 0, -10, 'LEMONADE', {
      fontSize: '6px',
      color: '#ffffff',
      fontFamily: FONT_FAMILY,
      fontStyle: 'bold',
    });
    this.signText.setOrigin(0.5);
    this.add(this.signText);

    // Cup on the stand
    this.cupIcon = new Phaser.GameObjects.Rectangle(scene, 14, 4, 6, 8, 0xfef9c3);
    this.cupIcon.setStrokeStyle(1, 0xfbbf24);
    this.add(this.cupIcon);

    // Second cup
    const cup2 = new Phaser.GameObjects.Rectangle(scene, 8, 4, 6, 8, 0xfef9c3);
    cup2.setStrokeStyle(1, 0xfbbf24);
    this.add(cup2);

    // Lemon decoration (left side)
    const lemon1 = new Phaser.GameObjects.Ellipse(scene, -14, 4, 8, 6, 0xfde047);
    lemon1.setStrokeStyle(1, 0xeab308);
    this.add(lemon1);

    // Pitcher
    const pitcher = new Phaser.GameObjects.Rectangle(scene, -6, 2, 8, 10, 0xfde68a);
    pitcher.setStrokeStyle(1, 0xeab308);
    this.add(pitcher);
    // Pitcher handle
    const handle = new Phaser.GameObjects.Arc(scene, -2, 2, 3, -90, 90, false, 0xeab308);
    this.add(handle);

    // Small price sign in front
    const priceSign = new Phaser.GameObjects.Rectangle(scene, 0, 22, 20, 8, 0xffffff, 0.85);
    priceSign.setStrokeStyle(1, 0x475569);
    this.add(priceSign);
    const priceText = new Phaser.GameObjects.Text(scene, 0, 22, '$$$', {
      fontSize: '4px',
      color: '#16a34a',
      fontFamily: FONT_FAMILY,
    });
    priceText.setOrigin(0.5);
    this.add(priceText);

    // Location name label below stand
    const nameLabel = new Phaser.GameObjects.Text(scene, 0, 32, locationName, {
      fontSize: '5px',
      color: '#ffffff',
      fontFamily: FONT_FAMILY,
      align: 'center',
    });
    nameLabel.setOrigin(0.5);
    this.add(nameLabel);

    scene.add.existing(this as Phaser.GameObjects.Container);
  }

  getServicePoint(): { x: number; y: number } {
    return { x: this.x, y: this.y + 35 };
  }
}
