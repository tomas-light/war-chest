import {
  type BattlefieldControlPoint,
  getBattlefieldLayout,
} from './Battlefield.js';
import type { GameFormat } from './GameSettings.js';
import type { GameTeam } from './state.js';

const VICTORY_POINTS = { duel: 6, team: 8 } as const;

export function getControlOutcome(
  controlPoints: readonly BattlefieldControlPoint[],
  team: GameTeam,
  format: GameFormat
): 'continue' | 'invalid' | 'victory' {
  const cells = new Set(controlPoints.map((point) => point.cellId));
  const expected = getBattlefieldLayout(format).cells.filter(
    (cell) => cell.kind === 'controlPoint'
  );
  if (
    controlPoints.length !== expected.length ||
    !expected.every((cell) => cells.has(cell.cellId))
  ) {
    return 'invalid';
  }

  const score = controlPoints.filter(
    (point) => point.ownerTeam === team
  ).length;

  if (score > VICTORY_POINTS[format]) {
    return 'invalid';
  }

  return score === VICTORY_POINTS[format] ? 'victory' : 'continue';
}
