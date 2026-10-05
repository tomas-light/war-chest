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
    selectTacticMovement,
    tacticManeuvers,
    tacticOptions,
    targetSelection,
  } = turn;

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
          onClose={closeManeuverWheel}
          onDeploy={closeManeuverWheel}
          onMove={selectTacticMovement}
          onPassed={hydrateGame}
          onRecruit={closeManeuverWheel}
          view={liveState}
        />
      )}

      {currentSelectedCoin === null ||
      activeDraft !== null ||
      targetSelection !== null ||
      isDraftLoading ? null : (
        <GameActions
          actions={getCoinWheelActions(
            currentSelectedCoin.coin,
            liveState.status === 'active' &&
              liveState.settings.format === 'duel' &&
              liveState.currentPlayerId === userId,
            getTurnActionOptions(liveState, userId, currentSelectedCoin.index)
          )}
          anchorElement={currentSelectedCoin.anchorElement}
          coin={currentSelectedCoin.coin}
          coinIndex={currentSelectedCoin.index}
          canMove={
            getTurnActionOptions(liveState, userId, currentSelectedCoin.index)
              .moves.length > 0
          }
          gameId={gameId}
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
}
