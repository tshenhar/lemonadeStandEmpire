import Phaser from 'phaser';

export class AudioSystem {
  private static scene: Phaser.Scene | null = null;
  private static currentMusic: Phaser.Sound.BaseSound | null = null;
  private static currentMusicKey: string = '';
  private static musicVolume: number = 0.3;
  private static sfxVolume: number = 0.5;
  private static initialized: boolean = false;

  static init(scene: Phaser.Scene): void {
    this.scene = scene;
    this.initialized = true;
  }

  static playSFX(key: string, volume?: number): void {
    if (!this.initialized || !this.scene) return;
    if (!this.scene.cache.audio.exists(key)) return;
    this.scene.sound.play(key, { volume: volume ?? this.sfxVolume });
  }

  static playMusic(key: string, loop: boolean = true): void {
    if (!this.initialized || !this.scene) return;
    if (!this.scene.cache.audio.exists(key)) return;

    // Don't restart if already playing this track
    if (this.currentMusicKey === key && this.currentMusic && this.currentMusic.isPlaying) return;

    this.stopMusic();

    this.currentMusic = this.scene.sound.add(key, {
      volume: this.musicVolume,
      loop,
    });
    this.currentMusicKey = key;
    this.currentMusic.play();
  }

  static stopMusic(): void {
    if (this.currentMusic) {
      this.currentMusic.stop();
      this.currentMusic.destroy();
      this.currentMusic = null;
      this.currentMusicKey = '';
    }
  }

  static setMusicVolume(vol: number): void {
    this.musicVolume = vol;
    if (this.currentMusic && 'volume' in this.currentMusic) {
      (this.currentMusic as Phaser.Sound.WebAudioSound).setVolume(vol);
    }
  }

  static setSFXVolume(vol: number): void {
    this.sfxVolume = vol;
  }
}
