import type { ReactNode } from 'react';
import classes from './SettingsGroup.module.scss';

interface Props {
  children: ReactNode;
  description: string;
  title: string;
}

export function SettingsGroup(props: Props) {
  const { children, description, title } = props;

  return (
    <div className={classes.group}>
      <div className={classes.heading}>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <div className={classes.options}>{children}</div>
    </div>
  );
}
