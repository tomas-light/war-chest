import { type GameTeam } from '@war-chest/game-engine';
import clsx from 'clsx';
import type { ComponentProps } from 'react';
import { Heart, UnitToken } from '#/entities/game-assets';
import { useTranslation } from '#/shared/i18n/useTranslation';
import { projectBattlefieldCell } from '../model/projectBattlefieldCell';
import type { BattlefieldBoard } from './BattlefieldBoard';
import classes from './BattlefieldUnit.module.scss';

type Props = Pick<
  ComponentProps<typeof BattlefieldBoard>,
  | 'battlefield'
  | 'format'
  | 'unitSelection'
  | 'onUnitClick'
  | 'perspective'
  | 'players'
  | 'selectedUnitId'
> & {
  unit: ComponentProps<typeof BattlefieldBoard>['battlefield']['units'][number];
};

export function BattlefieldUnit(props: Props) {
  const {
    format,
    unitSelection,
    onUnitClick,
    perspective,
    players,
    selectedUnitId,
    unit,
  } = props;

  const { t } = useTranslation('widgets/game-table', {
    keyPrefix: 'BattlefieldBoard',
  });
  const { t: tUnit } = useTranslation('entities/game-assets', {
    keyPrefix: 'units',
  });

  const unitName = tUnit(unit.unitId);
  const isFlipped = perspective === 'black';

  const point = projectBattlefieldCell(unit.cellId, format, isFlipped);
  const ownerTeam = getOwnerTeam(unit.ownerId);
  const color = ownerTeam === perspective ? 'cyan' : 'red';

  return (
    <span
      className={clsx(classes.unit, {
        [classes.compactUnit]: format === 'team',
      })}
      data-cell-id={unit.cellId}
      data-unit-id={unit.id}

      style={{ left: `${point.x}%`, top: `${point.y}%` }}
    >
      <UnitToken
        alt={t('unit', { cellId: unit.cellId, unit: unitName })}
        className={classes.battlefieldUnitToken}
        color={color}
        unit={unit.unitId}
      />
      {unitSelection?.unitIds.includes(unit.id) && onUnitClick && (
        <button
          aria-label={t(`selectUnit.${unitSelection.action}`, {
            cellId: unit.cellId,
            unit: unitName,
          })}
          aria-pressed={selectedUnitId === unit.id}
          className={classes.unitSelection}
          onClick={(event) => onUnitClick(unit.id, event.currentTarget)}
          type="button"
        />
      )}
      {Array.from({ length: unit.bolstered }, (_, index) => (
        <Heart
          alt=""
          className={classes.heart}
          key={`${unit.id}-heart-${index}`}
          state="intact"
        />
      ))}
    </span>
  );

  function getOwnerTeam(ownerId: string): GameTeam {
    const owner = players.find((player) => player.id === ownerId);

    return owner?.team ?? perspective;
  }
}
