import type { BattlefieldControlPoint } from './Battlefield.js';
import type { UnitManeuver } from './command-data/TurnCommandData.js';
import { getControlOutcome } from './getControlOutcome.js';
import type { TurnActionOptions } from './getTurnActionOptions.js';
import type { GameState, GameTeam, GameView } from './state.js';

interface Input {
  action: UnitManeuver;
  captures: TurnActionOptions['captures'];
  game: Pick<GameState | GameView, 'battlefield' | 'players' | 'settings'>;
  playerId: string;
}

interface Result {
  controlPoints: BattlefieldControlPoint[];
  winnerTeam: GameTeam | null;
}

export function resolveCapture(input: Input): Result | null {
  const { action, captures, game, playerId } = input;
  const team = game.players.find((player) => player.id === playerId)?.team;
  const target = captures.find(
    (capture) =>
      capture.battlefieldUnitId === action.battlefieldUnitId &&
      capture.cellId === action.cellId
  );

  if (target === undefined || team === undefined || game.battlefield === null) {
    return null;
  }

  const controlPoints = game.battlefield.controlPoints.map((point) => {
    if (point.cellId === target.cellId) {
      return { ...point, ownerTeam: team };
    }

    return { ...point };
  });
  const outcome = getControlOutcome(controlPoints, team, game.settings.format);

  if (outcome === 'invalid') {
    return null;
  }

  return {
    controlPoints,
    winnerTeam: outcome === 'victory' ? team : null,
  };
}
