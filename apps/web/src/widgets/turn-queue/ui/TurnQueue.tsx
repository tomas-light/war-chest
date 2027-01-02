import type { LobbyGamePlayer } from '@war-chest/api-contracts';
import type { GameView } from '@war-chest/game-engine';
import clsx from 'clsx';
import { createPortal } from 'react-dom';
import { useTranslation } from '#/shared/i18n/useTranslation';
import QUEUE_SCROLL_BOUNDARY_DOWN from '../assets/queueScrollBoundaryDown.svg';
import QUEUE_SCROLL_BOUNDARY_UP from '../assets/queueScrollBoundaryUp.svg';
import QUEUE_SCROLL_CAN_SCROLL_DOWN from '../assets/queueScrollCanScrollDown.svg';
import QUEUE_SCROLL_CAN_SCROLL_UP from '../assets/queueScrollCanScrollUp.svg';
import type { QueueStep } from '../model/getQueueSteps';
import { useQueueDrag } from '../model/useQueueDrag';
import { useQueueScroll } from '../model/useQueueScroll';
import { getSummaryStyle, useQueueSummary } from '../model/useQueueSummary';
import { useTurnQueueHistory } from '../model/useTurnQueueHistory';
import { CurrentTurnAnchor } from './CurrentTurnAnchor';
import { TurnHistoryDetail } from './TurnHistoryDetail';
import { TurnQueueStep } from './TurnQueueStep';
import classes from './TurnQueue.module.scss';

interface Props {
  gameId: string;
  playerProfiles: readonly LobbyGamePlayer[];
  view: GameView;
  userId?: string;
  history?: HistoryControls;
}

interface HistoryControls {
  error: string | null;
  moveNumber: number;
  sequence: number;
  status: 'idle' | 'review' | 'loading' | 'playing' | 'paused' | 'error';
  onPause(this: void): void;
  onPlay(this: void): void;
  onReturnToLive(this: void): void;
  onRetry(this: void): void;
  onSelect(this: void, sequence: number): void;
}

export function TurnQueue(props: Props) {
  const { gameId, history, playerProfiles, userId = '', view } = props;

  const { t } = useTranslation('widgets/turn-queue', {
    keyPrefix: 'TurnQueue',
  });

  // Load unit names with the rail so opening a card never suspends its focused avatar.
  useTranslation('entities/game-assets', { keyPrefix: 'units' });

  const horizontal = view.status === 'active' || view.status === 'finished';
  const summaryController = useQueueSummary(horizontal);

  const {
    closeHoveredSummary,
    closeSummary,
    dismissSummary,
    keepSummaryOpen,
    openSummary,
    summaryId,
    summaryPosition,
    summaryRef,
  } = summaryController;

  const {
    currentStepIndex: liveStepIndex,
    currentTurnKey,
    fetchPreviousSteps,
    hasPreviousSteps,
    historyItemsCount,
    isFetchingPreviousSteps,
    steps,
  } = useTurnQueueHistory({
    gameId,
    view,
  });
  const isHistorical =
    history !== undefined &&
    (history.status === 'review' ||
      history.sequence !== view.lastEventSequence);
  const selectedStepIndex = steps.findIndex(
    (step) => isHistorical && step.sequence === history?.sequence
  );
  const currentStepIndex =
    selectedStepIndex < 0 ? liveStepIndex : selectedStepIndex;
  const scrollTurnKey = isHistorical
    ? `history-${history.sequence}`
    : currentTurnKey;
  const currentTurnNumber =
    view.status === 'finished' ? view.moveCount : view.moveCount + 1;
  let onViewSummary: ((sequence: number) => void) | undefined = undefined;

  if (history !== undefined) {
    onViewSummary = handleViewSummary;
  }
  const {
    canScrollDown,
    canScrollUp,
    handleBottomOrnamentClick,
    handleKeyDown,
    handleScroll,
    handleScrollUp,
    handleTouchMove,
    handleTouchStart,
    handleWheel,
    handleTopOrnamentClick,
    stepsRef,
    stopFollowingCurrent,
    virtualItems,
    virtualizer,
  } = useQueueScroll({
    currentStepIndex,
    currentTurnKey: scrollTurnKey,
    fetchPreviousSteps,
    hasPreviousSteps,
    historyItemsCount,
    horizontal,
    isFetchingPreviousSteps,
    steps,
  });

  const {
    handleClickCapture,
    handleLostPointerCapture,
    handlePointerCancel,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    isDragging,
  } = useQueueDrag({
    horizontal,
    onDragStart: closeSummary,
    onInteractionStart: stopFollowingCurrent,
    onScrollUp: handleScrollUp,
    scrollElementRef: stepsRef,
  });

  const topOrnament = canScrollUp
    ? QUEUE_SCROLL_CAN_SCROLL_UP
    : QUEUE_SCROLL_BOUNDARY_UP;
  const bottomOrnament = canScrollDown
    ? QUEUE_SCROLL_CAN_SCROLL_DOWN
    : QUEUE_SCROLL_BOUNDARY_DOWN;

  const size = virtualizer.getTotalSize();
  const contentSize = horizontal ? { width: size } : { height: size };
  const nextLabel = horizontal ? t('scrollRight') : t('scrollDown');
  const currentPlayerId =
    view.currentPlayerId ??
    steps.at(-1)?.playerId ??
    view.players.at(0)?.id ??
    '';

  if (!horizontal && steps.length === 0) {
    return null;
  }

  return (
    <>
      <aside
        aria-label={t('label')}
        className={clsx(classes.queue, { [classes.horizontal]: horizontal })}
      >
        <button
          aria-label={t('loadPrevious')}
          className={classes.ornament}
          data-edge="top"
          disabled={!canScrollUp || isFetchingPreviousSteps}
          onClick={handleTopOrnamentClick}
          type="button"
        >
          <img alt="" src={topOrnament} />
        </button>

        <div
          className={clsx(classes.steps, { [classes.dragging]: isDragging })}
          onClickCapture={handleClickCapture}
          onDragStart={(event) => event.preventDefault()}
          onKeyDown={handleKeyDown}
          onLostPointerCapture={handleLostPointerCapture}
          onPointerCancel={handlePointerCancel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onScroll={handleScroll}
          onTouchMove={handleTouchMove}
          onTouchStart={handleTouchStart}
          onWheel={handleWheel}
          ref={stepsRef}
          role="list"
          tabIndex={0}
        >
          {horizontal && steps.length < 4 && (
            <div className={classes.emptySlots} aria-hidden="true">
              {Array.from({ length: 4 - steps.length }, (_, index) => (
                <span key={index} />
              ))}
            </div>
          )}
          <div className={classes.stepsContent} style={contentSize}>
            {virtualItems.map((virtualItem) => {
              const index = virtualItem.index;
              const step = steps[index];

              if (step === undefined) {
                return null;
              }

              const profile = getProfile(step.playerId);

              return (
                <TurnQueueStep
                  count={steps.length}
                  index={index}
                  isDragging={isDragging}
                  isSelected={
                    isHistorical && step.sequence === history?.sequence
                  }
                  key={virtualItem.key}
                  onSelect={history?.onSelect}
                  profile={profile}
                  step={step}
                  summary={getSummary(step, profile.displayName)}
                  summaryController={summaryController}
                  horizontal={horizontal}
                  offset={virtualItem.start}
                />
              );
            })}
          </div>
        </div>

        <button
          aria-label={nextLabel}
          className={classes.ornament}
          data-edge="bottom"
          disabled={!canScrollDown}
          onClick={handleBottomOrnamentClick}
          type="button"
        >
          <img alt="" src={bottomOrnament} />
        </button>

        {horizontal && (
          <CurrentTurnAnchor
            error={history?.error}
            finished={view.status === 'finished'}
            onPause={history?.onPause}
            onPlay={history?.onPlay}
            onReturnToLive={history?.onReturnToLive}
            onRetry={history?.onRetry}
            profile={getProfile(currentPlayerId)}
            status={history?.status ?? 'idle'}
            turnNumber={currentTurnNumber}
            viewedTurnNumber={history?.moveNumber ?? currentTurnNumber}
          />
        )}
      </aside>

      {openSummary !== null && summaryPosition !== null
        ? createPortal(
            <div
              className={classes.summary}
              id={summaryId}
              onBlur={(event) => {
                if (
                  event.relatedTarget instanceof Node &&
                  (summaryRef.current?.contains(event.relatedTarget) ||
                    openSummary.anchorElement.contains(event.relatedTarget))
                ) {
                  return;
                }
                closeHoveredSummary();
              }}
              onMouseEnter={keepSummaryOpen}
              onMouseLeave={closeHoveredSummary}
              ref={summaryRef}
              style={getSummaryStyle(summaryPosition)}
            >
              {openSummary.step.sequence === undefined ? (
                <span className={classes.simpleSummary} role="status">
                  {openSummary.text}
                </span>
              ) : (
                <TurnHistoryDetail
                  eventSequence={view.lastEventSequence}
                  gameId={gameId}
                  isTouch={openSummary.isTouch === true}
                  onClose={dismissSummary}
                  onView={onViewSummary}
                  profile={getProfile(openSummary.step.playerId)}
                  sequence={openSummary.step.sequence}
                  userId={userId}
                />
              )}
            </div>,
            document.body
          )
        : null}
    </>
  );

  function handleViewSummary(sequence: number): void {
    closeSummary();
    history?.onSelect(sequence);
  }

  function getProfile(playerId: string): LobbyGamePlayer {
    const profile = playerProfiles.find((item) => item.id === playerId);
    const player = view.players.find((item) => item.id === playerId);

    return (
      profile ?? {
        avatarVersion: null,
        displayName: t('playerFallback', {
          playerId: playerId.slice(0, 8),
        }),
        id: playerId,
        seat: player?.seat ?? 1,
        team: player?.team ?? 'white',
      }
    );
  }

  function getSummary(step: QueueStep, playerName: string): string {
    return t(`summary.${step.state}.${step.action}`, { playerName });
  }
}
