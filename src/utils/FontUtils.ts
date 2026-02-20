// Shared font configuration for crisp pixel text
export const FONT_FAMILY = "'Press Start 2P', monospace";

export const FONT = {
  tiny: { fontSize: '7px', fontFamily: FONT_FAMILY } as Phaser.Types.GameObjects.Text.TextStyle,
  small: { fontSize: '8px', fontFamily: FONT_FAMILY } as Phaser.Types.GameObjects.Text.TextStyle,
  normal: { fontSize: '10px', fontFamily: FONT_FAMILY } as Phaser.Types.GameObjects.Text.TextStyle,
  medium: { fontSize: '12px', fontFamily: FONT_FAMILY } as Phaser.Types.GameObjects.Text.TextStyle,
  large: { fontSize: '16px', fontFamily: FONT_FAMILY } as Phaser.Types.GameObjects.Text.TextStyle,
  xlarge: { fontSize: '20px', fontFamily: FONT_FAMILY } as Phaser.Types.GameObjects.Text.TextStyle,
  title: { fontSize: '24px', fontFamily: FONT_FAMILY } as Phaser.Types.GameObjects.Text.TextStyle,
};

export function textStyle(size: keyof typeof FONT, overrides?: Partial<Phaser.Types.GameObjects.Text.TextStyle>): Phaser.Types.GameObjects.Text.TextStyle {
  return { ...FONT[size], ...overrides };
}
