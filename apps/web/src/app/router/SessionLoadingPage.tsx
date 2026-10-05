import { useTranslation } from '#/shared/i18n/useTranslation';
import { LoadingIndicator } from '#/shared/ui/loading-indicator';
import { PlaceholderPage } from '#/shared/ui/placeholder-page';
import classes from './SessionLoadingPage.module.scss';

interface Props {
  isLeaving?: boolean;
  preserveHeader?: boolean;
}

export function SessionLoadingPage(props: Props = {}) {
  const { isLeaving = false, preserveHeader = false } = props;
  const { t } = useTranslation('app/router', {
    keyPrefix: 'AppRouter',
  });
  const className = getLoadingPageClassName({ isLeaving, preserveHeader });

  return (
    <div aria-hidden={isLeaving || undefined} className={className}>
      <PlaceholderPage
        description={t('loadingDescription')}
        title={t('loadingTitle')}
      >
        <LoadingIndicator label={t('loadingLabel')} />
      </PlaceholderPage>
    </div>
  );
}

function getLoadingPageClassName(options: Required<Props>): string {
  if (!options.isLeaving) {
    return classes.loadingPageEntering;
  }

  return options.preserveHeader
    ? classes.loadingPageLeavingWithHeader
    : classes.loadingPageLeaving;
}
