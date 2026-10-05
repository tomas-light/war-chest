import type { UnitId } from '@war-chest/game-engine';
import clsx from 'clsx';
import { UnitToken } from '#/entities/game-assets';
import { useTranslation } from '#/shared/i18n/useTranslation';
import eliminatedCross from '../assets/eliminatedCross.svg';
import classes from './ResourceSection.module.scss';

interface ResourceItem {
  count: number;
  total: number;
  unitId: UnitId;
}

interface Props {
  items: readonly ResourceItem[];
  label: string;
  onCancelRecruitSelection?(this: void): void;
  onRecruitUnitClick?(this: void, unitId: UnitId): void;
  recruitUnits?: readonly UnitId[];
  variant: 'eliminated' | 'supply';
}

export function ResourceSection(props: Props) {
  const {
    items,
    label,
    onCancelRecruitSelection,
    onRecruitUnitClick,
    recruitUnits,
    variant,
  } = props;
  const { t } = useTranslation('widgets/game-table', {
    keyPrefix: 'PlayerPanel',
  });

  return (
    <section className={classes.resourceSection}>
      <div className={classes.resourceHeader}>
        <h3>{label}</h3>

        {recruitUnits !== undefined &&
          onCancelRecruitSelection !== undefined && (
            <button
              className={classes.cancelRecruitSelection}
              onClick={onCancelRecruitSelection}
              type="button"
            >
              {t('cancelRecruitSelection')}
            </button>
          )}
      </div>

      {recruitUnits !== undefined && (
        <p className={classes.recruitHint}>{t('chooseRecruitUnit')}</p>
      )}

      <div className={classes.resourceItems}>
        {items.map((item) => (
          <span className={classes.resourceItem} key={item.unitId}>
            {recruitUnits?.includes(item.unitId) &&
            onRecruitUnitClick !== undefined ? (
              <button
                aria-label={t('recruitUnit', { unitId: item.unitId })}
                className={clsx(classes.resourceToken, classes.recruitToken)}
                onClick={() => onRecruitUnitClick(item.unitId)}
                type="button"
              >
                <UnitToken
                  className={classes.resourceUnitToken}
                  color="brass"
                  size="regular"
                  unit={item.unitId}
                />
              </button>
            ) : (
              <span className={classes.resourceToken}>
                <UnitToken
                  className={clsx(classes.resourceUnitToken, {
                    [classes.eliminatedUnitToken]: variant === 'eliminated',
                  })}
                  color="brass"
                  size="regular"
                  unit={item.unitId}
                />

                {variant === 'eliminated' && (
                  <span className={classes.eliminatedMarker}>
                    <img alt="" src={eliminatedCross} />
                  </span>
                )}
              </span>
            )}

            <strong
              className={clsx({
                [classes.eliminatedCount]: variant === 'eliminated',
              })}
            >
              {t('unitCount', { count: item.count, total: item.total })}
            </strong>
          </span>
        ))}
      </div>
    </section>
  );
}
