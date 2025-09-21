import React, { FC } from 'react';
import { TimelineAction, TimelineRow } from '../../interface/action';
import { CommonProp } from '../../interface/common_prop';
import { prefix } from '../../utils/deal_class_prefix';
import { parserPixelToTime } from '../../utils/deal_data';
import { DragLineData } from './drag_lines';
import { EditAction } from './edit_action';
import './edit_row.less';
import { RowDnd } from '../row_rnd/row_rnd';

export type EditRowProps = CommonProp & {
  areaRef: React.MutableRefObject<HTMLDivElement>;
  rowData?: TimelineRow;
  style?: React.CSSProperties;
  dragLineData: DragLineData;
  setEditorData: (params: TimelineRow[]) => void;
  /** 距离左侧滚动距离 */
  scrollLeft: number;
  /** 设置scroll left */
  deltaScrollLeft?: (scrollLeft: number) => void;
  rowIndex: number;
  onActionDrop?: (params: { action: TimelineAction; newRow: TimelineRow; start: number; }) => void | boolean;
  getRowByY: (y: number) => { row: TimelineRow; rowIndex: number; };
};

export const EditRow: FC<EditRowProps> = (props) => {
  const {
    rowData,
    style = {},
    onClickRow,
    onDoubleClickRow,
    onContextMenuRow,
    areaRef,
    scrollLeft,
    startLeft,
    scale,
    scaleWidth,
    onRowMoveStart,
    onRowMoving,
    onRowMoveEnd,
    rowIndex,
    editorData,
  } = props;

  const classNames = ['edit-row'];
  if (rowData?.selected) classNames.push('edit-row-selected');

  const handleTime = (e: React.MouseEvent<HTMLDivElement, MouseEvent>) => {
    if (!areaRef.current) return;
    const rect = areaRef.current.getBoundingClientRect();
    const position = e.clientX - rect.x;
    const left = position + scrollLeft;
    const time = parserPixelToTime(left, { startLeft, scale, scaleWidth });
    return time;
  };

  return (
    <RowDnd
      enableDragging={true}
      axis="y"
      onDragStart={() => {
        onRowMoveStart?.({ row: rowData });
      }}
      onDrag={({ top }) => {
        return onRowMoving?.({ row: rowData, dy: top });
      }}
      onDragEnd={({ top }) => {
        if (!top) return;
        const rowHeight = rowData.rowHeight || props.rowHeight;
        const toIndex = Math.min(editorData.length - 1, Math.max(0, rowIndex + Math.round(top / rowHeight)));
        if (onRowMoveEnd && toIndex !== rowIndex) {
          onRowMoveEnd({ row: rowData, fromIndex: rowIndex, toIndex: toIndex });
        }
      }}
    >
      <div
        className={`${prefix(...classNames)} ${(rowData?.classNames || []).join(' ')}`}
        style={style}
        onClick={(e) => {
          if (rowData && onClickRow) {
            const time = handleTime(e);
            onClickRow(e, { row: rowData, time: time });
          }
        }}
        onDoubleClick={(e) => {
          if (rowData && onDoubleClickRow) {
            const time = handleTime(e);
            onDoubleClickRow(e, { row: rowData, time: time });
          }
        }}
        onContextMenu={(e) => {
          if (rowData && onContextMenuRow) {
            const time = handleTime(e);
            onContextMenuRow(e, { row: rowData, time: time });
          }
        }}
      >
        {(rowData?.actions || []).map((action) => (
          <EditAction
            key={action.id}
            {...props}
            handleTime={handleTime}
            row={rowData}
            action={action}
          />
        ))}
      </div>
    </RowDnd>
  );
};
