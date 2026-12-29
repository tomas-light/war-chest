import { LanguageSelector } from '#/features/change-language';
import { useTranslation } from '#/shared/i18n/useTranslation';
import { Button } from '#/shared/ui/button';
import { PlaceholderPage } from '#/shared/ui/placeholder-page';
import classes from './SessionErrorPage.module.scss';

interface Props {
  onRetry(this: void): void;
}

export function SessionErrorPage(props: Props) {
  const { onRetry } = props;
  const { t } = useTranslation('app/router', {
    keyPrefix: 'AppRouter',
  });

  return (
    <PlaceholderPage
      description={t('sessionErrorDescription')}
      logoHref="/"
      title={t('sessionErrorTitle')}
    >
      <div className={classes.sessionErrorActions}>
        <LanguageSelector />
        <Button onClick={onRetry}>{t('retry')}</Button>
      </div>
    </PlaceholderPage>
  );
}
