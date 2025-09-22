import { DragEvent, ResizeEvent } from '@interactjs/types/index';
import { useRef } from 'react';

const SCROLL_SPEED = 5;
const HOT_ZONE_SIZE = 40;

export function useAutoScroll(target: React.MutableRefObject<HTMLDivElement>) {
  const leftBoundRef = useRef(Number.MIN_SAFE_INTEGER);
  const rightBoundRef = useRef(Number.MAX_SAFE_INTEGER);
  const frame = useRef<number>();

  const initAutoScroll = () => {
    if (target?.current) {
      const { left, width } = target.current.getBoundingClientRect();
      leftBoundRef.current = left;
      rightBoundRef.current = left + width;
    }
  };

  const startAutoScrollLoop = (
    dir: number,
    deltaScroll?: (delta: number) => void
  ) => {
    cancelAnimationFrame(frame.current);
    const delta = dir * SCROLL_SPEED;

    const loop = () => {
      if (deltaScroll) {
        deltaScroll(delta);
      }
      frame.current = requestAnimationFrame(loop);
    };

    frame.current = requestAnimationFrame(loop);
  };

  const stopAutoScrollLoop = () => {
    cancelAnimationFrame(frame.current);
  };


  const dealDragAutoScroll = (e: DragEvent, deltaScroll?: (delta: number) => void) => {
    const leftBound = leftBoundRef.current;
    const rightBound = rightBoundRef.current;

    const isNearRightEdge = e.clientX > rightBound - HOT_ZONE_SIZE;
    const isNearLeftEdge = e.clientX < leftBound + HOT_ZONE_SIZE;

    if (isNearRightEdge) {
      startAutoScrollLoop(1, deltaScroll);
      return false;
    } else if (isNearLeftEdge) {
      startAutoScrollLoop(-1, deltaScroll);
      return false;
    } else {
      stopAutoScrollLoop();
    }

    return true;
  };

  const dealResizeAutoScroll = (e: ResizeEvent, dir: 'left' | 'right', deltaScroll?: (delta: number) => void) => {
    const isNearRightEdge = e.clientX > rightBoundRef.current - HOT_ZONE_SIZE;
    const isNearLeftEdge = e.clientX < leftBoundRef.current + HOT_ZONE_SIZE;


    if (isNearRightEdge) {
        startAutoScrollLoop(1, deltaScroll);
        return false;
    } else if (isNearLeftEdge) {
        startAutoScrollLoop(-1, deltaScroll);
        return false;
    } else {
        stopAutoScrollLoop();
    }
    return true;
  };

  const stopAutoScroll = () => {
    leftBoundRef.current = Number.MIN_SAFE_INTEGER;
    rightBoundRef.current = Number.MAX_SAFE_INTEGER;
    cancelAnimationFrame(frame.current);
  };

  return {
    initAutoScroll,
    dealDragAutoScroll,
    dealResizeAutoScroll,
    stopAutoScroll,
  };
}
