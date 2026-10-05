import type { CSSProperties } from 'react';

interface WheelPoint {
  x: number;
  y: number;
}

interface SectorGeometry {
  buttonStyle: CSSProperties;
  contentStyle: CSSProperties;
}

export const WHEEL_SIZE_PX = 270;

export const WHEEL_RADIUS_PX = WHEEL_SIZE_PX / 2;

export const HUB_RADIUS_PX = 35;

const CONTENT_RADIUS_PX = 92;

const LABEL_HALF_WIDTH_PX = 45;

const HORIZONTAL_CONTENT_MARGIN_PX = 8;

const SECTOR_SAMPLE_STEP_DEGREES = 3;

export function getSectorGeometry(
  index: number,
  count: number
): SectorGeometry {
  const sectorAngle = 360 / count;
  const startAngle = getSectorCenterAngle(index, count) - sectorAngle / 2;
  const sampleCount = Math.ceil(sectorAngle / SECTOR_SAMPLE_STEP_DEGREES);
  const points: WheelPoint[] = [{ x: WHEEL_RADIUS_PX, y: WHEEL_RADIUS_PX }];

  for (let sampleIndex = 0; sampleIndex <= sampleCount; sampleIndex += 1) {
    const angle = startAngle + (sectorAngle * sampleIndex) / sampleCount;
    points.push(getPoint(angle, WHEEL_RADIUS_PX));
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
  const contentPoint = getContentPoint(index, count);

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

function getContentPoint(index: number, count: number): WheelPoint {
  const angle = getSectorCenterAngle(index, count);
  const horizontalMagnitude = Math.abs(Math.cos((angle * Math.PI) / 180));
  const maximumRadius =
    horizontalMagnitude === 0
      ? CONTENT_RADIUS_PX
      : (WHEEL_RADIUS_PX - LABEL_HALF_WIDTH_PX - HORIZONTAL_CONTENT_MARGIN_PX) /
        horizontalMagnitude;
  const point = getPoint(angle, Math.min(CONTENT_RADIUS_PX, maximumRadius));

  return point;
}

export function getSectorCenterAngle(index: number, count: number): number {
  const sectorAngle = 360 / count;
  const firstCenterAngle = count % 2 === 0 ? -90 : -90 - sectorAngle / 2;

  return firstCenterAngle + index * sectorAngle;
}

export function getPoint(angle: number, radius: number): WheelPoint {
  const radians = (angle * Math.PI) / 180;

  return {
    x: WHEEL_RADIUS_PX + radius * Math.cos(radians),
    y: WHEEL_RADIUS_PX + radius * Math.sin(radians),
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
