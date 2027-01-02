import { useApiErrorMessage } from '#/shared/api';
import { useTranslation } from '#/shared/i18n/useTranslation';
import { Button } from '#/shared/ui/button';
import type { useActiveGameTurn } from '../model/useActiveGameTurn';
import classes from './ActiveGameActionPanels.module.scss';

interface Props {
  turn: ReturnType<typeof useActiveGameTurn>;
}

export function ActiveGameActionPanels(props: Props) {
  const { turn } = props;
  const {
    activeDraft,
    closeTargetSelection,
    currentManeuverUnit,
    draftError,
    getDraftDescription,
    getTargetPrompt,
    handleCancelDraft,
    handleConfirmDraft,
    isDraftPending,
    isReadOnly,
    tacticOptions,
    targetSelection,
  } = turn;

  const { t } = useTranslation('pages/active-game', {
    keyPrefix: 'ActiveGamePage',
  });
  const getApiErrorMessage = useApiErrorMessage();

  return (
    <>
      {activeDraft === null &&
        currentManeuverUnit === null &&
        (targetSelection?.type === 'capture' ||
          targetSelection?.type === 'deploy' ||
          targetSelection?.type === 'move' ||
          targetSelection?.type === 'tactic') && (
          <section
            aria-label={t('targetTitle')}
            className={classes.actionPanel}
          >
            <strong>{getTargetPrompt()}</strong>

            <Button onClick={closeTargetSelection} variant="secondary">
              {t('cancelSelection')}
            </Button>
          </section>
        )}

      {activeDraft !== null && currentManeuverUnit === null && (
        <section aria-label={t('draftTitle')} className={classes.actionPanel}>
          <strong>{t('draftTitle')}</strong>

          <span>{getDraftDescription(activeDraft.action)}</span>
          {targetSelection === null ? null : (
            <strong>{getTargetPrompt()}</strong>
          )}

          <div className={classes.draftControls}>
            <Button
              disabled={
                isDraftPending ||
                (activeDraft.action.type === 'tactic' &&
                  tacticOptions?.isComplete !== true)
              }
              onClick={handleConfirmDraft}
            >
              {t('confirmTurn')}
            </Button>

            <Button
              disabled={isDraftPending}
              onClick={handleCancelDraft}
              variant="secondary"
            >
              {t('cancelTurn')}
            </Button>
          </div>
        </section>
      )}

      {!isReadOnly && draftError !== null && (
        <p className={classes.draftError} role="alert">
          {getApiErrorMessage(draftError)}
        </p>
      )}
    </>
  );
}
