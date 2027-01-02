import {
  type BattlefieldLayout,
  type BattlefieldUnit,
  type CellId,
  getBattlefieldLayout,
} from '../Battlefield.js';
import type { UnitManeuver } from '../command-data/TurnCommandData.js';
import { getTurnActionOptions } from '../getTurnActionOptions.js';
import { isAdjacentCell } from '../isAdjacentCell.js';
import type {
  UnitTacticInput,
  UnitTacticValidationMode,
} from '../UnitTacticInput.js';
import type { UnitTacticOptions } from '../UnitTacticOptions.js';
import { StandardUnitStrategy } from './StandardUnitStrategy.js';

const TACTIC_MOVEMENT_RADIUS = 2;

export class LightCavalryStrategy extends StandardUnitStrategy {
  readonly unitId = 'lightCavalry';

  override getTacticOptions(input: UnitTacticInput): UnitTacticOptions | null {
    const { coinIndex, game, maneuvers, playerId } = input;
    const battlefield = game.battlefield;

    if (
      battlefield === null ||
      maneuvers.length > 1 ||
      maneuvers.some((maneuver) => maneuver.type !== 'move')
    ) {
      return null;
    }

    const options = getTurnActionOptions(game, playerId, coinIndex);
    const layout = getBattlefieldLayout(game.settings.format);
    const moves = battlefield.units
      .filter((unit) => options.deployedUnitIds.includes(unit.id))
      .map((unit) => ({
        battlefieldUnitId: unit.id,
        cellIds: getMoveCells(unit.cellId, layout, battlefield.units),
      }))
      .filter((move) => move.cellIds.length > 0);
    const [maneuver] = maneuvers;

    if (
      maneuver !== undefined &&
      !moves.some(
        (move) =>
          move.battlefieldUnitId === maneuver.battlefieldUnitId &&
          move.cellIds.includes(maneuver.cellId)
      )
    ) {
      return null;
    }

    const isComplete = this.isTacticActionValid(maneuvers, 'complete');
    const units = battlefield.units.map((unit) => {
      if (maneuver?.battlefieldUnitId === unit.id) {
        return { ...unit, cellId: maneuver.cellId };
      }

      return { ...unit };
    });

    return {
      canSave: isComplete,
      captures: [],
      controlPoints: battlefield.controlPoints.map((point) => ({ ...point })),
      isComplete,
      maneuverLimit: 1,
      moves: isComplete ? [] : moves,
      unitId: this.unitId,
      units,
      winnerTeam: null,
    };
  }

  override isTacticActionValid(
    maneuvers: readonly UnitManeuver[],
    mode: UnitTacticValidationMode
  ): boolean {
    void mode;

    return (
      maneuvers.length === 1 &&
      maneuvers.every((maneuver) => maneuver.type === 'move')
    );
  }
}

function getMoveCells(
  source: CellId,
  layout: BattlefieldLayout,
  units: readonly BattlefieldUnit[]
): CellId[] {
  const occupiedCells = new Set(units.map((unit) => unit.cellId));
  const reachableCells = new Set<CellId>([source]);
  let frontier: readonly CellId[] = [source];

  for (let distance = 0; distance < TACTIC_MOVEMENT_RADIUS; distance += 1) {
    const nextFrontier = layout.cells
      .filter(
        (cell) =>
          !occupiedCells.has(cell.cellId) &&
          !reachableCells.has(cell.cellId) &&
          frontier.some((cellId) => isAdjacentCell(cellId, cell.cellId))
      )
      .map((cell) => cell.cellId);

    for (const cellId of nextFrontier) {
      reachableCells.add(cellId);
    }

    frontier = nextFrontier;
  }

  return layout.cells
    .filter((cell) => cell.cellId !== source && reachableCells.has(cell.cellId))
    .map((cell) => cell.cellId);
}
