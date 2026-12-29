import { useMemo } from 'react';
import { Link, useParams } from 'react-router';
import {
  usePublicUserQuery,
  UserAvatar,
  useUserGamesQuery,
} from '#/entities/user';
import { appRoutes } from '#/shared/config';
import { useTranslation } from '#/shared/i18n/useTranslation';
import { Button } from '#/shared/ui/button';
import { LoadingIndicator } from '#/shared/ui/loading-indicator';
import { GameCard } from './GameCard';
import { HistoryError } from './HistoryError';
import { HistoryInlineState } from './HistoryInlineState';
import { HistoryLoading } from './HistoryLoading';
import classes from './UserGameHistoryPage.module.scss';

export function UserGameHistoryPage() {
  const { i18n, t } = useTranslation('pages/user-game-history', {
    keyPrefix: 'UserGameHistoryPage',
  });

  const { userId = '' } = useParams();
  const {
    data: user,
    error: userError,
    isError: isUserError,
    isPending: isUserPending,
    refetch: refetchUser,
  } = usePublicUserQuery(userId);

  const {
    data: gamesData,
    error: gamesError,
    fetchNextPage,
    hasNextPage,
    isError: isGamesError,
    isFetchingNextPage,
    isPending: isGamesPending,
    refetch: refetchGames,
  } = useUserGamesQuery(userId);

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(i18n.resolvedLanguage, {
        dateStyle: 'long',
        timeStyle: 'short',
      }),
    [i18n.resolvedLanguage]
  );
  const games = gamesData?.pages.flatMap((page) => page.items) ?? [];

  if (userId === '') {
    return <HistoryError message={t('missingUser')} onRetry={undefined} />;
  }

  if (isUserPending) {
    return <HistoryLoading label={t('loadingProfile')} />;
  }

  if (isUserError) {
    return (
      <HistoryError message={userError} onRetry={() => void refetchUser()} />
    );
  }

  return (
    <main
      className={classes.page}
      data-empty={!isGamesPending && !isGamesError && games.length === 0}
    >
      <header className={classes.header}>
        <div className={classes.profileIdentity}>
          <UserAvatar size="large" user={user} />

          <div>
            <p className={classes.eyebrow}>{t('eyebrow')}</p>
            <h1>{t('title', { userName: user.displayName })}</h1>
            <p className={classes.description}>{t('description')}</p>
          </div>
        </div>

        <Link
          className={classes.secondaryAction}
          to={appRoutes.users.userId(user.id).url()}
        >
          {t('backToProfile')}
        </Link>
      </header>

      <section aria-label={t('gamesList')} className={classes.history}>
        {isGamesPending ? (
          <HistoryInlineState>
            <LoadingIndicator label={t('loadingHistory')} />
          </HistoryInlineState>
        ) : null}

        {isGamesError && games.length === 0 ? (
          <HistoryInlineState>
            <p className={classes.error} role="alert">
              {gamesError}
            </p>
            <Button onClick={() => void refetchGames()}>{t('retry')}</Button>
          </HistoryInlineState>
        ) : null}

        {!isGamesPending && !isGamesError && games.length === 0 ? (
          <HistoryInlineState>
            <h2>{t('emptyTitle')}</h2>
            <p>{t('emptyDescription')}</p>
          </HistoryInlineState>
        ) : null}

        {games.map((game) => (
          <GameCard dateFormatter={dateFormatter} game={game} key={game.id} />
        ))}

        {isGamesError && games.length > 0 ? (
          <div className={classes.paginationState}>
            <p className={classes.error} role="alert">
              {gamesError}
            </p>
            <Button onClick={() => void fetchNextPage()}>{t('retry')}</Button>
          </div>
        ) : null}

        {hasNextPage && !isGamesError ? (
          <Button
            className={classes.loadMore}
            disabled={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
            variant="secondary"
          >
            {isFetchingNextPage ? t('loadingMore') : t('loadMore')}
          </Button>
        ) : null}
      </section>
    </main>
  );
}
