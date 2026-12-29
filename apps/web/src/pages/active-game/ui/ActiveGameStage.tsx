import type { LobbyGamePlayer } from '@war-chest/api-contracts';
import type { GameView } from '@war-chest/game-engine';
import clsx from 'clsx';
import { ActiveGameTable } from '#/widgets/game-table';
import { TurnQueue } from '#/widgets/turn-queue';
import type { useActiveGameTurn } from '../model/useActiveGameTurn';
import { ActiveGameActionPanels } from './ActiveGameActionPanels';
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

  const queue = (
    <TurnQueue
      gameId={gameId}
      history={historyControls}
      playerProfiles={playerProfiles}
      userId={userId}
      view={liveState}
    />
  );

  if (liveState.status === 'cardSelection') {
    return (
      <main className={classes.selectionPage}>
        {queue}
        <CardSelectionPage
          gameId={gameId}
          isConnectionReady={isConnectionReady}
          onConfirmed={hydrateGame}
          playerProfiles={playerProfiles}
          userId={userId}
          view={liveState}
        />
      </main>
    );
  }

  const showResult = liveState.status === 'finished' && !isReadOnly;

  return (
    <main className={clsx(classes.page, { [classes.result]: showResult })}>
      {showResult && (
        <ActiveGameHeader
          gameId={gameId}
          onBack={openLobby}
          playerProfiles={playerProfiles}
          userId={userId}
          view={liveState}
        />
      )}
      <ActiveGameTable
        actionPanel={<ActiveGameActionPanels turn={turn} />}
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
        turnQueue={queue}
        userId={userId}
        view={displayedView}
      />
    </main>
  );
}
