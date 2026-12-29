import clsx from 'clsx';
import { Link } from 'react-router';
import { appRoutes } from '#/shared/config';
import { useTranslation } from '#/shared/i18n/useTranslation';
import classes from './HistorySection.module.scss';

interface Props {
  isPublic?: boolean;
  userId: string;
}

export function HistorySection(props: Props) {
  const { isPublic = false, userId } = props;
  const { t } = useTranslation('pages/user-profile', {
    keyPrefix: 'HistorySection',
  });

  return (
    <section
      className={clsx(classes.section, classes.historySection, {
        [classes.publicHistorySection]: isPublic,
      })}
    >
      <div>
        <h2>{t('title')}</h2>
        <p className={classes.help}>{t('description')}</p>
      </div>
      <Link
        className={classes.historyLink}
        to={appRoutes.users.userId(userId).history.url()}
      >
        {t('openHistory')}
      </Link>
    </section>
  );
}
