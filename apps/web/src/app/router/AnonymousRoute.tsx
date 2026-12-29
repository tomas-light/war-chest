import { Navigate, Outlet } from 'react-router';
import { useAuthSession } from '#/entities/auth-session';
import { appRoutes } from '#/shared/config';
import { SessionErrorPage } from './SessionErrorPage';

export function AnonymousRoute() {
  const { refetch, status } = useAuthSession();

  if (status === 'pending') {
    return <Outlet />;
  }

  if (status === 'error') {
    if (import.meta.env.DEV) {
      return <Outlet />;
    }

    return <SessionErrorPage onRetry={() => void refetch()} />;
  }

  if (status === 'authenticated') {
    return <Navigate replace to={appRoutes.lobby.url()} />;
  }

  return <Outlet />;
}
