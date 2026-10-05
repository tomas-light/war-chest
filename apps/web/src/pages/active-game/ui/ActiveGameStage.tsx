import type { LobbyGamePlayer } from '@war-chest/api-contracts';
import type { GameView } from '@war-chest/game-engine';
import clsx from 'clsx';
import { ActiveGameTable } from '#/widgets/game-table';
import { TurnQueue } from '#/widgets/turn-queue';
import type { useActiveGameTurn } from '../model/useActiveGameTurn';
import { ActiveGameHeader } from './ActiveGameHeader';
import { CardSelectionPage } from './CardSelectionPage';
import classes from './ActiveGameStage.module.scss';

interface Props {
  gameId: string;
  isConnectionReady: boolean;
  onBack(this: void): void;
  onConfirmed(this: void, view: GameView): void;
  playerProfiles: readonly LobbyGamePlayer[];
  turn: ReturnType<typeof useActiveGameTurn>;
  userId: string;
  view: GameView;
  viewedState: GameView | null;
}

export function ActiveGameStage(props: Props) {
  const {
    gameId,
    isConnectionReady,
    onBack: openLobby,
    onConfirmed: hydrateGame,
    playerProfiles,
    turn,
    userId,
    view: liveState,
    viewedState,
  } = props;
  const {
    activeDraft,
    closeTargetSelection,
    currentManeuverUnit,
    currentSelectedCoin,
    deployCells,
    handleDeployCellClick,
    handleHandCoinClick,
    handleMoveCellClick,
    handleMoveUnitClick,
    handleRecruitUnitClick,
    historyControls,
    isReadOnly,
    moveCells,
    movableUnitIds,
    recruitUnits,
    targetSelection,
  } = turn;

  const activeGameView = viewedState ?? liveState;
  const displayedView =
    activeDraft === null
      ? activeGameView
      : { ...liveState, battlefield: activeDraft.projectedBattlefield };

  return (
    <main
      className={clsx(classes.page, {
        [classes.selectionPage]: liveState.status === 'cardSelection',
      })}
    >
      {liveState.status === 'finished' && !isReadOnly ? (
        <>
          <ActiveGameHeader
            gameId={gameId}
            onBack={openLobby}
            playerProfiles={playerProfiles}
            userId={userId}
            view={liveState}
          />

          <div className={classes.stageLayout}>
            <TurnQueue
              gameId={gameId}
              history={historyControls}
              playerProfiles={playerProfiles}
              userId={userId}
              view={liveState}
            />
            <div className={classes.layout}>
              <ActiveGameTable
                onHandCoinClick={handleHandCoinClick}
                playerProfiles={playerProfiles}
                selectedCoinIndex={null}
                userId={userId}
                view={liveState}
              />
            </div>
          </div>
        </>
      ) : (
        <div className={classes.stageLayout}>
          <TurnQueue
            gameId={gameId}
            history={historyControls}
            playerProfiles={playerProfiles}
            userId={userId}
            view={liveState}
          />
          {liveState.status === 'cardSelection' ? (
            <CardSelectionPage
              gameId={gameId}
              isConnectionReady={isConnectionReady}
              onConfirmed={hydrateGame}
              playerProfiles={playerProfiles}
              userId={userId}
              view={liveState}
            />
          ) : (
            <div className={classes.layout}>
              <ActiveGameTable
                deployCells={deployCells}
                moveCells={moveCells}
                movableUnitIds={movableUnitIds}
                onCancelRecruitSelection={closeTargetSelection}
                onDeployCellClick={handleDeployCellClick}
                onHandCoinClick={handleHandCoinClick}
                onMoveCellClick={handleMoveCellClick}
                onMoveUnitClick={handleMoveUnitClick}
                onRecruitUnitClick={handleRecruitUnitClick}
                playerProfiles={playerProfiles}
                recruitUnits={recruitUnits}
                readOnly={isReadOnly}
                selectedCoinIndex={currentSelectedCoin?.index ?? null}
                selectedUnitId={
                  currentManeuverUnit?.battlefieldUnitId ??
                  targetSelection?.battlefieldUnitId
                }
                userId={userId}
                view={displayedView}
              />
            </div>
          )}
        </div>
      )}
    </main>
  );
}
