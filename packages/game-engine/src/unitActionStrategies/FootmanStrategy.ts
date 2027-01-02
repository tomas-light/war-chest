import type { BattlefieldUnit } from '../Battlefield.js';
import type { UnitManeuver } from '../command-data/TurnCommandData.js';
import { getTurnActionOptions } from '../getTurnActionOptions.js';
import { resolveCapture } from '../resolveCapture.js';
import type { GameTeam } from '../state.js';
import type {
  UnitTacticContext,
  UnitTacticInput,
  UnitTacticValidationMode,
} from '../UnitTacticInput.js';
import type { UnitTacticOptions } from '../UnitTacticOptions.js';
import { StandardUnitStrategy } from './StandardUnitStrategy.js';

export class FootmanStrategy extends StandardUnitStrategy {
  readonly unitId = 'footman';
  private readonly battlefieldUnitLimit = 2;
  private readonly tacticManeuverCount = 2;

  getTacticOptions(input: UnitTacticInput): UnitTacticOptions | null {
    const options = this.resolveManeuvers(input);

    if (options === null || input.maneuvers.length > 0) {
      return options;
    }

    // A non-winning first maneuver must leave a legal action for the other footman.
    const captures = options.captures.filter((capture) =>
      this.canStartTactic(input, capture)
    );
    const moves = options.moves
      .map(({ battlefieldUnitId, cellIds }) => ({
        battlefieldUnitId,
        cellIds: cellIds.filter((cellId) =>
          this.canStartTactic(input, {
            battlefieldUnitId,
            cellId,
            type: 'move',
          })
        ),
      }))
      .filter((move) => move.cellIds.length > 0);

    return { ...options, captures, moves };
  }

  private canStartTactic(
    input: UnitTacticInput,
    maneuver: UnitManeuver
  ): boolean {
    return this.resolveManeuvers({ ...input, maneuvers: [maneuver] }) !== null;
  }

  private resolveManeuvers(input: UnitTacticInput): UnitTacticOptions | null {
    const { coinIndex, game, maneuvers, playerId } = input;
    const battlefield = game.battlefield;

    if (
      battlefield === null ||
      !this.canUseTactic({
        format: game.settings.format,
        units: battlefield.units,
        playerId,
      }) ||
      !this.hasValidManeuverSequence(maneuvers)
    ) {
      return null;
    }

    let units: BattlefieldUnit[] = battlefield.units.map((unit) => ({
      ...unit,
    }));
    let controlPoints = battlefield.controlPoints.map((point) => ({
      ...point,
    }));
    let winnerTeam: GameTeam | null = null;

    for (const maneuver of maneuvers) {
      if (winnerTeam !== null) {
        return null;
      }

      const currentGame = {
        ...game,
        battlefield: { ...battlefield, controlPoints, units },
      };
      const options = getTurnActionOptions(currentGame, playerId, coinIndex);

      if (maneuver.type === 'capture') {
        const result = resolveCapture({
          action: maneuver,
          captures: options.captures,
          game: currentGame,
          playerId,
        });

        if (result === null) {
          return null;
        }

        controlPoints = result.controlPoints;
        winnerTeam = result.winnerTeam;
        continue;
      }

      if (
        !options.moves.some(
          (move) =>
            move.battlefieldUnitId === maneuver.battlefieldUnitId &&
            move.cellIds.includes(maneuver.cellId)
        )
      ) {
        return null;
      }

      units = units.map((unit) => {
        if (unit.id === maneuver.battlefieldUnitId) {
          return { ...unit, cellId: maneuver.cellId };
        }

        return unit;
      });
    }

    const options = getTurnActionOptions(
      { ...game, battlefield: { ...battlefield, controlPoints, units } },
      playerId,
      coinIndex
    );
    const usedUnitIds = new Set(
      maneuvers.map((maneuver) => maneuver.battlefieldUnitId)
    );
    const isComplete =
      winnerTeam !== null || this.isTacticActionValid(maneuvers, 'complete');
    const captures = options.captures.filter(
      (capture) => !isComplete && !usedUnitIds.has(capture.battlefieldUnitId)
    );
    const moves = options.moves.filter(
      (move) => !isComplete && !usedUnitIds.has(move.battlefieldUnitId)
    );

    if (
      maneuvers.length > 0 &&
      !isComplete &&
      moves.length === 0 &&
      captures.length === 0
    ) {
      return null;
    }

    return {
      canSave: this.isTacticActionValid(maneuvers, 'draft'),
      captures,
      controlPoints,
      isComplete,
      maneuverLimit: this.tacticManeuverCount,
      moves,
      unitId: this.unitId,
      units,
      winnerTeam,
    };
  }

  isTacticActionValid(
    maneuvers: readonly UnitManeuver[],
    mode: UnitTacticValidationMode,
    context?: UnitTacticContext
  ): boolean {
    return (
      (context === undefined || this.canUseTactic(context)) &&
      this.hasValidManeuverSequence(maneuvers) &&
      maneuvers.length > 0 &&
      (mode === 'draft' || maneuvers.length === this.tacticManeuverCount)
    );
  }

  canDeploy(units: readonly BattlefieldUnit[], playerId: string): boolean {
    return this.getOwnedUnitCount(units, playerId) < this.battlefieldUnitLimit;
  }

  private canUseTactic(context: UnitTacticContext): boolean {
    const { format, units, playerId } = context;

    return (
      format === 'duel' &&
      this.getOwnedUnitCount(units, playerId) === this.battlefieldUnitLimit
    );
  }

  private getOwnedUnitCount(
    units: readonly BattlefieldUnit[],
    playerId: string
  ): number {
    return units.filter(
      (unit) => unit.ownerId === playerId && unit.unitId === this.unitId
    ).length;
  }

  private hasValidManeuverSequence(
    maneuvers: readonly UnitManeuver[]
  ): boolean {
    const usedUnitIds = new Set(
      maneuvers.map((maneuver) => maneuver.battlefieldUnitId)
    );

    return (
      maneuvers.length <= this.tacticManeuverCount &&
      maneuvers.every(
        (maneuver) => maneuver.type === 'move' || maneuver.type === 'capture'
      ) &&
      usedUnitIds.size === maneuvers.length
    );
  }
}
