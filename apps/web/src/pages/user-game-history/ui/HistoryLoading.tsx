import { LoadingIndicator } from '#/shared/ui/loading-indicator';
import classes from './HistoryLoading.module.scss';

interface Props {
  label: string;
}

export function HistoryLoading(props: Props) {
  return (
    <main className={classes.page}>
      <div className={classes.pageState}>
        <LoadingIndicator label={props.label} />
      </div>
    </main>
  );
}
