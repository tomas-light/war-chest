import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { LoginPage } from '#/pages/login';
import { appRoutes } from '#/shared/config';
import { SessionLoadingTransition } from './SessionLoadingTransition';

const ROUTE_FADE_DURATION_MS = 200;

interface Props {
  returnTo: string;
}

export function AnonymousLoginTransition(props: Props) {
  const { returnTo } = props;
  const navigate = useNavigate();

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void navigate(appRoutes.login.url(), {
        replace: true,
        state: { returnTo },
      });
    }, getRouteFadeDurationMs());

    return () => window.clearTimeout(timeoutId);
  }, [navigate, returnTo]);

  return (
    <SessionLoadingTransition>
      <LoginPage returnTo={returnTo} />
    </SessionLoadingTransition>
  );
}

function getRouteFadeDurationMs(): number {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 0
    : ROUTE_FADE_DURATION_MS;
}
