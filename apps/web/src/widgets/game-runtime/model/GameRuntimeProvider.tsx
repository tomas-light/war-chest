import { matchPath, useLocation } from 'react-router';
import { useAuthSession } from '#/entities/auth-session';
import { appRoutes } from '#/shared/config';
import { GameRuntimeSession } from './GameRuntimeSession';

export function GameRuntimeProvider() {
  const location = useLocation();
  const { session } = useAuthSession();
  const gameId = getGameId(location.pathname);
  const userId = session?.user.id ?? '';

  return (
    <GameRuntimeSession
      gameId={gameId}
      key={`${gameId}:${userId}`}
      userId={userId}
    />
  );
}

function getGameId(pathname: string): string {
  const activeGameMatch = matchPath(
    appRoutes.games.play.gameId().url(),
    pathname
  );
  const preparationGameMatch = matchPath(
    appRoutes.games.gameId().url(),
    pathname
  );

  return (
    activeGameMatch?.params.gameId ?? preparationGameMatch?.params.gameId ?? ''
  );
}
