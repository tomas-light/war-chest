import { type GameView, getTurnActionOptions } from '@war-chest/game-engine';
import { GameActions } from '#/features/game-actions';
import { getCoinWheelActions } from '../model/getCoinWheelActions';
import type { useActiveGameTurn } from '../model/useActiveGameTurn';

interface Props {
  gameId: string;
  onPassed(this: void, view: GameView): void;
  turn: ReturnType<typeof useActiveGameTurn>;
  userId: string;
  view: GameView;
}

export function ActiveGameActionWheels(props: Props) {
  const {
    gameId,
    onPassed: hydrateGame,
    turn,
    userId,
    view: liveState,
  } = props;
  const {
    activeDraft,
    beginTargetSelection,
    closeGameActions,
    closeManeuverWheel,
    currentManeuverUnit,
    currentSelectedCoin,
    isDraftLoading,
    selectTacticCapture,
    selectTacticMovement,
    tacticManeuvers,
    tacticOptions,
    targetSelection,
  } = turn;

  const coinOptions =
    currentSelectedCoin === null
      ? null
      : getTurnActionOptions(liveState, userId, currentSelectedCoin.index);
  const onCapture = coinOptions?.captures.length ? beginCapture : undefined;
  const canCaptureInTactic = tacticOptions?.captures.some(
    (capture) =>
      capture.battlefieldUnitId === currentManeuverUnit?.battlefieldUnitId
  );
  const onTacticCapture = canCaptureInTactic ? selectTacticCapture : undefined;

  return (
    <>
      {currentManeuverUnit !== null && tacticOptions !== null && (
        <GameActions
          actions={[]}
          anchorElement={currentManeuverUnit.anchorElement}
          canMove={tacticOptions.moves.some(
            (move) =>
              move.battlefieldUnitId === currentManeuverUnit.battlefieldUnitId
          )}
          coin={{ kind: 'unit', unitId: tacticOptions.unitId }}
          coinIndex={currentManeuverUnit.coinIndex}
          gameId={gameId}
          initialWheel="maneuver"
          key={`${currentManeuverUnit.battlefieldUnitId}-${tacticManeuvers.length}`}
          onCapture={onTacticCapture}
          onClose={closeManeuverWheel}
          onDeploy={closeManeuverWheel}
          onMove={selectTacticMovement}
          onPassed={hydrateGame}
          onRecruit={closeManeuverWheel}
          view={liveState}
        />
      )}

      {currentSelectedCoin === null ||
      coinOptions === null ||
      activeDraft !== null ||
      targetSelection !== null ||
      isDraftLoading ? null : (
        <GameActions
          actions={getCoinWheelActions(
            currentSelectedCoin.coin,
            liveState.status === 'active' &&
              liveState.currentPlayerId === userId,
            coinOptions
          )}
          anchorElement={currentSelectedCoin.anchorElement}
          coin={currentSelectedCoin.coin}
          coinIndex={currentSelectedCoin.index}
          canMove={coinOptions.moves.length > 0}
          gameId={gameId}
          onCapture={onCapture}
          onClose={closeGameActions}
          onDeploy={() =>
            beginTargetSelection('deploy', currentSelectedCoin.index)
          }
          onMove={() => beginTargetSelection('move', currentSelectedCoin.index)}
          onPassed={hydrateGame}
          onRecruit={() =>
            beginTargetSelection('recruit', currentSelectedCoin.index)
          }
          onTactic={() =>
            beginTargetSelection('tactic', currentSelectedCoin.index)
          }
          view={liveState}
        />
      )}
    </>
  );

  function beginCapture(): void {
    if (currentSelectedCoin !== null) {
      beginTargetSelection('capture', currentSelectedCoin.index);
    }
  }
}
