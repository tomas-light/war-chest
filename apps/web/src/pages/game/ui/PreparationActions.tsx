import type { GameView } from '@war-chest/game-engine';
import { useNavigate } from 'react-router';
import { StartGameButton } from '#/features/start-game';
import { getGamePageUrl } from '#/shared/config';
import { useTranslation } from '#/shared/i18n/useTranslation';
import { Button } from '#/shared/ui/button';

interface Props {
  currentPlayerGameId: string | null;
  gameId: string;
  hasAnotherPlayerGame: boolean;
  isCreator: boolean;
  isPlayer: boolean;
  isReadyToStart: boolean;
  isRoleSelectionOpen: boolean;
  onSpectatorMode(this: void): void;
  onStarted(this: void, view: GameView): void;
  requiredPlayerCount: number;
  view: GameView;
}

export function PreparationActions(props: Props) {
  const {
    currentPlayerGameId,
    gameId,
    hasAnotherPlayerGame,
    isCreator,
    isPlayer,
    isReadyToStart,
    isRoleSelectionOpen,
    onSpectatorMode,
    onStarted,
    requiredPlayerCount,
    view,
  } = props;

  const { t } = useTranslation('pages/game', { keyPrefix: 'GamePage' });
  const navigate = useNavigate();

  if (isCreator && isReadyToStart) {
    return (
      <StartGameButton gameId={gameId} onStarted={onStarted} view={view} />
    );
  }

  if (isRoleSelectionOpen) {
    return (
      <>
        <Button disabled>{t('selectFreeSeat')}</Button>
        <Button onClick={onSpectatorMode} variant="secondary">
          {t('watch')}
        </Button>
      </>
    );
  }

  if (isCreator || isPlayer) {
    const label = isReadyToStart
      ? t('waitingForStart')
      : t('waitingPlayers', {
          count: view.players.length,
          total: requiredPlayerCount,
        });

    return <Button disabled>{label}</Button>;
  }

  if (hasAnotherPlayerGame && currentPlayerGameId !== null) {
    return (
      <Button
        onClick={() => void navigate(getGamePageUrl(currentPlayerGameId))}
        variant="secondary"
      >
        {t('returnToOwnGame')}
      </Button>
    );
  }

  return null;
}
