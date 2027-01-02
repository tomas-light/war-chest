import { useVirtualizer } from '@tanstack/react-virtual';
import {
  type KeyboardEvent,
  type TouchEvent,
  type UIEvent,
  type WheelEvent,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { QueueStep } from './getQueueSteps';
import type { useTurnQueueHistory } from './useTurnQueueHistory';

interface Options {
  currentStepIndex: number;
  currentTurnKey: string;
  fetchPreviousSteps: ReturnType<
    typeof useTurnQueueHistory
  >['fetchPreviousSteps'];
  hasPreviousSteps: boolean;
  horizontal: boolean;
  historyItemsCount: number;
  isFetchingPreviousSteps: boolean;
  steps: readonly QueueStep[];
}

interface ScrollAvailability {
  down: boolean;
  up: boolean;
}

const COMPACT_MEDIA = '(width <= 840px)';
const NARROW_MEDIA = '(width < 372px)';
const DRAFT = { avatar: 48, gap: 14 };
const DESKTOP = { avatar: 43, gap: 10 };
const MOBILE = { avatar: 36, gap: 8 };
const NARROW = { avatar: 30, gap: 4 };

export function useQueueScroll(options: Options) {
  const {
    currentStepIndex,
    currentTurnKey,
    fetchPreviousSteps,
    hasPreviousSteps,
    horizontal,
    historyItemsCount,
    isFetchingPreviousSteps,
    steps,
  } = options;

  const dimensions = useSyncExternalStore(subscribeToWidth, getQueueDimensions);
  const { avatar, gap } = horizontal ? dimensions : DRAFT;
  const stepSize = avatar + gap;
  const scrollPosition = horizontal ? 'scrollLeft' : 'scrollTop';
  const scrollSize = horizontal ? 'scrollWidth' : 'scrollHeight';
  const viewportSize = horizontal ? 'clientWidth' : 'clientHeight';
  const touchPosition = horizontal ? 'clientX' : 'clientY';
  const axis = horizontal ? 'left' : 'top';

  const [scrollAvailability, setScrollAvailability] =
    useState<ScrollAvailability>({ down: false, up: false });
  const stepsRef = useRef<HTMLDivElement>(null);
  const previousTurnKeyRef = useRef<string | null>(null);
  const previousHistoryCountRef = useRef(0);
  const followCurrentRef = useRef(true);
  const followFrameRef = useRef<number | null>(null);
  const isLoadingPreviousRef = useRef(false);
  const previousTouchPositionRef = useRef<number | null>(null);

  const virtualizer = useVirtualizer({
    count: steps.length,
    estimateSize: () => avatar,
    gap,
    horizontal,
    getItemKey: (index) => steps[index]?.key ?? index,
    getScrollElement: () => stepsRef.current,
    overscan: 3,
  });
  const virtualItems = virtualizer.getVirtualItems();

  const updateScrollAvailability = useCallback(() => {
    const stepsElement = stepsRef.current;

    if (stepsElement === null) {
      return;
    }

    const maximumOffset = stepsElement[scrollSize] - stepsElement[viewportSize];
    const nextAvailability = {
      down: stepsElement[scrollPosition] < maximumOffset - 1,
      up: stepsElement[scrollPosition] > 1,
    };

    setScrollAvailability((currentAvailability) => {
      if (
        currentAvailability.down === nextAvailability.down &&
        currentAvailability.up === nextAvailability.up
      ) {
        return currentAvailability;
      }

      return nextAvailability;
    });
  }, [scrollPosition, scrollSize, viewportSize]);

  useLayoutEffect(() => {
    const stepsElement = stepsRef.current;

    if (stepsElement === null) {
      return;
    }

    updateScrollAvailability();
    const observer = new ResizeObserver(updateScrollAvailability);
    observer.observe(stepsElement);

    if (stepsElement.firstElementChild !== null) {
      observer.observe(stepsElement.firstElementChild);
    }

    return () => observer.disconnect();
  }, [steps.length, updateScrollAvailability]);

  useLayoutEffect(() => {
    virtualizer.measure();
    previousTurnKeyRef.current = null;
  }, [virtualizer, stepSize]);

  useLayoutEffect(() => {
    const stepsElement = stepsRef.current;

    if (currentStepIndex < 0 || stepsElement === null) {
      return;
    }

    const previousTurnKey = previousTurnKeyRef.current;
    const isInitialPosition = previousTurnKey === null;
    const turnChanged =
      previousTurnKey !== null && previousTurnKey !== currentTurnKey;
    const historyChanged =
      previousHistoryCountRef.current !== historyItemsCount;

    if (turnChanged) {
      followCurrentRef.current = true;
    }

    if (
      !isInitialPosition &&
      !turnChanged &&
      !(historyChanged && followCurrentRef.current)
    ) {
      previousTurnKeyRef.current = currentTurnKey;
      previousHistoryCountRef.current = historyItemsCount;
      return;
    }

    const shouldAnimate =
      !isInitialPosition &&
      (turnChanged || historyChanged) &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    previousTurnKeyRef.current = currentTurnKey;
    previousHistoryCountRef.current = historyItemsCount;

    const frame = requestAnimationFrame(() => {
      followFrameRef.current = null;

      const targetOffset = Math.max(
        0,
        currentStepIndex * stepSize - (stepsElement[viewportSize] - avatar) / 2
      );

      if (shouldAnimate) {
        stepsElement.scrollTo({ [axis]: targetOffset, behavior: 'smooth' });
      } else {
        stepsElement.scrollTo({ [axis]: targetOffset, behavior: 'auto' });
      }
    });
    followFrameRef.current = frame;

    return () => {
      cancelAnimationFrame(frame);

      if (followFrameRef.current === frame) {
        followFrameRef.current = null;
      }
    };
  }, [
    avatar,
    axis,
    currentStepIndex,
    currentTurnKey,
    historyItemsCount,
    stepSize,
    viewportSize,
  ]);

  return {
    canScrollDown: scrollAvailability.down,
    canScrollUp: scrollAvailability.up || hasPreviousSteps,
    handleKeyDown,
    handleScroll,
    handleScrollUp,
    handleTouchMove,
    handleTouchStart,
    handleWheel,
    handleBottomOrnamentClick,
    handleTopOrnamentClick,
    stepsRef,
    stopFollowingCurrent,
    virtualItems,
    virtualizer,
  };

  async function loadPreviousSteps(): Promise<void> {
    if (
      !hasPreviousSteps ||
      isFetchingPreviousSteps ||
      isLoadingPreviousRef.current
    ) {
      return;
    }

    isLoadingPreviousRef.current = true;
    const previousSize = stepsRef.current?.[scrollSize] ?? 0;

    try {
      await fetchPreviousSteps();

      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          if (stepsRef.current !== null) {
            stepsRef.current[scrollPosition] +=
              stepsRef.current[scrollSize] - previousSize;
            updateScrollAvailability();
          }

          resolve();
        });
      });
    } finally {
      isLoadingPreviousRef.current = false;
    }
  }

  function handleScroll(event: UIEvent<HTMLDivElement>): void {
    updateScrollAvailability();

    // Following a turn must not interrupt its own animation or fetch older pages.
    if (event.currentTarget[scrollPosition] <= 8 && !followCurrentRef.current) {
      void loadPreviousSteps();
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    const { key, target } = event;

    if (horizontal && (key === 'ArrowLeft' || key === 'ArrowRight')) {
      event.preventDefault();

      if (target instanceof HTMLButtonElement) {
        const item = target.closest('[role="listitem"]');
        const adjacent =
          key === 'ArrowLeft'
            ? item?.previousElementSibling
            : item?.nextElementSibling;
        const button = adjacent?.querySelector('button');

        if (button) {
          stopFollowingCurrent();
          button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          button.focus({ preventScroll: true });
          return;
        }
      }

      if (key === 'ArrowLeft') {
        handleTopOrnamentClick();
      } else {
        handleBottomOrnamentClick();
      }
      return;
    }

    if (['ArrowUp', 'PageUp', 'Home'].includes(key)) {
      stopFollowingCurrent();
      handleScrollUp();
    } else if (['ArrowDown', 'PageDown', 'End'].includes(key)) {
      stopFollowingCurrent();
    }
  }

  function handleWheel(event: WheelEvent<HTMLDivElement>): void {
    stopFollowingCurrent();

    if (horizontal && event.deltaX === 0) {
      event.currentTarget.scrollLeft += event.deltaY;
    }

    if (event.deltaY < 0 || (horizontal && event.deltaX < 0)) {
      handleScrollUp();
    }
  }

  function handleTouchStart(event: TouchEvent<HTMLDivElement>): void {
    const touch = event.touches.item(0);
    previousTouchPositionRef.current = touch?.[touchPosition] ?? null;
    stopFollowingCurrent();
  }

  function handleTouchMove(event: TouchEvent<HTMLDivElement>): void {
    const touch = event.touches.item(0);
    const previousTouchPosition = previousTouchPositionRef.current;
    previousTouchPositionRef.current = touch?.[touchPosition] ?? null;

    if (
      touch !== null &&
      previousTouchPosition !== null &&
      touch[touchPosition] > previousTouchPosition
    ) {
      handleScrollUp();
    }
  }

  function handleScrollUp(): void {
    if (stepsRef.current !== null && stepsRef.current[scrollPosition] <= 8) {
      stopFollowingCurrent();
      void loadPreviousSteps();
    }
  }

  function handleTopOrnamentClick(): void {
    stopFollowingCurrent();

    const stepsElement = stepsRef.current;

    if (stepsElement !== null && stepsElement[scrollPosition] > 8) {
      stepsElement.scrollBy({ [axis]: -stepSize });
      return;
    }

    void loadPreviousSteps();
  }

  function handleBottomOrnamentClick(): void {
    stopFollowingCurrent();
    stepsRef.current?.scrollBy({ [axis]: stepSize });
  }

  function stopFollowingCurrent(): void {
    followCurrentRef.current = false;

    if (followFrameRef.current !== null) {
      cancelAnimationFrame(followFrameRef.current);
      followFrameRef.current = null;
    }

    const stepsElement = stepsRef.current;

    if (stepsElement !== null) {
      stepsElement.scrollTo({
        [axis]: stepsElement[scrollPosition],
        behavior: 'auto',
      });
    }
  }
}

function getQueueDimensions() {
  if (window.matchMedia(NARROW_MEDIA).matches) {
    return NARROW;
  }

  return window.matchMedia(COMPACT_MEDIA).matches ? MOBILE : DESKTOP;
}

function subscribeToWidth(onChange: () => void): () => void {
  const queries = [
    window.matchMedia(NARROW_MEDIA),
    window.matchMedia(COMPACT_MEDIA),
  ];

  for (const query of queries) {
    query.addEventListener('change', onChange);
  }

  return () => {
    for (const query of queries) {
      query.removeEventListener('change', onChange);
    }
  };
}
