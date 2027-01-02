import type { GameTurnDraft } from '@war-chest/api-contracts';
import {
  type CellId,
  type GameView,
  type TurnAction,
  type UnitId,
  getTurnActionOptions,
  getUnitTacticOptions,
} from '@war-chest/game-engine';
import { type Dispatch, type SetStateAction, useState } from 'react';
import type { UnitSelection } from '#/widgets/game-table';
import type {
  SelectedCoin,
  SelectedManeuverUnit,
  TargetSelection,
} from './turnSelections';

interface Options {
  activeDraft: GameTurnDraft | null;
  isReadOnly: boolean;
  liveState: GameView | null;
  userId: string;
}

interface Result {
  currentManeuverUnit: SelectedManeuverUnit | null;
  currentSelectedCoin: SelectedCoin | null;
  deployCells: readonly CellId[] | undefined;
  moveCells: readonly CellId[] | undefined;
  unitSelection: UnitSelection | undefined;
  recruitUnits: readonly UnitId[] | undefined;
  setSelectedCoin: Dispatch<SetStateAction<SelectedCoin | null>>;
  setSelectedManeuverUnit: Dispatch<
    SetStateAction<SelectedManeuverUnit | null>
  >;
  setTargetSelection: Dispatch<SetStateAction<TargetSelection | null>>;
  tacticManeuvers: Extract<TurnAction, { type: 'tactic' }>['maneuvers'];
  tacticOptions: ReturnType<typeof getUnitTacticOptions>;
  targetSelection: TargetSelection | null;
}

export function useTurnTargetSelection(options: Options): Result {
  const { activeDraft, isReadOnly, liveState, userId } = options;

  const [selectedCoin, setSelectedCoin] = useState<SelectedCoin | null>(null);
  const [selectedTarget, setTargetSelection] = useState<TargetSelection | null>(
    null
  );
  const [selectedManeuverUnit, setSelectedManeuverUnit] =
    useState<SelectedManeuverUnit | null>(null);

  const tacticManeuvers =
    activeDraft?.action.type === 'tactic' ? activeDraft.action.maneuvers : [];
  const tacticOptions =
    liveState === null
      ? null
      : getUnitTacticOptions({
          coinIndex: selectedTarget?.coinIndex ?? activeDraft?.coinIndex ?? -1,
          game: liveState,
          maneuvers: tacticManeuvers,
          playerId: userId,
        });

  const targetSelection: TargetSelection | null =
    !isReadOnly &&
    selectedTarget?.eventSequence === liveState?.lastEventSequence
      ? selectedTarget
      : activeDraft?.action.type === 'tactic' &&
          tacticOptions !== null &&
          !tacticOptions.isComplete
        ? {
            battlefieldUnitId: null,
            coinIndex: activeDraft.coinIndex,
            eventSequence: liveState?.lastEventSequence ?? 0,
            type: 'tactic',
          }
        : null;
  const currentManeuverUnit =
    !isReadOnly &&
    targetSelection?.type === 'tactic' &&
    selectedManeuverUnit?.eventSequence === liveState?.lastEventSequence
      ? selectedManeuverUnit
      : null;

  const currentSelectedCoin =
    !isReadOnly && selectedCoin?.eventSequence === liveState?.lastEventSequence
      ? selectedCoin
      : null;

  const targetOptions =
    targetSelection === null || liveState === null
      ? null
      : getTurnActionOptions(liveState, userId, targetSelection.coinIndex);
  const deployCells = getDeployCells();
  const recruitUnits = getRecruitUnits();
  const unitSelection = getUnitSelection();
  const moveCells = getMoveCells();

  return {
    currentManeuverUnit,
    currentSelectedCoin,
    deployCells,
    moveCells,
    unitSelection,
    recruitUnits,
    setSelectedCoin,
    setSelectedManeuverUnit,
    setTargetSelection,
    tacticManeuvers,
    tacticOptions,
    targetSelection,
  };

  function getDeployCells() {
    if (targetSelection?.type === 'deploy') {
      return targetOptions?.deployCells;
    }

    return undefined;
  }

  function getRecruitUnits() {
    if (targetSelection?.type === 'recruit') {
      return targetOptions?.recruitUnits;
    }

    return undefined;
  }

  function getUnitSelection(): UnitSelection | undefined {
    if (targetSelection?.type === 'tactic' && tacticOptions !== null) {
      const options = [...tacticOptions.moves, ...tacticOptions.captures];

      return {
        action: 'tactic',
        unitIds: [
          ...new Set(options.map((option) => option.battlefieldUnitId)),
        ],
      };
    }

    if (targetSelection?.type === 'capture' && targetOptions !== null) {
      return {
        action: 'capture',
        unitIds: targetOptions.captures.map(
          (capture) => capture.battlefieldUnitId
        ),
      };
    }

    if (targetSelection?.type === 'move' && targetOptions !== null) {
      return {
        action: 'move',
        unitIds: targetOptions.moves.map((move) => move.battlefieldUnitId),
      };
    }

    return undefined;
  }

  function getMoveCells() {
    if (targetSelection?.type === 'tactic') {
      if (currentManeuverUnit !== null) {
        return undefined;
      }

      return tacticOptions?.moves.find(
        (move) => move.battlefieldUnitId === targetSelection.battlefieldUnitId
      )?.cellIds;
    }

    if (targetSelection?.type === 'move') {
      return targetOptions?.moves.find(
        (move) => move.battlefieldUnitId === targetSelection.battlefieldUnitId
      )?.cellIds;
    }

    return undefined;
  }
}
