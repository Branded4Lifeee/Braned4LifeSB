// The screening room's fifteen looks: the original, seven that change only its
// colors, and seven with scenery. A look is chosen in settings.room; '' is the
// classic look, which stays the default. The shapes, letters and scenery of
// each are in room.css and scenery.ts.
import { msg } from '../i18n/msg';
import type { Theme } from '../themes';

export interface RoomLook extends Theme {
  key: string;
  /** Opens on the chapter you are in, with a frame around the picture. */
  scenic: boolean;
}

type Colors = [base: string, surface: string, raised: string, line: string, text: string, muted: string, accent: string, glow: string];
const look = (key: string, label: string, headingFont: string, c: Colors, dark = true): RoomLook => ({
  key,
  label,
  headingFont,
  scenic: key.startsWith('scene-'),
  dark,
  base: c[0],
  surface: c[1],
  raised: c[2],
  line: c[3],
  text: c[4],
  muted: c[5],
  accent: c[6],
  glow: c[7],
});

const POSTER = 'Sofia Sans Extra Condensed';
export const ROOM_LOOKS: RoomLook[] = [
  look('original', msg('Original'), POSTER, ['#000000', '#121212', '#1c1c1c', '#2c2c2c', '#ffffff', '#bdbdbd', '#ff5a45', '#d8402f']),
  look('candle', msg('Candlelit'), POSTER, ['#0d0703', '#1a100a', '#26180c', '#33210f', '#fff6e6', '#cdb898', '#f2b552', '#d9742a']),
  look('woods', msg('Woodsy'), POSTER, ['#110c07', '#1e160e', '#2b2115', '#3a2b1b', '#fbf3e2', '#cbbd9f', '#a9cc7e', '#7d9a4a']),
  look('fantasy', msg('Fantasy'), POSTER, ['#080b20', '#121636', '#1b214a', '#262e5a', '#f6f5ff', '#b4badb', '#86e3c6', '#5a6ad0']),
  look('glass', msg('Stained glass'), POSTER, ['#050508', '#11111a', '#1c1c2a', '#2a2a3a', '#ffffff', '#bfc0d2', '#ffcf40', '#8f45d0']),
  look('scroll', msg('Old scroll'), POSTER, ['#17100a', '#221810', '#2e2114', '#3d2d1b', '#f5e4be', '#c9b48b', '#e9cd92', '#a3743a']),
  look('desert', msg('Desert dusk'), POSTER, ['#1a0f1f', '#2a1828', '#3a2130', '#48293a', '#fff3e6', '#dcbfb0', '#ffa766', '#c9593a']),
  look('water', msg('Deep water'), POSTER, ['#02161c', '#07242b', '#0d323b', '#11404a', '#f0fffc', '#a5cdca', '#6fe3d6', '#1f8c9c']),
  look('scene-candle', msg('Candlelit'), 'Spectral', ['#140c07', '#1c120b', '#25180f', '#3a281a', '#f7ebd8', '#cbb69a', '#eeb65a', '#d9742a']),
  look('scene-woods', msg('Woodsy'), 'Rokkitt', ['#21170f', '#2c2015', '#38281a', '#4d3925', '#f8ecd6', '#d6c3a2', '#a9cc7e', '#7d9a4a']),
  look('scene-fantasy', msg('Fantasy'), 'Grenze Gotisch', ['#111634', '#191f43', '#212852', '#2f3768', '#f1efe2', '#b7bddb', '#86e3c6', '#5a6ad0']),
  look('scene-glass', msg('Stained glass'), 'Federo', ['#0d0d16', '#161622', '#20202f', '#34344a', '#fbf7ea', '#bfc0d2', '#ffcf40', '#8f45d0']),
  look('scene-scroll', msg('Old scroll'), 'IM Fell DW Pica', ['#dfc799', '#d6bc8b', '#cdb07c', '#b79862', '#2b190b', '#573d23', '#86201a', '#a3743a'], false),
  look('scene-desert', msg('Desert dusk'), 'El Messiri', ['#35202f', '#432838', '#50303f', '#674152', '#fff0df', '#e3c3b1', '#ffa766', '#c9593a']),
  look('scene-water', msg('Deep water'), 'Philosopher', ['#06303a', '#0a3d48', '#0f4a55', '#195b67', '#ecfdf8', '#abd6d3', '#ffb48c', '#1f8c9c']),
];

export const roomLook = (key: string | null | undefined): RoomLook | null => ROOM_LOOKS.find((l) => l.key === key) ?? null;
