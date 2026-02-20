import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload(): void {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    const progressBar = this.add.rectangle(width / 2, height / 2, 300, 20, 0x334155);
    progressBar.setStrokeStyle(2, 0x475569);
    const progressFill = this.add.rectangle(width / 2 - 148, height / 2, 0, 16, 0xfbbf24);
    progressFill.setOrigin(0, 0.5);

    const loadingText = this.add.text(width / 2, height / 2 - 30, 'Loading...', {
      fontSize: '10px',
      color: '#fbbf24',
      fontFamily: "'Press Start 2P', monospace",
    });
    loadingText.setOrigin(0.5);

    this.load.on('progress', (value: number) => {
      progressFill.width = 296 * value;
    });

    this.load.on('complete', () => {
      progressBar.destroy();
      progressFill.destroy();
      loadingText.destroy();
    });

    // Pixel art assets (served from public/assets/)

    // Town tileset (16x16 tiles for ground, paths, buildings)
    this.load.image('town-tileset', 'assets/town/tileset.png');

    // Top-down town tileset for buildings
    this.load.image('topdown-town', 'assets/environment/top-down-town-tileset.png');

    // Vegetation props
    this.load.image('tree-1', 'assets/vegetation/tree-1.png');
    this.load.image('tree-2', 'assets/vegetation/tree-2.png');
    this.load.image('bush-1', 'assets/vegetation/bush-1.png');
    this.load.image('bush-2', 'assets/vegetation/bush-2.png');
    this.load.image('plant-1', 'assets/vegetation/plant-1.png');
    this.load.image('plant-2', 'assets/vegetation/plant-2.png');

    // NPC spritesheet (16x16 per frame, multiple characters)
    this.load.spritesheet('npc', 'assets/characters/npc.png',
      { frameWidth: 16, frameHeight: 16 });

    // Hero spritesheet
    this.load.spritesheet('hero', 'assets/characters/hero.png',
      { frameWidth: 16, frameHeight: 16 });

    // Grass tiles
    this.load.image('grass-1', 'assets/town/grass-tile.png');
    this.load.image('grass-2', 'assets/town/grass-tile-2.png');
    this.load.image('grass-3', 'assets/town/grass-tile-3.png');

    // Overworld tileset for map variety
    this.load.image('overworld', 'assets/environment/overworld.png');

    // Portraits for future employee feature
    this.load.image('portrait-1', 'assets/ui/portraits1.png');
    this.load.image('portrait-2', 'assets/ui/portraits2.png');

    // Gems for currency icons
    this.load.spritesheet('gems', 'assets/ui/gems-spritesheet.png',
      { frameWidth: 16, frameHeight: 16 });

    // Audio - SFX
    this.load.audio('sfx-select', 'assets/audio/fx/select.wav');
    this.load.audio('sfx-enter', 'assets/audio/fx/enter.wav');
    this.load.audio('sfx-complete', 'assets/audio/fx/complete.ogg');
    this.load.audio('sfx-pick', 'assets/audio/fx/pick.wav');
    this.load.audio('sfx-splash', 'assets/audio/fx/water-splash.wav');

    // Audio - Music
    this.load.audio('music-sunny', 'assets/audio/music/sun-tribe.ogg');
    this.load.audio('music-rainy', 'assets/audio/music/ghost-town.ogg');
    this.load.audio('music-evening', 'assets/audio/music/determination.ogg');
    this.load.audio('music-menu', 'assets/audio/music/village-loop.mp3');
  }

  create(): void {
    // Hero spritesheet: 3 columns x 4 rows (16x16 frames)
    // Row 0: walk down, Row 1: walk left, Row 2: walk right, Row 3: walk up
    if (this.textures.exists('hero')) {
      this.anims.create({
        key: 'hero-walk-down',
        frames: this.anims.generateFrameNumbers('hero', { start: 0, end: 2 }),
        frameRate: 6,
        repeat: -1,
      });
      this.anims.create({
        key: 'hero-walk-left',
        frames: this.anims.generateFrameNumbers('hero', { start: 3, end: 5 }),
        frameRate: 6,
        repeat: -1,
      });
      this.anims.create({
        key: 'hero-walk-right',
        frames: this.anims.generateFrameNumbers('hero', { start: 6, end: 8 }),
        frameRate: 6,
        repeat: -1,
      });
      this.anims.create({
        key: 'hero-walk-up',
        frames: this.anims.generateFrameNumbers('hero', { start: 9, end: 11 }),
        frameRate: 6,
        repeat: -1,
      });
      this.anims.create({
        key: 'hero-idle-down',
        frames: [{ key: 'hero', frame: 1 }],
        frameRate: 1,
      });
    }

    this.scene.start('MainMenuScene');
  }
}
