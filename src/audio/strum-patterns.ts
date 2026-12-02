import type { StrumDirection } from '../types/music';

export type { StrumDirection };

export interface StrumStep {
  beatIndex: number;
  direction: StrumDirection;
  accent: boolean;
}

export interface StrumPatternDefinition {
  id: string;
  name: string;
  meter: '4/4' | '3/4' | '6/8';
  steps: readonly StrumDirection[];
  accents: readonly number[];
}

/**
 * Каталог из 29 реалистичных рисунков боя для укулеле (гавайский веер ≋, испанский расгеадо ⇶, перекат ⤸, стук ● и глушение ✕).
 */
export const REAL_STRUM_PATTERNS: readonly StrumPatternDefinition[] = Array.of(
  {
    id: 'island',
    name: '6-Beat Campfire / Island (D - D U - U D U)',
    meter: '4/4',
    steps: Array.of('down', 'rest', 'down', 'up', 'rest', 'up', 'down', 'up'),
    accents: Array.of(0, 6),
  },
  {
    id: 'post-punk-groove',
    name: 'Post-Punk Driving Groove (D - D U X U D U)',
    meter: '4/4',
    steps: Array.of('down', 'rest', 'down', 'up', 'chuck', 'up', 'down', 'up'),
    accents: Array.of(0, 4),
  },
  {
    id: 'eight-beat-ballad',
    name: '8-Beat Ballad (D - D - D U - U D - D U)',
    meter: '4/4',
    steps: Array.of(
      'down',
      'rest',
      'down',
      'rest',
      'down',
      'up',
      'rest',
      'up',
      'down',
      'rest',
      'down',
      'up',
    ),
    accents: Array.of(0, 4, 8),
  },
  {
    id: 'eight-beat-syncopated',
    name: '8-Beat Syncopated (D - D - D U - U D U - U D U)',
    meter: '4/4',
    steps: Array.of(
      'down',
      'rest',
      'down',
      'rest',
      'down',
      'up',
      'rest',
      'up',
      'down',
      'up',
      'rest',
      'up',
      'down',
      'up',
    ),
    accents: Array.of(0, 4, 8),
  },
  {
    id: 'eight-beat-chuck',
    name: '8-Beat Chuck Groove (D - X - D U - U X - D U)',
    meter: '4/4',
    steps: Array.of(
      'down',
      'rest',
      'chuck',
      'rest',
      'down',
      'up',
      'rest',
      'up',
      'chuck',
      'rest',
      'down',
      'up',
    ),
    accents: Array.of(0, 2, 4, 8),
  },
  {
    id: 'four-beat-pop',
    name: '4-Beat Pop Groove (D - X U D - X U)',
    meter: '4/4',
    steps: Array.of('down', 'rest', 'chuck', 'up', 'down', 'rest', 'chuck', 'up'),
    accents: Array.of(0, 2, 4, 6),
  },
  {
    id: 'marching-folk',
    name: 'Marching Folk Beat (D - X U - U X -)',
    meter: '4/4',
    steps: Array.of('down', 'rest', 'chuck', 'up', 'rest', 'up', 'chuck', 'rest'),
    accents: Array.of(0, 2, 6),
  },
  {
    id: 'hawaiian-fan',
    name: 'Hawaiian Triple Fan (≋ - D U - U D U)',
    meter: '4/4',
    steps: Array.of('fan', 'rest', 'down', 'up', 'rest', 'up', 'down', 'up'),
    accents: Array.of(0, 6),
  },
  {
    id: 'formby-split',
    name: 'George Formby Split Stroke (≋ U ✕ U ≋ U ✕ U)',
    meter: '4/4',
    steps: Array.of('fan', 'up', 'mute', 'up', 'fan', 'up', 'mute', 'up'),
    accents: Array.of(0, 4),
  },
  {
    id: 'hawaiian-vamp',
    name: 'Hawaiian Turnaround Vamp (⤸ - D U ≋ - D U)',
    meter: '4/4',
    steps: Array.of('roll', 'rest', 'down', 'up', 'fan', 'rest', 'down', 'up'),
    accents: Array.of(0, 4),
  },
  {
    id: 'rumba-flamenca',
    name: 'Rumba Flamenca (⇶ - D U X U D U)',
    meter: '4/4',
    steps: Array.of('rasgueado', 'rest', 'down', 'up', 'chuck', 'up', 'down', 'up'),
    accents: Array.of(0, 4),
  },
  {
    id: 'spanish-malaguena',
    name: 'Spanish Malagueña (⇶ - D U ⇶ - D U)',
    meter: '4/4',
    steps: Array.of('rasgueado', 'rest', 'down', 'up', 'rasgueado', 'rest', 'down', 'up'),
    accents: Array.of(0, 4),
  },
  {
    id: 'flamenco-compas',
    name: 'Flamenco Compás Groove (⇶ - X U ● - X U)',
    meter: '4/4',
    steps: Array.of('rasgueado', 'rest', 'chuck', 'up', 'thump', 'rest', 'chuck', 'up'),
    accents: Array.of(0, 2, 4, 6),
  },
  {
    id: 'sevillanas-3',
    name: 'Spanish Sevillanas 3/4 (⇶ - D U D U)',
    meter: '3/4',
    steps: Array.of('rasgueado', 'rest', 'down', 'up', 'down', 'up'),
    accents: Array.of(0),
  },
  {
    id: 'pop-4',
    name: 'Pop Standard (D - D U D U D U)',
    meter: '4/4',
    steps: Array.of('down', 'rest', 'down', 'up', 'down', 'up', 'down', 'up'),
    accents: Array.of(0, 4),
  },
  {
    id: 'pop-chuck',
    name: 'Pop Chuck Groove (D - X U - U X U)',
    meter: '4/4',
    steps: Array.of('down', 'rest', 'chuck', 'up', 'rest', 'up', 'chuck', 'up'),
    accents: Array.of(0, 2, 6),
  },
  {
    id: 'funk-rake',
    name: 'Funk Left-Hand Mute Groove (D ✕ U X D ✕ U X)',
    meter: '4/4',
    steps: Array.of('down', 'mute', 'up', 'chuck', 'down', 'mute', 'up', 'chuck'),
    accents: Array.of(0, 3, 4, 7),
  },
  {
    id: 'percussive-island',
    name: 'Percussive Island (● - D U X U D U)',
    meter: '4/4',
    steps: Array.of('thump', 'rest', 'down', 'up', 'chuck', 'up', 'down', 'up'),
    accents: Array.of(0, 4),
  },
  {
    id: 'folk-boom-chick',
    name: 'Folk Boom-Chick (● - D U ● - D U)',
    meter: '4/4',
    steps: Array.of('thump', 'rest', 'down', 'up', 'thump', 'rest', 'down', 'up'),
    accents: Array.of(0, 4),
  },
  {
    id: 'reggae-skank',
    name: 'Reggae Off-Beat Skank (- X - X - X - X)',
    meter: '4/4',
    steps: Array.of('rest', 'chuck', 'rest', 'chuck', 'rest', 'chuck', 'rest', 'chuck'),
    accents: Array.of(1, 3, 5, 7),
  },
  {
    id: 'reggae-thump-skank',
    name: 'Reggae Body Thump & Skank (● - X - ● - X -)',
    meter: '4/4',
    steps: Array.of('thump', 'rest', 'chuck', 'rest', 'thump', 'rest', 'chuck', 'rest'),
    accents: Array.of(0, 2, 4, 6),
  },
  {
    id: 'reggae-drop',
    name: 'Reggae One-Drop (● - X - - U X -)',
    meter: '4/4',
    steps: Array.of('thump', 'rest', 'chuck', 'rest', 'rest', 'up', 'chuck', 'rest'),
    accents: Array.of(0, 2, 6),
  },
  {
    id: 'reggae-roots-groove',
    name: 'Roots Reggae Thump-Up (● - X U ● - X U)',
    meter: '4/4',
    steps: Array.of('thump', 'rest', 'chuck', 'up', 'thump', 'rest', 'chuck', 'up'),
    accents: Array.of(0, 2, 4, 6),
  },
  {
    id: 'bossa-nova',
    name: 'Bossa Nova Thump (● - U D - U ● -)',
    meter: '4/4',
    steps: Array.of('thump', 'rest', 'up', 'down', 'rest', 'up', 'thump', 'rest'),
    accents: Array.of(0, 3, 6),
  },
  {
    id: 'samba-groove',
    name: 'Samba Batida (● U X U D U X U)',
    meter: '4/4',
    steps: Array.of('thump', 'up', 'chuck', 'up', 'down', 'up', 'chuck', 'up'),
    accents: Array.of(0, 2, 4, 6),
  },
  {
    id: 'bolero',
    name: 'Latin Bolero (● - D U D - D -)',
    meter: '4/4',
    steps: Array.of('thump', 'rest', 'down', 'up', 'down', 'rest', 'down', 'rest'),
    accents: Array.of(0, 4, 6),
  },
  {
    id: 'shuffle-blues',
    name: 'Blues Shuffle (D ✕ U D ✕ U D U)',
    meter: '4/4',
    steps: Array.of('down', 'mute', 'up', 'down', 'mute', 'up', 'down', 'up'),
    accents: Array.of(0, 3, 6),
  },
  {
    id: 'swing-jazz',
    name: 'Jazz Four-to-the-Bar (D - X - D - X -)',
    meter: '4/4',
    steps: Array.of('down', 'rest', 'chuck', 'rest', 'down', 'rest', 'chuck', 'rest'),
    accents: Array.of(2, 6),
  },
  {
    id: 'country-train',
    name: 'Country Train Beat (● U X U ● U X U)',
    meter: '4/4',
    steps: Array.of('thump', 'up', 'chuck', 'up', 'thump', 'up', 'chuck', 'up'),
    accents: Array.of(0, 2, 4, 6),
  },
  {
    id: 'ballad-harp-roll',
    name: 'Jazz Ballad Harp Roll (⤸ - - U D - ⤸ -)',
    meter: '4/4',
    steps: Array.of('roll', 'rest', 'rest', 'up', 'down', 'rest', 'roll', 'rest'),
    accents: Array.of(0, 6),
  },
  {
    id: 'syncopated-indie',
    name: 'Indie Syncopated (D D ✕ U - U D -)',
    meter: '4/4',
    steps: Array.of('down', 'down', 'mute', 'up', 'rest', 'up', 'down', 'rest'),
    accents: Array.of(0, 3, 6),
  },
  {
    id: 'punk-downstrokes',
    name: 'Driving 8th Downs (D D D D D D D D)',
    meter: '4/4',
    steps: Array.of('down', 'down', 'down', 'down', 'down', 'down', 'down', 'down'),
    accents: Array.of(0, 2, 4, 6),
  },
  {
    id: 'quarter-downs',
    name: 'Quarter Downs (D - D - D - D -)',
    meter: '4/4',
    steps: Array.of('down', 'rest', 'down', 'rest', 'down', 'rest', 'down', 'rest'),
    accents: Array.of(0, 4),
  },
  {
    id: 'waltz-3',
    name: 'Classic Waltz 3/4 (⤸ - D U D U)',
    meter: '3/4',
    steps: Array.of('roll', 'rest', 'down', 'up', 'down', 'up'),
    accents: Array.of(0),
  },
  {
    id: 'folk-waltz-3',
    name: 'Folk Waltz Thump 3/4 (● - X - D U)',
    meter: '3/4',
    steps: Array.of('thump', 'rest', 'chuck', 'rest', 'down', 'up'),
    accents: Array.of(0, 2),
  },
  {
    id: 'ballad-6-8',
    name: '6/8 Compound Ballad (⤸ D U D D U)',
    meter: '6/8',
    steps: Array.of('roll', 'down', 'up', 'down', 'down', 'up'),
    accents: Array.of(0, 3),
  },
);

/**
 * Преобразует выбранный идентификатор боя (или пользовательский массив шагов) в сетку долей.
 */
export function resolveStrumSteps(
  patternId: string,
  customSteps?: readonly StrumDirection[],
): StrumStep[] {
  if (patternId === 'custom' && customSteps && customSteps.length > 0) {
    return customSteps.map((dir, idx) => ({
      beatIndex: idx,
      direction: dir,
      accent: idx === 0 || idx === 4,
    }));
  }

  const found = REAL_STRUM_PATTERNS.find((p) => p.id === patternId) ?? REAL_STRUM_PATTERNS.at(0);
  if (!found) {
    return [];
  }

  return found.steps.map((dir, idx) => ({
    beatIndex: idx,
    direction: dir,
    accent: found.accents.includes(idx),
  }));
}
