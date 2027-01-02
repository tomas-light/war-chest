import {
  type CellId,
  type TurnAction,
  type UnitId,
  getTurnActionOptions,
  getUnitTacticOptions,
} from '@war-chest/game-engine';
import { useTurnDraft } from '#/features/game-actions';
import { useApiErrorMessage } from '#/shared/api';
import type { useGameRuntime } from '#/widgets/game-runtime';
import type { HandCoinClickInput } from '#/widgets/game-table';
import type { TargetSelection } from './turnSelections';
import { useTurnActionPresentation } from './useTurnActionPresentation';
import { useTurnTargetSelection } from './useTurnTargetSelection';

type Options = Pick<
  ReturnType<typeof useGameRuntime>,
  'gameId' | 'hydrateGame' | 'liveState' | 'replay' | 'userId' | 'viewedState'
>;

interface Result extends Omit<
  ReturnType<typeof useTurnTargetSelection>,
  'setSelectedCoin' | 'setSelectedManeuverUnit' | 'setTargetSelection'
> {
  activeDraft: ReturnType<typeof useTurnDraft>['draft'];
  beginTargetSelection(
    this: void,
    type: TargetSelection['type'],
    coinIndex: number
  ): void;
  closeGameActions(this: void): void;
  closeManeuverWheel(this: void): void;
  closeTargetSelection(this: void): void;
  draftError: ReturnType<typeof useTurnDraft>['error'];
  getDraftDescription(this: void, action: TurnAction): string;
  getTargetPrompt(this: void): string;
  handleCancelDraft(this: void): void;
  handleConfirmDraft(this: void): void;
  handleDeployCellClick(this: void, cellId: CellId): void;
  handleHandCoinClick(this: void, input: HandCoinClickInput): void;
  handleMoveCellClick(this: void, cellId: CellId): void;
  handleUnitClick(
    this: void,
    battlefieldUnitId: string,
    anchorElement: HTMLButtonElement
  ): void;
  handleRecruitUnitClick(this: void, unitId: UnitId): void;
  historyControls: {
    error: string | null;
    moveNumber: number;
    sequence: number;
    status: Options['replay']['status'];
    onPause(this: void): void;
    onPlay(this: void): void;
    onReturnToLive(this: void): void;
    onRetry(this: void): void;
    onSelect(this: void, sequence: number): void;
  };
  isDraftLoading: boolean;
  isDraftPending: boolean;
  isParticipant: boolean;
  isReadOnly: boolean;
  selectTacticCapture(this: void): void;
  selectTacticMovement(this: void): void;
}

const SINGLE_MANEUVER_TACTIC_LIMIT = 1;

export function useActiveGameTurn(options: Options): Result {
  const { gameId, hydrateGame, liveState, replay, userId, viewedState } =
    options;

  const getApiErrorMessage = useApiErrorMessage();

  const {
    cancelDraft,
    confirmDraft,
    draft,
    error: draftError,
    isLoading: isDraftLoading,
    isPending: isDraftPending,
    saveDraft,
  } = useTurnDraft({
    gameId,
    onConfirmed: hydrateGame,
    userId,
    view: liveState,
  });

  const activeGameView = viewedState ?? liveState;
  const isReadOnly =
    liveState === null ||
    activeGameView !== liveState ||
    replay.status !== 'idle';
  const historyControls = {
    error: replay.error === null ? null : getApiErrorMessage(replay.error),
    moveNumber: activeGameView?.moveCount ?? 0,
    sequence: activeGameView?.lastEventSequence ?? 0,
    status: replay.status,
    onPause: replay.pauseReplay,
    onPlay: replay.playReplay,
    onReturnToLive: returnToLive,
    onRetry: replay.retryReplay,
    onSelect: selectHistory,
  };

  const activeDraft =
    !isReadOnly && draft?.baseVersion === liveState?.lastEventSequence
      ? draft
      : null;

  const {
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
  } = useTurnTargetSelection({ activeDraft, isReadOnly, liveState, userId });

  const { getDraftDescription, getTargetPrompt } = useTurnActionPresentation({
    liveState,
    tacticManeuvers,
    tacticOptions,
    targetSelection,
  });

  const currentPlayer = activeGameView?.players.find(
    (player) => player.id === userId
  );
  const isParticipant = currentPlayer !== undefined;

  const liveEventSequence = liveState?.lastEventSequence ?? 0;

  return {
    activeDraft,
    beginTargetSelection,
    closeGameActions,
    closeManeuverWheel,
    closeTargetSelection,
    currentManeuverUnit,
    currentSelectedCoin,
    deployCells,
    draftError,
    getDraftDescription,
    getTargetPrompt,
    handleCancelDraft,
    handleConfirmDraft,
    handleDeployCellClick,
    handleHandCoinClick,
    handleMoveCellClick,
    handleUnitClick,
    handleRecruitUnitClick,
    historyControls,
    isDraftLoading,
    isDraftPending,
    isParticipant,
    isReadOnly,
    moveCells,
    unitSelection,
    recruitUnits,
    selectTacticCapture,
    selectTacticMovement,
    tacticManeuvers,
    tacticOptions,
    targetSelection,
  };

  function handleHandCoinClick(input: HandCoinClickInput): void {
    if (
      isReadOnly ||
      activeDraft !== null ||
      isDraftPending ||
      isDraftLoading
    ) {
      return;
    }

    if (targetSelection !== null) {
      closeTargetSelection();
    }

    if (
      currentSelectedCoin?.index === input.index &&
      currentSelectedCoin.anchorElement === input.anchorElement
    ) {
      closeGameActions();
      return;
    }

    setSelectedCoin({
      ...input,
      eventSequence: liveEventSequence,
    });
  }

  function closeGameActions(): void {
    setSelectedCoin(null);
  }

  function selectHistory(sequence: number): void {
    setSelectedCoin(null);
    setTargetSelection(null);
    setSelectedManeuverUnit(null);
    void replay.viewHistory(sequence);
  }

  function returnToLive(): void {
    setSelectedCoin(null);
    setTargetSelection(null);
    setSelectedManeuverUnit(null);
    replay.returnToLive();
  }

  function beginTargetSelection(
    type: TargetSelection['type'],
    coinIndex: number
  ): void {
    let battlefieldUnitId: string | null = null;

    if (type === 'capture' && activeGameView !== null) {
      const { captures } = getTurnActionOptions(
        activeGameView,
        userId,
        coinIndex
      );
      const [onlyCapture] = captures;

      if (captures.length === 1 && onlyCapture !== undefined) {
        setSelectedCoin(null);
        saveDraft({ action: onlyCapture, coinIndex });
        return;
      }
    }

    if (type === 'move' && activeGameView !== null) {
      const options = getTurnActionOptions(activeGameView, userId, coinIndex);
      const [onlyMove] = options.moves;

      if (options.moves.length === 1 && onlyMove !== undefined) {
        battlefieldUnitId = onlyMove.battlefieldUnitId;
      }
    }

    if (type === 'tactic' && activeGameView !== null) {
      const options = getUnitTacticOptions({
        coinIndex,
        game: activeGameView,
        maneuvers: [],
        playerId: userId,
      });
      const [onlyMove] = options?.moves ?? [];

      if (
        options?.maneuverLimit === SINGLE_MANEUVER_TACTIC_LIMIT &&
        options.moves.length === 1 &&
        onlyMove !== undefined
      ) {
        battlefieldUnitId = onlyMove.battlefieldUnitId;
      }
    }

    setSelectedCoin(null);
    setTargetSelection({
      battlefieldUnitId,
      coinIndex,
      eventSequence: liveEventSequence,
      type,
    });
  }

  function closeTargetSelection(): void {
    setTargetSelection(null);
    setSelectedManeuverUnit(null);
  }

  function closeManeuverWheel(): void {
    setSelectedManeuverUnit(null);
  }

  function handleCancelDraft(): void {
    if (activeDraft === null) {
      return;
    }

    closeTargetSelection();
    cancelDraft(activeDraft);
  }

  function handleConfirmDraft(): void {
    if (activeDraft === null) {
      return;
    }

    closeTargetSelection();
    confirmDraft(activeDraft);
  }

  function selectTacticCapture(): void {
    if (
      currentManeuverUnit === null ||
      tacticOptions === null ||
      isDraftPending
    ) {
      return;
    }

    const capture = tacticOptions.captures.find(
      (option) =>
        option.battlefieldUnitId === currentManeuverUnit.battlefieldUnitId
    );

    if (capture !== undefined) {
      saveTacticManeuver(capture, currentManeuverUnit.coinIndex);
    }
  }

  function selectTacticMovement(): void {
    if (currentManeuverUnit === null) {
      return;
    }

    setTargetSelection({
      battlefieldUnitId: currentManeuverUnit.battlefieldUnitId,
      coinIndex: currentManeuverUnit.coinIndex,
      eventSequence: liveEventSequence,
      type: 'tactic',
    });
    closeManeuverWheel();
  }

  function handleDeployCellClick(cellId: CellId): void {
    if (targetSelection?.type !== 'deploy') {
      return;
    }

    saveDraft({
      action: { cellId, type: 'deploy' },
      coinIndex: targetSelection.coinIndex,
    });
    closeTargetSelection();
  }

  function handleRecruitUnitClick(unitId: UnitId): void {
    if (targetSelection?.type !== 'recruit' || isDraftPending) {
      return;
    }

    saveDraft(
      {
        action: { type: 'recruit', unitId },
        coinIndex: targetSelection.coinIndex,
      },
      { onSettled: finishTargetSelection }
    );
  }

  function handleUnitClick(
    battlefieldUnitId: string,
    anchorElement: HTMLButtonElement
  ): void {
    if (targetSelection === null || isDraftPending || activeGameView === null) {
      return;
    }

    if (targetSelection.type === 'capture') {
      const { coinIndex } = targetSelection;
      const { captures } = getTurnActionOptions(
        activeGameView,
        userId,
        coinIndex
      );
      const action = captures.find(
        (option) => option.battlefieldUnitId === battlefieldUnitId
      );

      if (action !== undefined) {
        saveDraft({ action, coinIndex });
        closeTargetSelection();
      }

      return;
    }

    if (targetSelection.type === 'tactic') {
      setSelectedManeuverUnit({
        anchorElement,
        battlefieldUnitId,
        coinIndex: targetSelection.coinIndex,
        eventSequence: liveEventSequence,
      });
      return;
    }

    if (targetSelection.type === 'move') {
      setTargetSelection({ ...targetSelection, battlefieldUnitId });
    }
  }

  function handleMoveCellClick(cellId: CellId): void {
    if (
      (targetSelection?.type !== 'move' &&
        targetSelection?.type !== 'tactic') ||
      targetSelection.battlefieldUnitId === null ||
      isDraftPending
    ) {
      return;
    }

    const action = {
      battlefieldUnitId: targetSelection.battlefieldUnitId,
      cellId,
      type: 'move',
    } as const;

    if (targetSelection.type === 'tactic') {
      saveTacticManeuver(action, targetSelection.coinIndex);
      return;
    }

    saveDraft(
      { action, coinIndex: targetSelection.coinIndex },
      { onSettled: finishTargetSelection }
    );
  }

  function finishTargetSelection(): void {
    setTargetSelection((current) => {
      if (current === targetSelection) {
        return null;
      }

      return current;
    });
  }

  function saveTacticManeuver(
    maneuver: Result['tacticManeuvers'][number],
    coinIndex: number
  ): void {
    if (tacticOptions === null) {
      return;
    }

    const input = {
      action: {
        maneuvers: [...tacticManeuvers, maneuver],
        type: 'tactic' as const,
        unitId: tacticOptions.unitId,
      },
      coinIndex,
    };

    if (maneuver.type === 'move') {
      saveDraft(input, { onSettled: finishTargetSelection });
      return;
    }

    saveDraft(input);
    closeTargetSelection();
  }
}
