import type { GameView, TurnAction } from '@war-chest/game-engine';
import { getUnitUiStrategy } from '#/entities/unit';
import { useTranslation } from '#/shared/i18n/useTranslation';
import type { useTurnTargetSelection } from './useTurnTargetSelection';

interface Options extends Pick<
  ReturnType<typeof useTurnTargetSelection>,
  'tacticManeuvers' | 'tacticOptions' | 'targetSelection'
> {
  liveState: GameView | null;
}

export function useTurnActionPresentation(options: Options) {
  const { liveState, tacticManeuvers, tacticOptions, targetSelection } =
    options;

  const { t } = useTranslation('pages/active-game', {
    keyPrefix: 'ActiveGamePage',
  });
  const { t: tUnit } = useTranslation('pages/active-game', {
    keyPrefix: 'CardSelectionPage',
  });

  return { getDraftDescription, getTargetPrompt };

  function getTargetPrompt(): string {
    if (targetSelection?.type === 'deploy') {
      return t('chooseDeployCell');
    }

    if (targetSelection?.battlefieldUnitId === null) {
      if (targetSelection.type === 'tactic' && tacticOptions !== null) {
        const prompt = getUnitUiStrategy(tacticOptions.unitId).getTacticPrompt({
          completedManeuvers: tacticManeuvers.length,
          maneuverLimit: tacticOptions.maneuverLimit,
        });

        if (prompt.key === 'chooseTacticUnit') {
          return t(prompt.key, {
            number: prompt.number,
            total: prompt.total,
            unit: tUnit(`units.${prompt.unitId}`),
          });
        }

        return t(prompt.key);
      }

      return t('chooseMoveUnit');
    }

    if (targetSelection?.type === 'tactic') {
      return t('chooseTacticMoveCell');
    }

    return t('chooseMoveCell');
  }

  function getDraftDescription(action: TurnAction): string {
    if (action.type === 'tactic') {
      return action.maneuvers
        .map((maneuver) => getDraftDescription(maneuver))
        .join('; ');
    }

    if (action.type === 'deploy') {
      return t('draftDeploy', { cellId: action.cellId });
    }

    if (action.type === 'move') {
      const unit = liveState?.battlefield?.units.find(
        (item) => item.id === action.battlefieldUnitId
      );

      return t('draftMove', { from: unit?.cellId, to: action.cellId });
    }

    return t('draftRecruit', { unit: tUnit(`units.${action.unitId}`) });
  }
}
