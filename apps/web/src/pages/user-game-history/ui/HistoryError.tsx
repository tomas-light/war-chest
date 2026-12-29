import { useTranslation } from '#/shared/i18n/useTranslation';
import { Button } from '#/shared/ui/button';
import classes from './HistoryError.module.scss';

interface Props {
  message: string;
  onRetry: VoidFunction | undefined;
}

export function HistoryError(props: Props) {
  const { message, onRetry } = props;
  const { t } = useTranslation('pages/user-game-history', {
    keyPrefix: 'HistoryError',
  });

  return (
    <main className={classes.page}>
      <div className={classes.pageState}>
        <h1>{t('title')}</h1>
        <p className={classes.error} role="alert">
          {message}
        </p>
        {onRetry === undefined ? null : (
          <Button onClick={onRetry}>{t('retry')}</Button>
        )}
      </div>
    </main>
  );
}
