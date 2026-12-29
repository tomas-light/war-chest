import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getWheelDimensions } from './gameWheelGeometry';

interface Options {
  anchorElement: HTMLElement;
  initialWheel: 'coin' | 'maneuver';
  onClose(this: void): void;
}

const VIEWPORT_MARGIN_PX = 12;

export function useGameActionWheel(options: Options) {
  const { anchorElement, initialWheel, onClose } = options;

  const wheelRef = useRef<HTMLDivElement>(null);
  const previousManeuverWheelRef = useRef(false);
  const [isManeuverWheel, setManeuverWheel] = useState(
    initialWheel === 'maneuver'
  );
  const [position, setPosition] = useState(() =>
    getWheelPosition(anchorElement)
  );

  useLayoutEffect(() => {
    if (isManeuverWheel) {
      const moveButton = wheelRef.current?.querySelector<HTMLButtonElement>(
        '[data-action="move"]:enabled'
      );
      const hubButton =
        wheelRef.current?.querySelector<HTMLButtonElement>('[data-hub]');

      (moveButton ?? hubButton)?.focus();
    } else if (previousManeuverWheelRef.current) {
      wheelRef.current
        ?.querySelector<HTMLButtonElement>('[data-action="maneuver"]')
        ?.focus();
    }

    previousManeuverWheelRef.current = isManeuverWheel;
  }, [isManeuverWheel]);

  useLayoutEffect(() => {
    function updatePosition(): void {
      setPosition(getWheelPosition(anchorElement));
    }

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [anchorElement]);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent): void {
      const target = event.target;

      if (!(target instanceof Node)) {
        return;
      }

      if (
        wheelRef.current?.contains(target) === true ||
        anchorElement.contains(target)
      ) {
        return;
      }

      onClose();
    }

    function handleKeyDown(event: globalThis.KeyboardEvent): void {
      if (event.key === 'Escape') {
        if (isManeuverWheel && initialWheel === 'coin') {
          setManeuverWheel(false);
        } else {
          onClose();
        }
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [anchorElement, initialWheel, isManeuverWheel, onClose]);

  return { isManeuverWheel, position, setManeuverWheel, wheelRef };
}

function getWheelPosition(anchorElement: HTMLElement) {
  const anchorRect = anchorElement.getBoundingClientRect();
  const dimensions = getWheelDimensions(anchorRect.width);
  const { diameter } = dimensions;

  const preferredLeft = anchorRect.left + anchorRect.width / 2 - diameter / 2;
  const preferredTop = anchorRect.top + anchorRect.height / 2 - diameter / 2;
  const maximumLeft = window.innerWidth - diameter - VIEWPORT_MARGIN_PX;
  const maximumTop = window.innerHeight - diameter - VIEWPORT_MARGIN_PX;

  return {
    ...dimensions,
    left: Math.max(VIEWPORT_MARGIN_PX, Math.min(preferredLeft, maximumLeft)),
    top: Math.max(VIEWPORT_MARGIN_PX, Math.min(preferredTop, maximumTop)),
  };
}
