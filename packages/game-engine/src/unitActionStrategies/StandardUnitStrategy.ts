import type { BattlefieldUnit, CellId } from '../Battlefield.js';
import type { UnitManeuver } from '../command-data/TurnCommandData.js';
import type { UnitDeploymentInput } from '../UnitDeploymentInput.js';
import type { UnitId } from '../UnitId.js';
import type {
  UnitTacticContext,
  UnitTacticInput,
  UnitTacticValidationMode,
} from '../UnitTacticInput.js';
import type { UnitTacticOptions } from '../UnitTacticOptions.js';

export abstract class StandardUnitStrategy {
  abstract readonly unitId: UnitId;

  getTacticOptions(input: UnitTacticInput): UnitTacticOptions | null {
    void input;

    return null;
  }

  isTacticActionValid(
    maneuvers: readonly UnitManeuver[],
    mode: UnitTacticValidationMode,
    context?: UnitTacticContext
  ): boolean {
    void maneuvers;
    void mode;
    void context;

    return false;
  }

  getDeployCells(input: UnitDeploymentInput): CellId[] {
    const { battlefield, layout, playerId, players } = input;
    const player = players.find((item) => item.id === playerId);

    if (player === undefined || !this.canDeploy(battlefield.units, playerId)) {
      return [];
    }

    return battlefield.controlPoints
      .filter(
        (point) =>
          point.ownerTeam === player.team &&
          layout.cells.some((cell) => cell.cellId === point.cellId) &&
          !battlefield.units.some((unit) => unit.cellId === point.cellId)
      )
      .map((point) => point.cellId);
  }

  canDeploy(units: readonly BattlefieldUnit[], playerId: string): boolean {
    return !units.some(
      (unit) => unit.ownerId === playerId && unit.unitId === this.unitId
    );
  }
}
