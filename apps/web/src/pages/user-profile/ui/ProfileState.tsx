import clsx from 'clsx';
import { type PropsWithChildren } from 'react';
import classes from './ProfileState.module.scss';

export function ProfileState(props: PropsWithChildren) {
  return (
    <main className={classes.page}>
      <section className={clsx(classes.section, classes.state)}>
        {props.children}
      </section>
    </main>
  );
}
