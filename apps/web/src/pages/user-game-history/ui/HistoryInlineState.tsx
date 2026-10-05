import { type PropsWithChildren } from 'react';
import classes from './HistoryInlineState.module.scss';

export function HistoryInlineState(props: PropsWithChildren) {
  return (
    <div className={classes.inlineState} data-history-state>
      {props.children}
    </div>
  );
}
