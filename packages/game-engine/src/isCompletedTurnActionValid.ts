import type {
  BattlefieldControlPoint,
  BattlefieldUnit,
} from './Battlefield.js';
import type { TurnAction } from './command-data/TurnCommandData.js';
import { getRequiredPlayerCount } from './commands/lifecycle/lifecycleRules.js';
import type { GameCoin } from './GameCoin.js';
import { GAME_FORMATS } from './GameSettings.js';
import { getControlOutcome } from './getControlOutcome.js';
import { isUnitTacticActionValid } from './isUnitTacticActionValid.js';

interface Input {
  action: TurnAction;
  battlefield: {
    controlPoints: readonly BattlefieldControlPoint[];
    playerResources: readonly { playerId: string }[];
    units: readonly BattlefieldUnit[];
  };
  coin: GameCoin | null;
  nextPlayerId: string | null;
  playerId: string;
}

export function isCompletedTurnActionValid(input: Input): boolean {
  const { action, battlefield, coin, nextPlayerId, playerId } = input;

  if (action.type !== 'capture' && action.type !== 'tactic') {
    return nextPlayerId !== null;
  }

  // Both private and public events keep one resource entry per player.
  const playerIds = new Set(
    battlefield.playerResources.map((item) => item.playerId)
  );
  const format = GAME_FORMATS.find(
    (format) =>
      getRequiredPlayerCount(format) === battlefield.playerResources.length
  );

  if (
    format === undefined ||
    playerIds.size !== battlefield.playerResources.length ||
    !playerIds.has(playerId) ||
    (nextPlayerId !== null && !playerIds.has(nextPlayerId)) ||
    coin?.kind !== 'unit'
  ) {
    return false;
  }

  if (action.type === 'tactic') {
    const mode = nextPlayerId === null ? 'draft' : 'complete';

    if (
      action.unitId !== coin.unitId ||
      !isUnitTacticActionValid(action, mode, {
        format,
        playerId,
        units: battlefield.units,
      })
    ) {
      return false;
    }
  }

  const steps = action.type === 'tactic' ? action.maneuvers : [action];
  const unitIds = new Set(battlefield.units.map((unit) => unit.id));
  const unitCells = new Set(battlefield.units.map((unit) => unit.cellId));
  if (
    unitIds.size !== battlefield.units.length ||
    unitCells.size !== battlefield.units.length
  ) {
    return false;
  }

  const hasMatchingUnits = steps.every((step) =>
    battlefield.units.some(
      (unit) =>
        unit.id === step.battlefieldUnitId &&
        unit.unitId === coin.unitId &&
        unit.cellId === step.cellId &&
        unit.ownerId === playerId
    )
  );

  if (!hasMatchingUnits) {
    return false;
  }

  const captures = steps.filter((step) => step.type === 'capture');
  const capture = captures.at(-1);

  if (capture === undefined) {
    return nextPlayerId !== null;
  }

  const team =
    battlefield.controlPoints.find((point) => point.cellId === capture.cellId)
      ?.ownerTeam ?? null;

  if (team === null) {
    return false;
  }

  for (const step of captures) {
    const hasControl = battlefield.controlPoints.some(
      (point) => point.cellId === step.cellId && point.ownerTeam === team
    );

    if (!hasControl) {
      return false;
    }
  }

  const outcome = getControlOutcome(battlefield.controlPoints, team, format);

  if (outcome === 'victory') {
    return nextPlayerId === null && capture === steps.at(-1);
  }

  return outcome === 'continue' && nextPlayerId !== null;
}
