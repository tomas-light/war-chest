import {
  type CellId,
  type GameFormat,
  type GameTeam,
  type GameViewBattlefieldState,
  type GameViewPlayer,
  getBattlefieldLayout,
} from '@war-chest/game-engine';
import { useTranslation } from '#/shared/i18n/useTranslation';
import type { UnitSelection } from '../model/UnitSelection';
import { useBattlefieldViewport } from '../model/useBattlefieldViewport';
import { BattlefieldCell } from './BattlefieldCell';
import { BattlefieldUnit } from './BattlefieldUnit';
import classes from './BattlefieldBoard.module.scss';

interface Props {
  battlefield: GameViewBattlefieldState;
  deployCells?: readonly CellId[];
  format: GameFormat;
  moveCells?: readonly CellId[];
  unitSelection?: UnitSelection;
  onDeployCellClick?(this: void, cellId: CellId): void;
  onMoveCellClick?(this: void, cellId: CellId): void;
  onUnitClick?(
    this: void,
    battlefieldUnitId: string,
    anchorElement: HTMLButtonElement
  ): void;
  perspective: GameTeam;
  players: readonly GameViewPlayer[];
  selectedUnitId?: string | null;
}

export function BattlefieldBoard(props: Props) {
  const { battlefield, format } = props;

  const { t } = useTranslation('widgets/game-table', {
    keyPrefix: 'BattlefieldBoard',
  });

  const {
    canZoomIn,
    canZoomOut,
    handlePointerDown,
    handlePointerEnd,
    handlePointerMove,
    pan,
    resetView,
    scale,
    viewportRef,
    zoomIn,
    zoomOut,
  } = useBattlefieldViewport();

  const layout = getBattlefieldLayout(format);

  return (
    <section
      className={classes.boardSection}
      data-format={format}
      data-zoomed={canZoomOut}
    >
      <div
        className={classes.viewport}
        onPointerCancel={handlePointerEnd}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        ref={viewportRef}
      >
        <div
          className={classes.canvas}
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
          }}
        >
          {layout.cells.map((cell) => (
            <BattlefieldCell {...props} cell={cell} key={cell.cellId} />
          ))}

          {battlefield.units.map((unit) => (
            <BattlefieldUnit {...props} key={unit.id} unit={unit} />
          ))}

          <svg aria-hidden="true" className={classes.effects} />
        </div>
      </div>
      <div
        aria-label={t('zoomControls')}
        className={classes.controls}
        role="group"
      >
        <button
          aria-label={t('zoomOut')}
          disabled={!canZoomOut}
          onClick={zoomOut}
          type="button"
        >
          −
        </button>
        <button aria-label={t('resetZoom')} onClick={resetView} type="button">
          {Math.round(scale * 100)}%
        </button>
        <button
          aria-label={t('zoomIn')}
          disabled={!canZoomIn}
          onClick={zoomIn}
          type="button"
        >
          +
        </button>
      </div>
    </section>
  );
}
