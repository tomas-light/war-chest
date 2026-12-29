import clsx from 'clsx';
import GAME_ICON_CLOSE_LOBBY from '../assets/gameIconCloseLobby.svg';
import GAME_ICON_SURRENDER from '../assets/gameIconSurrender.svg';
import classes from './GameHeaderAction.module.scss';

interface Props {
  disabled?: boolean;
  kind: 'close' | 'surrender';
  label: string;
  onClick(this: void): void;
}

export function GameHeaderAction(props: Props) {
  const { disabled = false, kind, label, onClick } = props;
  const actionIcon =
    kind === 'close' ? GAME_ICON_CLOSE_LOBBY : GAME_ICON_SURRENDER;

  return (
    <button
      aria-label={label}
      className={clsx(classes.iconButton, classes.contextAction)}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <img alt="" className={classes.actionIcon} src={actionIcon} />
    </button>
  );
}
