import Phaser from 'phaser';
import { GameState } from '../types/GameState';
import { GamePhase, GameSpeed } from '../types/Enums';
import { WeatherSystem } from '../systems/WeatherSystem';
import { ReputationSystem } from '../systems/ReputationSystem';
import { formatMoney, formatTime, formatTemp } from '../utils/FormatUtils';
import { FONT_FAMILY } from '../utils/FontUtils';

export class HUD {
  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private cashText: Phaser.GameObjects.Text;
  private dayText: Phaser.GameObjects.Text;
  private timeText: Phaser.GameObjects.Text;
  private weatherText: Phaser.GameObjects.Text;
  private repText: Phaser.GameObjects.Text;
  private speedText: Phaser.GameObjects.Text;
  private phaseText: Phaser.GameObjects.Text;
  private chainEffectText: Phaser.GameObjects.Text;
  private streakText: Phaser.GameObjects.Text;
  private loanText: Phaser.GameObjects.Text;

  private speedButtons: { bg: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text; speed: GameSpeed }[] = [];
  private onSpeedChange: ((speed: GameSpeed) => void) | null;

  constructor(scene: Phaser.Scene, onSpeedChange?: (speed: GameSpeed) => void) {
    this.scene = scene;
    this.onSpeedChange = onSpeedChange || null;
    this.container = scene.add.container(0, 0);
    this.container.setDepth(100);
    this.container.setScrollFactor(0);

    // Background bar
    const bg = scene.add.rectangle(480, 22, 960, 44, 0x1e293b, 0.92);
    bg.setStrokeStyle(1, 0x334155);
    this.container.add(bg);

    const style: Phaser.Types.GameObjects.Text.TextStyle = {
      fontSize: '8px',
      color: '#e2e8f0',
      fontFamily: FONT_FAMILY,
    };

    this.cashText = scene.add.text(16, 14, '', { ...style, color: '#4ade80' });
    this.dayText = scene.add.text(130, 14, '', style);
    this.timeText = scene.add.text(230, 14, '', style);
    this.weatherText = scene.add.text(330, 14, '', style);
    this.repText = scene.add.text(530, 14, '', { ...style, color: '#fbbf24' });
    this.speedText = scene.add.text(680, 14, 'Speed', style);
    this.phaseText = scene.add.text(880, 14, '', { ...style, color: '#fbbf24' });

    // Streak indicator
    this.streakText = scene.add.text(620, 14, '', {
      fontSize: '8px', color: '#4ade80', fontFamily: FONT_FAMILY,
    });

    // Loan indicator (right of cash)
    this.loanText = scene.add.text(16, 26, '', {
      fontSize: '7px', color: '#ef4444', fontFamily: FONT_FAMILY,
    });

    // Chain effect indicator (below HUD bar)
    this.chainEffectText = scene.add.text(16, 48, '', {
      fontSize: '7px', color: '#fde68a', fontFamily: FONT_FAMILY,
      wordWrap: { width: 600 },
      backgroundColor: '#1e293b',
      padding: { x: 4, y: 2 },
    });

    this.container.add([
      this.cashText, this.dayText, this.timeText,
      this.weatherText, this.repText, this.streakText, this.speedText, this.phaseText,
      this.loanText, this.chainEffectText,
    ]);

    // Speed buttons
    this.createSpeedButtons(scene);
  }

  private createSpeedButtons(scene: Phaser.Scene): void {
    const speeds: { label: string; speed: GameSpeed }[] = [
      { label: '1x', speed: GameSpeed.NORMAL },
      { label: '2x', speed: GameSpeed.FAST },
      { label: '4x', speed: GameSpeed.FASTEST },
    ];

    const startX = 740;
    const y = 22;
    const btnWidth = 30;
    const btnHeight = 20;
    const gap = 4;

    speeds.forEach((s, i) => {
      const x = startX + i * (btnWidth + gap);

      const btnBg = scene.add.rectangle(x, y, btnWidth, btnHeight, 0x475569);
      btnBg.setStrokeStyle(1, 0x64748b);
      btnBg.setInteractive({ useHandCursor: true });

      const btnLabel = scene.add.text(x, y, s.label, {
        fontSize: '8px',
        color: '#e2e8f0',
        fontFamily: FONT_FAMILY,
      });
      btnLabel.setOrigin(0.5);

      btnBg.on('pointerdown', () => {
        if (this.onSpeedChange) {
          this.onSpeedChange(s.speed);
        }
      });

      this.container.add([btnBg, btnLabel]);
      this.speedButtons.push({ bg: btnBg, label: btnLabel, speed: s.speed });
    });
  }

  updateDisplay(state: GameState): void {
    this.cashText.setText(`${formatMoney(state.cash)}`);
    if (state.activeLoan) {
      this.loanText.setText(`LOAN: -${formatMoney(state.activeLoan.balance)}`);
    } else {
      this.loanText.setText('');
    }
    this.dayText.setText(`Day ${state.day}`);
    this.timeText.setText(`${formatTime(state.currentHour)}`);

    const weatherLabel = WeatherSystem.getWeatherLabel(state.weatherForecast.today);
    const temp = formatTemp(state.weatherForecast.todayTemp);
    this.weatherText.setText(`${weatherLabel} ${temp}`);

    const tier = ReputationSystem.getTier(state.reputation);
    this.repText.setText(`Rep ${Math.round(state.reputation)} ${tier}`);

    // Streak display
    const streak = state.reputationStreak ?? 0;
    if (streak >= 2) {
      this.streakText.setText(`+${streak}!`);
      this.streakText.setColor('#4ade80');
    } else if (streak <= -2) {
      this.streakText.setText(`${streak}`);
      this.streakText.setColor('#ef4444');
    } else {
      this.streakText.setText('');
    }

    // Update speed button highlights
    for (const btn of this.speedButtons) {
      if (btn.speed === state.gameSpeed) {
        btn.bg.setFillStyle(0xfbbf24);
        btn.bg.setStrokeStyle(1, 0xf59e0b);
        btn.label.setColor('#000000');
      } else {
        btn.bg.setFillStyle(0x475569);
        btn.bg.setStrokeStyle(1, 0x64748b);
        btn.label.setColor('#e2e8f0');
      }
    }

    this.speedText.setText(`Speed`);

    const phaseLabel = state.phase === GamePhase.MORNING ? 'MORNING' :
                       state.phase === GamePhase.DAY ? 'OPEN' : 'EVENING';
    this.phaseText.setText(phaseLabel);

    // Show active chain effects and rival status
    const effects: string[] = [];
    if (state.activeChainEffects?.length > 0) {
      for (const effect of state.activeChainEffects) {
        effects.push(`${effect.description} (${effect.daysRemaining}d)`);
      }
    }
    if (state.rivalActive) {
      effects.push(`Rival Stand (-10% traffic, ${state.rivalDaysOutperformed}/3 outperformed)`);
    }
    this.chainEffectText.setText(effects.join(' | '));
  }

  getContainer(): Phaser.GameObjects.Container {
    return this.container;
  }
}
