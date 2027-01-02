import {
  type GameCoin,
  type GameView,
  getUnitTacticOptions,
} from '@war-chest/game-engine';
import { createPortal } from 'react-dom';
import { RoyalToken, UnitToken } from '#/entities/game-assets';
import { useTranslation } from '#/shared/i18n/useTranslation';
import { useGameActionMutation } from '../api/useGameActionMutation';
import type { GameWheelAction } from '../model/GameWheelAction';
import {
  getPoint,
  getSectorCenterAngle,
  getSectorGeometry,
  isIconFirst,
} from '../model/gameWheelGeometry';
import { getManeuverWheelActions } from '../model/getManeuverWheelActions';
import { useGameActionWheel } from '../model/useGameActionWheel';
import { GameActionIcon } from './GameActionIcon';
import classes from './GameActionsContent.module.scss';

interface Props {
  actions: readonly GameWheelAction[];
  anchorElement: HTMLElement;
  canMove: boolean;
  coin: GameCoin;
  coinIndex: number;
  gameId: string;
  onCapture?(this: void): void;
  onClose(this: void): void;
  onDeploy(this: void): void;
  onMove(this: void): void;
  onPassed(this: void, view: GameView): void;
  onRecruit(this: void): void;
  onTactic?(this: void): void;
  initialWheel?: 'coin' | 'maneuver';
  view: GameView;
}

const ERROR_MIN_SPACE_PX = 64;

export function GameActionsContent(props: Props) {
  const {
    actions,
    anchorElement,
    canMove,
    coin,
    coinIndex,
    gameId,
    onCapture,
    onClose,
    onDeploy,
    onMove,
    onPassed,
    onRecruit,
    onTactic,
    initialWheel = 'coin',
    view,
  } = props;

  const { t } = useTranslation('features/game-actions', {
    keyPrefix: 'GameActions',
  });
  const { isManeuverWheel, position, setManeuverWheel, wheelRef } =
    useGameActionWheel({
      anchorElement,
      initialWheel,
      onClose,
    });

  const { coinSize, diameter, hubDiameter } = position;
  const wheelRadius = diameter / 2;
  const errorPlacement =
    position.top + diameter + ERROR_MIN_SPACE_PX > window.innerHeight
      ? 'above'
      : 'below';

  let visibleActions = actions;

  if (isManeuverWheel) {
    const tactic =
      onTactic === undefined
        ? null
        : getUnitTacticOptions({
            coinIndex,
            game: view,
            maneuvers: [],
            playerId: view.currentPlayerId ?? '',
          });

    visibleActions = getManeuverWheelActions(coin, {
      canCapture: onCapture !== undefined,
      canMove,
      canUseTactic:
        tactic !== null &&
        (tactic.moves.length > 0 || tactic.captures.length > 0),
    });
  }

  const hubLabel =
    isManeuverWheel && initialWheel === 'coin' ? t('back') : t('close');

  const {
    error: actionError,
    isPending: isActionPending,
    mutate: performAction,
  } = useGameActionMutation({
    coinIndex,
    gameId,
    onClose,
    onPassed,
    view,
  });

  return createPortal(
    <div
      className={classes.wheel}
      data-count={visibleActions.length}
      data-wheel={isManeuverWheel ? 'maneuver' : 'coin'}
      data-error-placement={errorPlacement}
      ref={wheelRef}
      style={{
        height: diameter,
        left: position.left,
        top: position.top,
        width: diameter,
      }}
    >
      {visibleActions.map((action, index) => {
        const geometry = getSectorGeometry(
          index,
          visibleActions.length,
          wheelRadius
        );

        return (
          <button
            aria-label={t(action.id)}
            className={classes.action}
            data-action={action.id}
            disabled={!action.enabled || isActionPending}
            key={action.id}
            onClick={() => handleAction(action)}
            style={geometry.buttonStyle}
            title={action.enabled ? t(action.id) : t('unavailable')}
            type="button"
          >
            <span
              aria-hidden="true"
              className={classes.actionContent}
              data-icon-first={isIconFirst(index, visibleActions.length)}
              style={geometry.contentStyle}
            >
              <span className={classes.actionIcon}>
                <GameActionIcon actionId={action.id} coin={coin} />
              </span>
              <span className={classes.actionLabel}>
                {getActionLabel(action)}
              </span>
            </span>
          </button>
        );
      })}

      <svg
        aria-hidden="true"
        className={classes.dividers}
        viewBox={`0 0 ${diameter} ${diameter}`}
      >
        {visibleActions.map((action, index) => {
          const sectorAngle = 360 / visibleActions.length;
          const boundaryAngle =
            getSectorCenterAngle(index, visibleActions.length) -
            sectorAngle / 2;
          const inner = getPoint(boundaryAngle, wheelRadius, hubDiameter / 2);
          const outer = getPoint(boundaryAngle, wheelRadius);

          return (
            <line
              key={action.id}
              x1={inner.x}
              x2={outer.x}
              y1={inner.y}
              y2={outer.y}
            />
          );
        })}
      </svg>

      <button
        aria-label={hubLabel}
        className={classes.selectedCoin}
        data-hub
        onClick={handleHubClick}
        style={{ height: hubDiameter, width: hubDiameter }}
        type="button"
      >
        <span
          className={classes.coin}
          style={{ height: coinSize, width: coinSize }}
        >
          {renderCoin()}
        </span>
      </button>

      {actionError && (
        <p className={classes.error} role="alert">
          {actionError}
        </p>
      )}
    </div>,
    document.body
  );

  function handleAction(action: GameWheelAction): void {
    if (!action.enabled) {
      return;
    }

    if (action.id === 'pass') {
      performAction();
    } else if (action.id === 'deploy') {
      onDeploy();
    } else if (action.id === 'maneuver') {
      setManeuverWheel(true);
    } else if (action.id === 'move') {
      onMove();
    } else if (action.id === 'capture') {
      onCapture?.();
    } else if (action.id === 'recruit') {
      onRecruit();
    } else if (action.id === 'tactic') {
      onTactic?.();
    }
  }

  function handleHubClick(): void {
    if (isManeuverWheel && initialWheel === 'coin') {
      setManeuverWheel(false);
    } else {
      onClose();
    }
  }

  function renderCoin() {
    if (coin.kind === 'royal') {
      return <RoyalToken size="regular" />;
    }

    return <UnitToken color="brass" size="regular" unit={coin.unitId} />;
  }

  function getActionLabel(action: GameWheelAction): string {
    if (action.id === 'pass' && isActionPending) {
      return t('passing');
    }

    return t(action.id);
  }
}
