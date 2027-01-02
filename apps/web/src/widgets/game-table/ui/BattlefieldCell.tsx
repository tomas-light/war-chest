import {
  type BattlefieldControlPoint,
  type BattlefieldLayoutCell,
} from '@war-chest/game-engine';
import clsx from 'clsx';
import type { ComponentProps, ReactNode } from 'react';
import { AvailableMoveHighlight, Ore } from '#/entities/game-assets';
import { useTranslation } from '#/shared/i18n/useTranslation';
import { projectBattlefieldCell } from '../model/projectBattlefieldCell';
import type { BattlefieldBoard } from './BattlefieldBoard';
import classes from './BattlefieldCell.module.scss';

type Props = Pick<
  ComponentProps<typeof BattlefieldBoard>,
  | 'battlefield'
  | 'deployCells'
  | 'format'
  | 'moveCells'
  | 'onDeployCellClick'
  | 'onMoveCellClick'
  | 'perspective'
> & {
  cell: BattlefieldLayoutCell;
};

export function BattlefieldCell(props: Props) {
  const {
    battlefield,
    cell,
    deployCells,
    format,
    moveCells,
    onDeployCellClick,
    onMoveCellClick,
    perspective,
  } = props;

  const { t } = useTranslation('widgets/game-table', {
    keyPrefix: 'BattlefieldBoard',
  });
  const isFlipped = perspective === 'black';
  const oreSize = format === 'duel' ? 'large' : 'compact';

  const point = projectBattlefieldCell(cell.cellId, format, isFlipped);
  let content: ReactNode;
  let description: string | undefined;

  if (cell.kind === 'controlPoint') {
    const controlPoint = getControlPoint(cell);
    description = t(`control.${controlPoint.ownerTeam ?? 'neutral'}`);

    content = (
      <Ore
        alt={t('controlPoint', { cellId: cell.cellId })}
        availableToMove={moveCells?.includes(cell.cellId)}
        color={getControlPointColor(controlPoint)}
        fortified={controlPoint.fortified}
        size={oreSize}
        underUnit={battlefield.units.some(
          (unit) => unit.cellId === cell.cellId
        )}
      />
    );
  }

  return (
    <span
      aria-description={description}
      aria-label={t('cell', { cellId: cell.cellId })}
      className={clsx(classes.cell, {
        [classes.compactCell]: format === 'team' && cell.kind === 'ground',
        [classes.compactControlPointCell]:
          format === 'team' && cell.kind === 'controlPoint',
        [classes.controlPointCell]: cell.kind === 'controlPoint',
        [classes.duelCell]: format === 'duel' && cell.kind === 'ground',
        [classes.teamCoreCell]:
          format === 'team' && cell.kind === 'ground' && cell.zone === 'core',
        [classes.teamZoneCell]:
          format === 'team' && cell.kind === 'ground' && cell.zone === 'team',
      })}
      data-kind={cell.kind}
      data-zone={cell.zone}

      role="gridcell"
      style={{ left: `${point.x}%`, top: `${point.y}%` }}
      tabIndex={0}
    >
      {content}
      {deployCells?.includes(cell.cellId) && onDeployCellClick && (
        <button
          aria-label={t('deployToCell', { cellId: cell.cellId })}
          className={classes.deployTarget}
          onClick={() => onDeployCellClick(cell.cellId)}
          type="button"
        />
      )}
      {moveCells?.includes(cell.cellId) && onMoveCellClick && (
        <button
          aria-label={t('moveToCell', { cellId: cell.cellId })}
          className={classes.moveTarget}
          onClick={() => onMoveCellClick(cell.cellId)}
          type="button"
        >
          {cell.kind === 'ground' && (
            <AvailableMoveHighlight
              className={classes.groundMoveHighlight}
              size={oreSize}
            />
          )}
        </button>
      )}
    </span>
  );

  function getControlPoint(
    cell: BattlefieldLayoutCell
  ): BattlefieldControlPoint {
    const controlPoint = battlefield.controlPoints.find(
      (item) => item.cellId === cell.cellId
    );

    if (controlPoint === undefined) {
      throw new Error(`Missing control point state for cell ${cell.cellId}.`);
    }

    return controlPoint;
  }

  function getControlPointColor(
    controlPoint: BattlefieldControlPoint
  ): 'cyan' | 'neutral' | 'red' {
    if (controlPoint.ownerTeam === 'white') {
      return isFlipped ? 'red' : 'cyan';
    }

    if (controlPoint.ownerTeam === 'black') {
      return isFlipped ? 'cyan' : 'red';
    }

    return 'neutral';
  }
}
