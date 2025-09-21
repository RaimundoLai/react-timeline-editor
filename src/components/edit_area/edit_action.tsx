// src/components/edit_area/edit_action.tsx
import React, { FC, useLayoutEffect, useRef, useState } from 'react';
import { TimelineAction, TimelineRow } from '../../interface/action';
import { CommonProp } from '../../interface/common_prop';
import { DEFAULT_ADSORPTION_DISTANCE, DEFAULT_MOVE_GRID } from '../../interface/const';
import { prefix } from '../../utils/deal_class_prefix';
import { getScaleCountByPixel, parserPixelToTime, parserTimeToPixel, parserTimeToTransform, parserTransformToTime } from '../../utils/deal_data';
import { RowDnd } from '../row_rnd/row_rnd';
import { RndDragCallback, RndDragEndCallback, RndDragStartCallback, RndResizeCallback, RndResizeEndCallback, RndResizeStartCallback, RowRndApi } from '../row_rnd/row_rnd_interface';
import { DragLineData } from './drag_lines';
import './edit_action.less';

export type EditActionProps = CommonProp & {
  row: TimelineRow;
  action: TimelineAction;
  dragLineData: DragLineData;
  setEditorData: (params: TimelineRow[]) => void;
  handleTime: (e: React.MouseEvent<HTMLDivElement, MouseEvent>) => number;
  areaRef: React.MutableRefObject<HTMLDivElement>;
  /** 设置scroll left */
  deltaScrollLeft?: (delta: number) => void;
  getRowByY: (y: number) => { row: TimelineRow; rowIndex: number; };
};

export const EditAction: FC<EditActionProps> = ({
  editorData,
  row,
  action,
  effects,
  rowHeight,
  scale,
  scaleWidth,
  scaleSplitCount,
  startLeft,
  gridSnap,
  disableDrag,
  scaleCount,
  maxScaleCount,
  setScaleCount,
  onActionMoveStart,
  onActionMoving,
  onActionMoveEnd,
  onActionResizeStart,
  onActionResizeEnd,
  onActionResizing,
  dragLineData,
  setEditorData,
  onClickAction,
  onClickActionOnly,
  onDoubleClickAction,
  onContextMenuAction,
  getActionRender,
  handleTime,
  areaRef,
  deltaScrollLeft,
  getRowByY,
  onActionDrop,
}) => {
  const rowRnd = useRef<RowRndApi>();
  const isDragWhenClick = useRef(false);
  const dragStartRowIndex = useRef(0);
  const [ghost, setGhost] = useState<{ isDragging: boolean; left: number; top: number; width: number } | null>(null);
  const { id, maxEnd, minStart, end, start, selected, flexible = true, movable = true, effectId } = action;

  // 获取最大/最小 像素范围
  const leftLimit = parserTimeToPixel(minStart || 0, {
    startLeft,
    scale,
    scaleWidth,
  });
  const rightLimit = Math.min(
    maxScaleCount * scaleWidth + startLeft, // 根据maxScaleCount限制移动范围
    parserTimeToPixel(maxEnd || Number.MAX_VALUE, {
      startLeft,
      scale,
      scaleWidth,
    }),
  );

  // 初始化动作坐标数据
  const [transform, setTransform] = useState(() => {
    return parserTimeToTransform({ start, end }, { startLeft, scale, scaleWidth });
  });

  useLayoutEffect(() => {
    setTransform(parserTimeToTransform({ start, end }, { startLeft, scale, scaleWidth }));
  }, [end, start, startLeft, scaleWidth, scale]);

  // 配置拖拽网格对其属性
  const gridSize = scaleWidth / scaleSplitCount;

  // 动作的名称
  const classNames = ['action'];
  if (movable) classNames.push('action-movable');
  if (selected) classNames.push('action-selected');
  if (flexible) classNames.push('action-flexible');
  if (effects[effectId]) classNames.push(`action-effect-${effectId}`);

  /** 计算scale count */
  const handleScaleCount = (left: number, width: number) => {
    const curScaleCount = getScaleCountByPixel(left + width, {
      startLeft,
      scaleCount,
      scaleWidth,
    });
    if (curScaleCount !== scaleCount) setScaleCount(curScaleCount);
  };

  //#region [rgba(100,120,156,0.08)] 回调
  const handleDragStart: RndDragStartCallback = () => {
    isDragWhenClick.current = true;
    dragStartRowIndex.current = editorData.findIndex(r => r.id === row.id);
    setGhost({ isDragging: true, ...transform, top: 0 });
    onActionMoveStart?.({ action, row });
  };

  const handleDrag: RndDragCallback = ({ left, top }) => {
    if (!ghost) return;
    setGhost(prev => ({ ...prev, left, top }));

    const { row: hoveredRow } = getRowByY((dragStartRowIndex.current * rowHeight) + top);

    if (onActionMoving) {
      const newStart = parserPixelToTime(left, { scaleWidth, scale, startLeft });
      const actionDuration = action.end - action.start;
      onActionMoving({ action, row, start: newStart, end: newStart + actionDuration });
    }
  };

  const handleDragEnd: RndDragEndCallback = ({ left, top }) => {
    setGhost(null);

    const { row: newRow } = getRowByY((dragStartRowIndex.current * rowHeight) + top);
    const newStart = parserPixelToTime(left, { startLeft, scale, scaleWidth });

    if (newRow.id === row.id) {
      if (onActionMoveEnd) {
        const width = transform.width;
        const newEnd = parserPixelToTime(left + width, { startLeft, scale, scaleWidth });
        onActionMoveEnd({ action, row, start: newStart, end: newEnd });
      }
    } else {
      onActionDrop?.({ action, newRow, start: newStart });
    }
    handleScaleCount(left, transform.width);
  };

  const handleResizeStart: RndResizeStartCallback = (dir) => {
    onActionResizeStart?.({ action, row, dir });
  };

  const handleResizing: RndResizeCallback = (dir, { left, width }) => {
    isDragWhenClick.current = true;
    const { start: newStart, end: newEnd } = parserTransformToTime({ left, width }, { scaleWidth, scale, startLeft });
    if (onActionResizing?.({ action, row, start: newStart, end: newEnd, dir }) === false) return false;
    setTransform({ left, width });
    handleScaleCount(left, width);
  };

  const handleResizeEnd: RndResizeEndCallback = (dir, { left, width }) => {
    const { start: newStart, end: newEnd } = parserTransformToTime({ left, width }, { scaleWidth, scale, startLeft });
    onActionResizeEnd?.({ action, row, start: newStart, end: newEnd, dir });
  };

  const nowAction = { ...action, ...parserTransformToTime({ left: transform.left, width: transform.width }, { startLeft, scaleWidth, scale }) };
  const nowRow: TimelineRow = { ...row, actions: [...row.actions.map(a => a.id === action.id ? nowAction : a)] };

  return (
    <>
      <RowDnd
        ref={rowRnd}
        parentRef={areaRef}
        start={startLeft}
        left={transform.left}
        width={transform.width}
        grid={(gridSnap && gridSize) || DEFAULT_MOVE_GRID}
        adsorptionDistance={gridSnap ? Math.max(gridSize / 2, DEFAULT_ADSORPTION_DISTANCE) : DEFAULT_ADSORPTION_DISTANCE}
        adsorptionPositions={dragLineData.assistPositions}
        bounds={{ left: leftLimit, right: rightLimit }}
        edges={{ left: !disableDrag && flexible, right: !disableDrag && flexible }}
        enableDragging={!disableDrag && movable}
        enableResizing={!disableDrag && flexible}
        onDragStart={handleDragStart}
        onDrag={handleDrag}
        onDragEnd={handleDragEnd}
        onResizeStart={handleResizeStart}
        onResize={handleResizing}
        onResizeEnd={handleResizeEnd}
        deltaScrollLeft={deltaScrollLeft}
        axis="xy"
      >
        <div
          onMouseDown={() => { isDragWhenClick.current = false; }}
          onClick={(e) => {
            if (!isDragWhenClick.current) {
              const time = handleTime(e);
              onClickAction?.(e, { row, action, time });
              onClickActionOnly?.(e, { row, action, time });
            }
          }}
          onDoubleClick={(e) => onDoubleClickAction?.(e, { row, action, time: handleTime(e) })}
          onContextMenu={(e) => onContextMenuAction?.(e, { row, action, time: handleTime(e) })}
          className={prefix(...classNames)}
          style={{ height: rowHeight, opacity: ghost?.isDragging ? 0.3 : 1 }}
        >
          {getActionRender?.(nowAction, nowRow)}
          {flexible && <div className={prefix('action-left-stretch')} />}
          {flexible && <div className={prefix('action-right-stretch')} />}
        </div>
      </RowDnd>
      {ghost?.isDragging && (
        <div style={{
          position: 'absolute',
          left: 0,
          top: 0,
          transform: `translate(${ghost.left}px, ${ghost.top}px)`,
          width: ghost.width,
          height: rowHeight,
          zIndex: 99,
          pointerEvents: 'none',
        }}>
          <div className={prefix(...classNames)} style={{ height: rowHeight }}>
            {getActionRender?.(nowAction, row)}
            {flexible && <div className={prefix('action-left-stretch')} />}
            {flexible && <div className={prefix('action-right-stretch')} />}
          </div>
        </div>
      )}
    </>
  );
};
