import type { LobbyGamePlayer } from '@war-chest/api-contracts';
import { UserAvatar } from '#/entities/user';
import draftBanIcon from '#/features/confirm-card-choice/assets/draftBanIcon.svg';
import captureIcon from '#/features/game-actions/assets/captureIcon.png';
import deployIcon from '#/features/game-actions/assets/deployIcon.png';
import maneuverIcon from '#/features/game-actions/assets/maneuverIcon.png';
import passIcon from '#/features/game-actions/assets/passIcon.png';
import recruitIcon from '#/features/game-actions/assets/recruitIcon.png';
import draftPickIcon from '../assets/draftPickIcon.svg';
import VIEWING from '../assets/historyViewing.svg';
import type { QueueStep } from '../model/getQueueSteps';
import type { useQueueSummary } from '../model/useQueueSummary';
import classes from './TurnQueueStep.module.scss';

interface Props {
  count: number;
  index: number;
  isDragging: boolean;
  isSelected: boolean;
  onSelect?(this: void, sequence: number): void;
  profile: LobbyGamePlayer;
  step: QueueStep;
  summary: string;
  summaryController: ReturnType<typeof useQueueSummary>;
  horizontal: boolean;
  offset: number;
}

export function TurnQueueStep(props: Props) {
  const {
    count,
    index,
    isDragging,
    isSelected,
    onSelect,
    profile,
    step,
    summary,
    summaryController,
    horizontal,
    offset,
  } = props;
  const {
    closeHoveredSummary,
    openSummary,
    showHoveredSummary,
    showSummary,
    summaryId,
    summaryRef,
  } = summaryController;

  const position = horizontal ? { left: offset } : { top: offset };
  const isOpen = openSummary?.step.key === step.key;
  let stepState: QueueStep['state'] | 'selected' = step.state;
  let ariaCurrent: 'step' | undefined = undefined;

  if (isSelected) {
    stepState = 'selected';
    ariaCurrent = 'step';
  }

  return (
    <div
      aria-posinset={index + 1}
      aria-setsize={count}
      className={classes.step}
      data-state={stepState}
      data-dragging={isDragging}
      data-sequence={step.sequence}
      role="listitem"
      style={position}
    >
      <button
        aria-describedby={isOpen ? summaryId : undefined}
        aria-expanded={isOpen}
        aria-current={ariaCurrent}
        aria-label={summary}
        className={classes.avatarButton}
        onPointerDown={(event) => {
          if (event.pointerType === 'touch') {
            showSummary({
              anchorElement: event.currentTarget,
              isTouch: true,
              step,
              text: summary,
            });
          }
        }}
        onBlur={(event) => {
          if (
            event.relatedTarget instanceof Node &&
            summaryRef.current?.contains(event.relatedTarget)
          ) {
            return;
          }

          closeHoveredSummary();
        }}
        onClick={(event) => {
          const isTouch =
            window.matchMedia('(hover: none)').matches ||
            (event.nativeEvent instanceof PointerEvent &&
              event.nativeEvent.pointerType === 'touch');

          showSummary({
            anchorElement: event.currentTarget,
            isTouch,
            step,
            text: summary,
          });

          if (
            !isTouch &&
            step.sequence !== undefined &&
            onSelect !== undefined
          ) {
            onSelect(step.sequence);
          }
        }}
        onFocus={(event) => {
          showSummary({
            anchorElement: event.currentTarget,
            step,
            text: summary,
          });
        }}
        onPointerMove={(event) => {
          // A new history item can appear under a stationary cursor after confirmation.
          if (
            event.pointerType !== 'mouse' ||
            event.buttons !== 0 ||
            isDragging
          ) {
            return;
          }

          if (isOpen) {
            summaryController.keepSummaryOpen();
            return;
          }

          showHoveredSummary({
            anchorElement: event.currentTarget,
            step,
            text: summary,
          });
        }}
        onMouseLeave={closeHoveredSummary}
        title={summary}
        type="button"
      >
        <UserAvatar size="medium" user={profile} />

        {step.state === 'done' ? (
          <span className={classes.actionBadge}>
            <img alt="" src={getActionIcon(step.action)} />
          </span>
        ) : null}
        {isSelected ? (
          <span aria-hidden="true" className={classes.viewingBadge}>
            <img alt="" src={VIEWING} />
          </span>
        ) : null}
      </button>
    </div>
  );
}

function getActionIcon(action: QueueStep['action']): string {
  if (action === 'capture') {
    return captureIcon;
  }

  if (action === 'ban') {
    return draftBanIcon;
  }

  if (action === 'pass') {
    return passIcon;
  }

  if (action === 'deploy') {
    return deployIcon;
  }

  if (action === 'recruit') {
    return recruitIcon;
  }

  if (action === 'move' || action === 'tactic') {
    return maneuverIcon;
  }

  return draftPickIcon;
}
