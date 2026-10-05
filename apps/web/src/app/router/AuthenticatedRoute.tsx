import { Outlet, useLocation } from 'react-router';
import { useAuthSession } from '#/entities/auth-session';
import { SessionNavigation } from '#/widgets/session-navigation';
import { AnonymousLoginTransition } from './AnonymousLoginTransition';
import { SessionErrorPage } from './SessionErrorPage';
import { SessionLoadingPage } from './SessionLoadingPage';
import { SessionLoadingTransition } from './SessionLoadingTransition';

export function AuthenticatedRoute() {
  const location = useLocation();
  const { refetch, status } = useAuthSession();
  const returnTo = `${location.pathname}${location.search}${location.hash}`;

  if (status === 'pending') {
    return (
      <SessionNavigation isSessionPending>
        <SessionLoadingPage />
      </SessionNavigation>
    );
  }

  if (status === 'error') {
    if (import.meta.env.DEV) {
      return <AnonymousLoginTransition returnTo={returnTo} />;
    }

    return <SessionErrorPage onRetry={() => void refetch()} />;
  }

  if (status === 'anonymous') {
    return <AnonymousLoginTransition returnTo={returnTo} />;
  }

  return (
    <SessionLoadingTransition preserveHeader>
      <Outlet />
    </SessionLoadingTransition>
  );
}
