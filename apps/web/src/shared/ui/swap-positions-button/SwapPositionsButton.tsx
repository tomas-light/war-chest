import clsx from 'clsx';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import swapSidesIcon from './swapSidesIcon.svg';
import classes from './SwapPositionsButton.module.scss';

interface Props extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'children'
> {
  icon?: ReactNode;
  touchTarget?: 'control' | 'mobile';
}

export function SwapPositionsButton(props: Props) {
  const {
    className,
    icon,
    touchTarget = 'control',
    type = 'button',
    ...buttonProps
  } = props;

  return (
    <button
      {...buttonProps}
      className={clsx(classes.button, className)}
      data-touch-target={touchTarget}
      type={type}
    >
      <span className={classes.control}>
        {icon ?? <img alt="" className={classes.icon} src={swapSidesIcon} />}
      </span>
    </button>
  );
}
