import { useState } from 'react';
import type { GameSynchronizationState } from './GameHeader';
import classes from './SynchronizationIndicator.module.scss';

interface Props {
  label: string;
  state: GameSynchronizationState;
}

export function SynchronizationIndicator(props: Props) {
  const { label, state } = props;

  const [isOpen, setIsOpen] = useState(false);

  return (
    <span aria-label={label} role="status">
      <button
        aria-expanded={isOpen}
        aria-label={label}
        className={classes.indicator}
        data-state={state}
        onBlur={() => setIsOpen(false)}
        onClick={() => setIsOpen(!isOpen)}
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible')) {
            setIsOpen(true);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setIsOpen(false);
          }
        }}
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse') {
            setIsOpen(true);
          }
        }}
        onPointerLeave={(event) => {
          if (
            event.pointerType === 'mouse' &&
            !event.currentTarget.matches(':focus-visible')
          ) {
            setIsOpen(false);
          }
        }}
        type="button"
      >
        {isOpen ? (
          <span className={classes.tooltip} role="tooltip">
            {label}
          </span>
        ) : null}
      </button>
    </span>
  );
}
