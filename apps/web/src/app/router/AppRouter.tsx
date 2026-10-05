import { Navigate, Route, Routes } from 'react-router';
import { ActiveGamePage } from '#/pages/active-game';
import { GamePage } from '#/pages/game';
import { GameHistoryPage } from '#/pages/game-history';
import { LobbyPage } from '#/pages/lobby';
import { LoginPage } from '#/pages/login';
import { NewGamePage } from '#/pages/new-game';
import { UserGameHistoryPage } from '#/pages/user-game-history';
import { UserProfilePage } from '#/pages/user-profile';
import { appRoutes } from '#/shared/config';
import { GameRuntimeProvider } from '#/widgets/game-runtime';
import { SessionNavigation } from '#/widgets/session-navigation';
import { AnonymousRoute } from './AnonymousRoute';
import { AuthenticatedRoute } from './AuthenticatedRoute';

export function AppRouter() {
  return (
    <Routes>
      <Route element={<AnonymousRoute />}>
        <Route path={appRoutes.login.url()} element={<LoginPage />} />
      </Route>
      <Route element={<AuthenticatedRoute />}>
        <Route element={<GameRuntimeProvider />}>
          <Route path={appRoutes.games.gameId().url()} element={<GamePage />} />
          <Route
            path={appRoutes.games.play.gameId().url()}
            element={<ActiveGamePage />}
          />
        </Route>
        <Route element={<SessionNavigation />}>
          <Route
            index
            element={<Navigate replace to={appRoutes.lobby.url()} />}
          />
          <Route path={appRoutes.lobby.url()} element={<LobbyPage />} />
          <Route path={appRoutes.games.new.url()} element={<NewGamePage />} />
          <Route path={appRoutes.profile.url()} element={<UserProfilePage />} />
          <Route
            path={appRoutes.users.userId().url()}
            element={<UserProfilePage />}
          />
          <Route
            path={appRoutes.users.userId().history.url()}
            element={<UserGameHistoryPage />}
          />
          <Route
            path={appRoutes.history.gameId().url()}
            element={<GameHistoryPage />}
          />
          <Route
            path="*"
            element={<Navigate replace to={appRoutes.lobby.url()} />}
          />
        </Route>
      </Route>
    </Routes>
  );
}
