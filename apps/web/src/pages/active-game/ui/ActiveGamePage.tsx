import { Navigate, useNavigate } from 'react-router';
import { SurrenderGameButton } from '#/features/surrender-game';
import { useApiErrorMessage } from '#/shared/api';
import { appRoutes, getGamePageUrl } from '#/shared/config';
import { useTranslation } from '#/shared/i18n/useTranslation';
import { LoadingIndicator } from '#/shared/ui/loading-indicator';
import {
  type GameSynchronizationState,
  GameHeader,
  GameHeaderAction,
  GameHeaderScore,
} from '#/widgets/game-navigation';
import { useGameRuntime } from '#/widgets/game-runtime';
import { useActiveGameTurn } from '../model/useActiveGameTurn';
import { ActiveGameActionWheels } from './ActiveGameActionWheels';
import { ActiveGameStage } from './ActiveGameStage';
import { GameError } from './GameError';
import classes from './ActiveGamePage.module.scss';

export function ActiveGamePage() {
  const { t } = useTranslation('pages/active-game', {
    keyPrefix: 'ActiveGamePage',
  });

  const getApiErrorMessage = useApiErrorMessage();
  const navigate = useNavigate();
  const {
    connectionError,
    gameId,
    gameError,
    hydrateGame,
    isGameError,
    isGamePending,
    liveState,
    playerProfiles,
    replay,
    synchronizationStatus,
    userId,
    viewedState,
  } = useGameRuntime();

  const turn = useActiveGameTurn({
    gameId,
    hydrateGame,
    liveState,
    replay,
    userId,
    viewedState,
  });
  const { isParticipant, isReadOnly } = turn;

  if (gameId === '') {
    return <GameError message={t('notSelected')} onBack={openLobby} />;
  }

  if (liveState === null && isGamePending) {
    return (
      <>
        <GameHeader
          onBack={openLobby}
          stage=""
          synchronizationLabel={t('synchronization.pending')}
          synchronizationState="pending"
        />
        <main className={classes.page}>
          <section className={classes.state}>
            <LoadingIndicator label={t('connecting')} />
          </section>
        </main>
      </>
    );
  }

  if (liveState === null && isGameError) {
    return (
      <GameError
        message={gameError ?? t('gameUnavailable')}
        onBack={openLobby}
      />
    );
  }

  if (liveState === null) {
    return <GameError message={t('gameUnavailable')} onBack={openLobby} />;
  }

  if (liveState.status === 'waiting') {
    return <Navigate replace to={getGamePageUrl(gameId)} />;
  }

  const activeGameView = viewedState ?? liveState;

  const headerContextAction = renderHeaderContextAction();
  const headerGameInfo = renderHeaderGameInfo();
  const headerStage = getHeaderStage();

  return (
    <>
      <GameHeader
        contextAction={headerContextAction}
        gameInfo={headerGameInfo}
        onBack={openLobby}
        stage={headerStage}
        synchronizationLabel={getSynchronizationLabel()}
        synchronizationState={getSynchronizationState()}
      />

      <ActiveGameStage
        gameId={gameId}
        isConnectionReady={
          synchronizationStatus === 'ready' && connectionError === null
        }
        onBack={openLobby}
        onConfirmed={hydrateGame}
        playerProfiles={playerProfiles}
        turn={turn}
        userId={userId}
        view={liveState}
        viewedState={viewedState}
      />

      <ActiveGameActionWheels
        gameId={gameId}
        onPassed={hydrateGame}
        turn={turn}
        userId={userId}
        view={liveState}
      />
    </>
  );

  function renderHeaderGameInfo() {
    if (activeGameView.battlefield === null) {
      return undefined;
    }

    const scoreView =
      turn.activeDraft === null
        ? activeGameView
        : {
            ...activeGameView,
            battlefield: turn.activeDraft.projectedBattlefield,
          };

    return (
      <GameHeaderScore
        key={gameId}
        playerProfiles={playerProfiles}
        userId={userId}
        view={scoreView}
      />
    );
  }

  function getSynchronizationLabel(): string {
    if (connectionError !== null) {
      return getApiErrorMessage(connectionError);
    }

    if (synchronizationStatus === 'ready') {
      return t('synchronization.ready');
    }

    return synchronizationStatus === 'desynchronized'
      ? t('synchronization.desynchronized')
      : t('synchronization.pending');
  }

  function getHeaderStage(): string {
    if (activeGameView.status === 'finished') {
      return '';
    }

    if (activeGameView.status === 'active') {
      return t('stage.active');
    }

    if (activeGameView.status === 'cardSelection') {
      return t('stage.cardSelection');
    }

    return '';
  }

  function renderHeaderContextAction() {
    if (isReadOnly || !isParticipant || activeGameView.status === 'finished') {
      return undefined;
    }

    return (
      <SurrenderGameButton
        gameId={gameId}
        onSurrendered={hydrateGame}
        renderTrigger={(triggerProps) => (
          <GameHeaderAction
            disabled={triggerProps.disabled}
            kind="surrender"
            label={triggerProps.label}
            onClick={triggerProps.onClick}
          />
        )}
        view={activeGameView}
      />
    );
  }

  function getSynchronizationState(): GameSynchronizationState {
    if (connectionError !== null) {
      return 'error';
    }

    if (synchronizationStatus === 'ready') {
      return 'ready';
    }

    if (synchronizationStatus === 'desynchronized') {
      return 'resynchronizing';
    }

    return 'pending';
  }

  function openLobby(): void {
    void navigate(appRoutes.lobby.url());
  }
}
