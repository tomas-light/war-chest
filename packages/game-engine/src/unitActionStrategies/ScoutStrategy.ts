import type { CellId } from '../Battlefield.js';
import { isAdjacentCell } from '../isAdjacentCell.js';
import type { UnitDeploymentInput } from '../UnitDeploymentInput.js';
import { StandardUnitStrategy } from './StandardUnitStrategy.js';

export class ScoutStrategy extends StandardUnitStrategy {
  readonly unitId = 'scout';

  getDeployCells(input: UnitDeploymentInput): CellId[] {
    const { battlefield, layout, playerId, players } = input;
    const player = players.find((item) => item.id === playerId);

    if (player === undefined || !this.canDeploy(battlefield.units, playerId)) {
      return [];
    }

    const friendlyPlayerIds = new Set(
      players.filter((item) => item.team === player.team).map((item) => item.id)
    );
    const friendlyUnits = battlefield.units.filter((unit) =>
      friendlyPlayerIds.has(unit.ownerId)
    );
    const adjacentCells = layout.cells
      .filter(
        (cell) =>
          !battlefield.units.some((unit) => unit.cellId === cell.cellId) &&
          friendlyUnits.some((unit) => isAdjacentCell(unit.cellId, cell.cellId))
      )
      .map((cell) => cell.cellId);

    return [...new Set([...super.getDeployCells(input), ...adjacentCells])];
  }
}
