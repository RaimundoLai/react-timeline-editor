// src/components/row_rnd/row_rnd.tsx
import { Interactable } from '@interactjs/core/Interactable';
import { DragEvent, ResizeEvent } from '@interactjs/types/index';
import React, { ReactElement, useEffect, useImperativeHandle, useRef } from 'react';
import { DEFAULT_ADSORPTION_DISTANCE, DEFAULT_MOVE_GRID, DEFAULT_START_LEFT } from '../../interface/const';
import { useAutoScroll } from './hooks/useAutoScroll';
import { InteractComp } from './interactable';
import { Direction, RowRndApi, RowRndProps } from './row_rnd_interface';

export const RowDnd = React.forwardRef<RowRndApi, RowRndProps>(
  (
    {
      children,
      edges,
      left,
      width,
      start = DEFAULT_START_LEFT,
      grid = DEFAULT_MOVE_GRID,
      bounds = {
        left: Number.MIN_SAFE_INTEGER,
        right: Number.MAX_SAFE_INTEGER,
      },
      enableResizing = true,
      enableDragging = true,
      adsorptionDistance = DEFAULT_ADSORPTION_DISTANCE,
      adsorptionPositions = [],
      onResizeStart,
      onResize,
      onResizeEnd,
      onDragStart,
      onDragEnd,
      onDrag,
      parentRef,
      deltaScrollLeft,
      axis = 'x',
    },
    ref,
  ) => {
    const interactable = useRef<Interactable>();
    const deltaX = useRef(0);
    const isAdsorption = useRef(false);
    const { initAutoScroll, dealDragAutoScroll, dealResizeAutoScroll, stopAutoScroll } = useAutoScroll(parentRef);

    useEffect(() => {
      return () => {
        interactable.current && interactable.current.unset();
      };
    }, []);

    //#region [rgba(100,120,156,0.08)] 赋值相关api
    useImperativeHandle(ref, () => ({
      updateLeft: (newLeft) => handleUpdateLeft(newLeft || 0, false),
      updateWidth: (newWidth) => handleUpdateWidth(newWidth, false),
      getLeft: handleGetLeft,
      getWidth: handleGetWidth,
    }));
    useEffect(() => {
      const target = interactable.current.target as HTMLElement;
      handleUpdateWidth(typeof width === 'undefined' ? target.offsetWidth : width, false);
    }, [width]);
    useEffect(() => {
      handleUpdateLeft(left || 0, false);
    }, [left]);

    const handleUpdateLeft = (newLeft: number, reset = true) => {
      if (!interactable.current || !interactable.current.target) return;
      reset && (deltaX.current = 0);
      const target = interactable.current.target as HTMLElement;
      target.style.left = `${newLeft}px`;
      Object.assign(target.dataset, { left: newLeft });
    };
    const handleUpdateWidth = (newWidth: number, reset = true) => {
      if (!interactable.current || !interactable.current.target) return;
      reset && (deltaX.current = 0);
      const target = interactable.current.target as HTMLElement;
      target.style.width = `${newWidth}px`;
      Object.assign(target.dataset, { width: newWidth });
    };
    const handleGetLeft = () => {
      const target = interactable.current.target as HTMLElement;
      return parseFloat(target?.dataset?.left || '0');
    };
    const handleGetWidth = () => {
      const target = interactable.current.target as HTMLElement;
      return parseFloat(target?.dataset?.width || '0');
    };
    //#endregion

    //#region [rgba(188,188,120,0.05)] 回调api
    const handleMoveStart = (e: DragEvent) => {
      deltaX.current = 0;
      isAdsorption.current = false;
      initAutoScroll();
      onDragStart && onDragStart();
    };

    const moveHorizontally = (e: DragEvent) => {
      const target = e.target;
      if (deltaScrollLeft && parentRef?.current) {
        const result = dealDragAutoScroll(e, (delta) => {
          deltaScrollLeft(delta);
          const { left, width } = target.dataset;
          move({ preLeft: parseFloat(left), preWidth: parseFloat(width), scrollDelta: delta });
        });
        if (!result) return;
      }
      const { left, width } = target.dataset;
      deltaX.current += e.dx;
      move({ preLeft: parseFloat(left), preWidth: parseFloat(width) });
    };

    const move = (param: { preLeft: number; preWidth: number; scrollDelta?: number }) => {
      const { preLeft, preWidth, scrollDelta } = param;
      const distance = isAdsorption.current ? adsorptionDistance : grid;
      if (Math.abs(deltaX.current) >= distance) {
        const count = parseInt(String(deltaX.current / distance));
        let curLeft = preLeft + count * distance;
        // 控制吸附
        let adsorption = curLeft;
        let minDis = Number.MAX_SAFE_INTEGER;
        adsorptionPositions.forEach((item) => {
          const dis = Math.abs(item - curLeft);
          if (dis < adsorptionDistance && dis < minDis) adsorption = item;
          const dis2 = Math.abs(item - (curLeft + preWidth));
          if (dis2 < adsorptionDistance && dis2 < minDis) adsorption = item - preWidth;
        });

        if (adsorption !== curLeft) {
          // 采用吸附数据
          isAdsorption.current = true;
          curLeft = adsorption;
        } else {
          // 控制网格
          if ((curLeft - start) % grid !== 0) {
            curLeft = start + grid * Math.round((curLeft - start) / grid);
          }
          isAdsorption.current = false;
        }
        // 控制bounds
        deltaX.current %= distance;
        if (curLeft < bounds.left) curLeft = bounds.left;
        else if (curLeft + preWidth > bounds.right) curLeft = bounds.right - preWidth;

        if (onDrag) {
          const ret = onDrag({ lastLeft: preLeft, left: curLeft, lastWidth: preWidth, width: preWidth }, scrollDelta);
          if (ret === false) return;
        }
        handleUpdateLeft(curLeft, false);
      }
    };

    const moveFreely = (e: DragEvent) => {
      const target = e.target as HTMLElement;
      const x = (parseFloat(target.getAttribute('data-x')) || 0) + e.dx;
      const y = (parseFloat(target.getAttribute('data-y')) || 0) + e.dy;
      target.style.transform = `translate(${x}px, ${y}px)`;
      target.setAttribute('data-x', String(x));
      target.setAttribute('data-y', String(y));

      if (onDrag) {
        onDrag({
          left: x,
          top: y,
          width: handleGetWidth(),
          lastLeft: 0,
          lastWidth: 0,
        });
      }
    };

    const handleMoveStop = (e: DragEvent) => {
      stopAutoScroll();
      isAdsorption.current = false;
      const target = e.target as HTMLElement;
      const x = parseFloat(target.getAttribute('data-x')) || 0;
      const y = parseFloat(target.getAttribute('data-y')) || 0;

      target.style.transform = '';
      target.setAttribute('data-x', '0');
      target.setAttribute('data-y', '0');

      if (axis === 'x') {
        deltaX.current = x;
        const { left, width } = target.dataset;
        move({ preLeft: parseFloat(left), preWidth: parseFloat(width) });
        onDragEnd?.({ left: handleGetLeft(), width: handleGetWidth() });
      } else {
        const { left, width } = target.dataset;
        onDragEnd?.({ left: parseFloat(left) + x, width: parseFloat(width), top: y });
      }

      deltaX.current = 0;
    };

    const handleResizeStart = (e: ResizeEvent) => {
      deltaX.current = 0;
      isAdsorption.current = false;
      initAutoScroll();
      const dir: Direction = e.edges?.right ? 'right' : 'left';
      onResizeStart?.(dir);
    };

    const resize = (param: { preLeft: number; preWidth: number; dir: 'left' | 'right' }) => {
      const { dir, preWidth, preLeft } = param;
      const distance = isAdsorption.current ? adsorptionDistance : grid;
      if (dir === 'left') {
        // 拖动左侧
        if (Math.abs(deltaX.current) >= distance) {
          const count = parseInt(String(deltaX.current / distance));
          let curLeft = preLeft + count * distance;
          // 控制吸附
          let adsorption = curLeft;
          let minDis = Number.MAX_SAFE_INTEGER;
          adsorptionPositions.forEach((item) => {
            const dis = Math.abs(item - curLeft);
            if (dis < adsorptionDistance && dis < minDis) adsorption = item;
          });

          if (adsorption !== curLeft) {
            // 采用吸附数据
            isAdsorption.current = true;
            curLeft = adsorption;
          } else {
            // 控制grid网格
            if ((curLeft - start) % grid !== 0) {
              curLeft = start + grid * Math.round((curLeft - start) / grid);
            }
            isAdsorption.current = false;
          }
          deltaX.current %= distance;
          const tempRight = preLeft + preWidth;
          if (curLeft < bounds.left) curLeft = bounds.left;
          const curWidth = tempRight - curLeft;
          if (onResize?.('left', { lastLeft: preLeft, lastWidth: preWidth, left: curLeft, width: curWidth }) === false) return;
          handleUpdateLeft(curLeft, false);
          handleUpdateWidth(curWidth, false);
        }
      } else if (dir === 'right') {
        // 拖动右侧
        if (Math.abs(deltaX.current) >= distance) {
          const count = parseInt(String(deltaX.current / grid));
          let curWidth = preWidth + count * grid;
          // 控制吸附
          let adsorption = preLeft + curWidth;
          let minDis = Number.MAX_SAFE_INTEGER;
          adsorptionPositions.forEach((item) => {
            const dis = Math.abs(item - (preLeft + curWidth));
            if (dis < adsorptionDistance && dis < minDis) adsorption = item;
          });

          if (adsorption !== preLeft + curWidth) {
            // 采用吸附数据
            isAdsorption.current = true;
            curWidth = adsorption - preLeft;
          } else {
            // 控制grid网格
            let tempRight = preLeft + curWidth;
            if ((tempRight - start) % grid !== 0) {
              tempRight = start + grid * Math.round((tempRight - start) / grid);
              curWidth = tempRight - preLeft;
            }
            isAdsorption.current = false;
          }
          deltaX.current %= distance;
          if (preLeft + curWidth > bounds.right) curWidth = bounds.right - preLeft;
          if (onResize?.('right', { lastLeft: preLeft, lastWidth: preWidth, left: preLeft, width: curWidth }) === false) return;
          handleUpdateWidth(curWidth, false);
        }
      }
    };

    const handleResize = (e: ResizeEvent) => {
      const target = e.target;
      const dir = e.edges?.left ? 'left' : 'right';
      if (deltaScrollLeft && parentRef?.current) {
        const result = dealResizeAutoScroll(e, dir, (delta) => {
          deltaScrollLeft(delta);
          const { left, width } = target.dataset;
          deltaX.current += delta;
          resize({ preLeft: parseFloat(left), preWidth: parseFloat(width), dir });
        });
        if (!result) return;
      }
      const { left, width } = target.dataset;
      deltaX.current += dir === 'left' ? e.deltaRect.left : e.deltaRect.right;
      resize({ preLeft: parseFloat(left), preWidth: parseFloat(width), dir });
    };

    const handleResizeStop = (e: ResizeEvent) => {
      deltaX.current = 0;
      isAdsorption.current = false;
      stopAutoScroll();
      const target = e.target;
      const { left, width } = target.dataset;
      const dir: Direction = e.edges?.right ? 'right' : 'left';
      onResizeEnd?.(dir, { left: parseFloat(left), width: parseFloat(width) });
    };
    const originalStyle = (children as ReactElement).props.style || {};

    const positioningStyle = axis === 'x' || axis === 'xy'
      ? { left, width, position: 'absolute' }
      : {};

    const mergedStyle = { ...originalStyle, ...positioningStyle };

    const styledChild = React.cloneElement(children as ReactElement, {
      style: mergedStyle,
    });


    return (
      <InteractComp
        interactRef={interactable}
        draggable={enableDragging}
        resizable={enableResizing}
        draggableOptions={{
          onmove: axis === 'x' ? moveHorizontally : moveFreely,
          onstart: handleMoveStart,
          onend: handleMoveStop,
          cursorChecker: () => null,
        }}
        resizableOptions={{
          axis: 'x',
          invert: 'none',
          edges: { left: true, right: true, top: false, bottom: false, ...(edges || {}) },
          onmove: handleResize,
          onstart: handleResizeStart,
          onend: handleResizeStop,
        }}
      >
        {styledChild}
      </InteractComp>
    );
  },
);
