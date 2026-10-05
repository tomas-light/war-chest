import { useNavigate } from 'react-router';
import { useAuthSession } from '#/entities/auth-session';
import { useLobbyGamesConnection, useLobbyGamesQuery } from '#/entities/game';
import {
  appRoutes,
  getActiveGamePageUrl,
  getGamePageUrl,
} from '#/shared/config';
import { useTranslation } from '#/shared/i18n/useTranslation';
import { Button } from '#/shared/ui/button';
import { LoadingIndicator } from '#/shared/ui/loading-indicator';
import { GameCard } from './GameCard';
import classes from './LobbyPage.module.scss';

export function LobbyPage() {
  const { t } = useTranslation('pages/lobby', {
    keyPrefix: 'LobbyPage',
  });

  const navigate = useNavigate();

  const { session } = useAuthSession();
  const userId = session?.user.id ?? '';
  useLobbyGamesConnection(userId);

  const {
    data: lobbyGames,
    error: lobbyGamesError,
    isError: isLobbyGamesError,
    isPending: isLobbyGamesPending,
    refetch: refetchLobbyGames,
  } = useLobbyGamesQuery();

  const games = lobbyGames?.items ?? [];
  const currentPlayerGameId = lobbyGames?.currentPlayerGameId ?? null;
  const currentPlayerGame = games.find(
    (game) => game.id === currentPlayerGameId
  );

  return (
    <main
      className={classes.page}
      data-empty={
        !isLobbyGamesPending && !isLobbyGamesError && games.length === 0
      }
    >
      <section className={classes.hero}>
        <div>
          <p className={classes.eyebrow}>{t('eyebrow')}</p>
          <h1>{t('title')}</h1>
          <p>{t('description')}</p>
        </div>
        {currentPlayerGameId === null ? (
          <Button onClick={() => void navigate(appRoutes.games.new.url())}>
            {t('newGame')}
          </Button>
        ) : (
          <Button
            onClick={() =>
              void navigate(
                currentPlayerGame?.status === 'active'
                  ? getActiveGamePageUrl(currentPlayerGameId)
                  : getGamePageUrl(currentPlayerGameId)
              )
            }
          >
            {t('returnToGame')}
          </Button>
        )}
      </section>

      {isLobbyGamesPending ? (
        <section className={classes.state}>
          <LoadingIndicator label={t('loading')} />
        </section>
      ) : null}

      {isLobbyGamesError ? (
        <section className={classes.state}>
          <p className={classes.error} role="alert">
            {lobbyGamesError}
          </p>
          <Button onClick={() => void refetchLobbyGames()}>{t('retry')}</Button>
        </section>
      ) : null}

      {!isLobbyGamesPending && !isLobbyGamesError ? (
        games.length === 0 ? (
          <section className={classes.state}>
            <h2>{t('emptyTitle')}</h2>
            <p>{t('emptyDescription')}</p>
          </section>
        ) : (
          <section aria-label={t('activeGames')} className={classes.games}>
            {games.map((game) => (
              <GameCard
                game={game}
                key={game.id}
                onOpen={() =>
                  void navigate(
                    game.status === 'active'
                      ? getActiveGamePageUrl(game.id)
                      : getGamePageUrl(game.id)
                  )
                }
              />
            ))}
          </section>
        )
      ) : null}
    </main>
  );
}
