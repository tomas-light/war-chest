import { type ReactNode, useEffect, useState } from 'react';
import { SessionLoadingPage } from './SessionLoadingPage';
import classes from './SessionLoadingTransition.module.scss';

const ROUTE_FADE_DURATION_MS = 200;

interface Props {
  children: ReactNode;
  preserveHeader?: boolean;
}

export function SessionLoadingTransition(props: Props) {
  const { children, preserveHeader = false } = props;
  const [isLoadingPageVisible, setIsLoadingPageVisible] = useState(true);
  const pageClassName = preserveHeader
    ? classes.pageEnteringWithHeader
    : classes.pageEntering;

  useEffect(() => {
    const timeoutId = window.setTimeout(
      () => setIsLoadingPageVisible(false),
      getRouteFadeDurationMs()
    );

    return () => window.clearTimeout(timeoutId);
  }, []);

  return (
    <div className={classes.transition}>
      <div className={pageClassName}>{children}</div>
      {isLoadingPageVisible ? (
        <SessionLoadingPage isLeaving preserveHeader={preserveHeader} />
      ) : null}
    </div>
  );
}

function getRouteFadeDurationMs(): number {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 0
    : ROUTE_FADE_DURATION_MS;
}
