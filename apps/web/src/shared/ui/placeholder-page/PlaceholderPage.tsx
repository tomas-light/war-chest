import { type ReactNode } from 'react';
import { useTranslation } from '../../i18n/useTranslation';
import { WarChestLogo } from '../war-chest-logo';
import { AnimatedContent } from './AnimatedContent';
import classes from './PlaceholderPage.module.scss';

interface Props {
  children?: ReactNode;
  description: string;
  logoHref?: string;
  title: string;
}

export function PlaceholderPage(props: Props) {
  const { children, description, logoHref, title } = props;
  const { t } = useTranslation('shared/ui', {
    keyPrefix: 'PlaceholderPage',
  });

  return (
    <main className={classes.page}>
      <section className={classes.content}>
        <div className={classes.brand}>
          {logoHref === undefined ? (
            <div className={classes.logoFrame}>
              <WarChestLogo className={classes.logo} />
            </div>
          ) : (
            <a
              aria-label={t('homeLinkLabel')}
              className={classes.logoFrame}
              href={logoHref}
            >
              <WarChestLogo className={classes.logo} />
            </a>
          )}
          <p className={classes.eyebrow}>War Chest</p>
        </div>
        <div className={classes.body}>
          <h1 className={classes.title}>{title}</h1>
          <p className={classes.description}>{description}</p>
          <AnimatedContent>{children}</AnimatedContent>
        </div>
      </section>
    </main>
  );
}
