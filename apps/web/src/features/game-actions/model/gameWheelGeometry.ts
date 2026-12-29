import type { CSSProperties } from 'react';

interface WheelPoint {
  x: number;
  y: number;
}

interface SectorGeometry {
  buttonStyle: CSSProperties;
  contentStyle: CSSProperties;
}

const MAXIMUM_COIN_SIZE_PX = 92;

const MINIMUM_COIN_SIZE_PX = 54;

const HUB_INSET_PX = 8;

const ACTION_RING_WIDTH_PX = 100;

const CONTENT_INSET_PX = 43;

const LABEL_HALF_WIDTH_PX = 45;

const HORIZONTAL_CONTENT_MARGIN_PX = 8;

const THREE_SECTOR_LABEL_INSET_PX = 6;

const SECTOR_SAMPLE_STEP_DEGREES = 3;

export function getWheelDimensions(anchorWidth: number) {
  const coinSize = Math.max(
    MINIMUM_COIN_SIZE_PX,
    Math.min(anchorWidth, MAXIMUM_COIN_SIZE_PX)
  );
  const hubDiameter = coinSize + 2 * HUB_INSET_PX;
  const diameter = hubDiameter + 2 * ACTION_RING_WIDTH_PX;

  return { coinSize, diameter, hubDiameter };
}

export function getSectorGeometry(
  index: number,
  count: number,
  wheelRadius: number
): SectorGeometry {
  const sectorAngle = 360 / count;
  const startAngle = getSectorCenterAngle(index, count) - sectorAngle / 2;
  const sampleCount = Math.ceil(sectorAngle / SECTOR_SAMPLE_STEP_DEGREES);
  const points: WheelPoint[] = [{ x: wheelRadius, y: wheelRadius }];

  for (let sampleIndex = 0; sampleIndex <= sampleCount; sampleIndex += 1) {
    const angle = startAngle + (sectorAngle * sampleIndex) / sampleCount;
    points.push(getPoint(angle, wheelRadius));
  }

  const left = Math.min(...points.map((point) => point.x));
  const right = Math.max(...points.map((point) => point.x));
  const top = Math.min(...points.map((point) => point.y));
  const bottom = Math.max(...points.map((point) => point.y));
  const width = right - left;
  const height = bottom - top;
  const clipPoints = points.map((point) => {
    const x = ((point.x - left) / width) * 100;
    const y = ((point.y - top) / height) * 100;

    return `${x.toFixed(4)}% ${y.toFixed(4)}%`;
  });
  const contentPoint = getContentPoint(index, count, wheelRadius);

  return {
    buttonStyle: {
      clipPath: `polygon(${clipPoints.join(', ')})`,
      height,
      left,
      top,
      width,
    },
    contentStyle: {
      left: contentPoint.x - left,
      top: contentPoint.y - top,
    },
  };
}

function getContentPoint(
  index: number,
  count: number,
  wheelRadius: number
): WheelPoint {
  const contentRadius = wheelRadius - CONTENT_INSET_PX;
  const angle = getSectorCenterAngle(index, count);
  const horizontalMagnitude = Math.abs(Math.cos((angle * Math.PI) / 180));
  const maximumRadius =
    horizontalMagnitude === 0
      ? contentRadius
      : (wheelRadius - LABEL_HALF_WIDTH_PX - HORIZONTAL_CONTENT_MARGIN_PX) /
        horizontalMagnitude;
  const point = getPoint(
    angle,
    wheelRadius,
    Math.min(contentRadius, maximumRadius)
  );

  if (count === 3 && point.y < wheelRadius) {
    point.x += Math.sign(wheelRadius - point.x) * THREE_SECTOR_LABEL_INSET_PX;
  }

  return point;
}

export function getSectorCenterAngle(index: number, count: number): number {
  const sectorAngle = 360 / count;
  const firstCenterAngle = count % 2 === 0 ? -90 : -90 - sectorAngle / 2;

  return firstCenterAngle + index * sectorAngle;
}

export function getPoint(
  angle: number,
  wheelRadius: number,
  radius = wheelRadius
): WheelPoint {
  const radians = (angle * Math.PI) / 180;

  return {
    x: wheelRadius + radius * Math.cos(radians),
    y: wheelRadius + radius * Math.sin(radians),
  };
}

export function isIconFirst(index: number, count: number): boolean {
  if (count === 6) {
    return index % 2 === 1;
  }

  if (count === 3) {
    return index === 2;
  }

  return Math.sin((getSectorCenterAngle(index, count) * Math.PI) / 180) > 0;
}
