import { forwardRef } from 'react';
import { TimelineTaskBlock } from './TimelineTaskBlock';
import { VirtualCursor } from './VirtualCursor';
import styles from './TimelineCanvas.module.css';
import wood from '../WoodTimeline.module.css';

const BLOCK_HEIGHT = 52;

export const TimelineCanvas = forwardRef(function TimelineCanvas(
  {
    width,
    height,
    initialBlocks,
    placedBlocks = [],
    draggingBlock = null,
    cursor = null,
    solutionZones = [],
    children,
    svgProps = {},
    onBlockPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerLeave,
    disabled = false,
  },
  ref
) {
  return (
    <svg
      ref={ref}
      className={wood.svgCanvas}
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerLeave}
      {...svgProps}
    >
      <title>任务条拖放区域</title>
      {initialBlocks.length > 0 && (
        <rect x="20" y="0" width={width - 40} height="76" rx="10" className={wood.svgPalette} />
      )}

      {solutionZones.map((zone, idx) => (
        <SolutionZone
          key={zone.key || idx}
          zone={zone}
          canvasWidth={width}
          blockHeight={BLOCK_HEIGHT}
        />
      ))}

      {initialBlocks.map(block => (
        <TimelineTaskBlock
          key={`source-${block.id}`}
          block={block}
          onPointerDown={disabled ? undefined : onBlockPointerDown}
          isDragging={false}
        />
      ))}

      {placedBlocks.map(block => (
        <TimelineTaskBlock
          key={block.cloneId ?? `demo-${block.id}`}
          block={block}
          onPointerDown={
            disabled ? undefined : e => onBlockPointerDown?.(e, block, true, block.cloneId)
          }
          isDragging={false}
        />
      ))}

      {draggingBlock && !draggingBlock.isPlaced && (
        <TimelineTaskBlock
          block={draggingBlock}
          isDragging={true}
          style={{ pointerEvents: 'none', opacity: 0.8 }}
        />
      )}

      {cursor?.visible && <VirtualCursor x={cursor.x} y={cursor.y} grabbing={cursor.grabbing} />}

      {children}
    </svg>
  );
});

function SolutionZone({ zone, canvasWidth, blockHeight }) {
  const { key, mainY, subY, label, showTimeInput, timeInputProps } = zone;
  const threshold = 4;

  return (
    <g key={key}>
      {[mainY, subY].map(y => (
        <rect
          key={y}
          x="20"
          y={y - threshold}
          width={canvasWidth - 40}
          height={blockHeight + threshold * 2}
          rx="8"
          className={wood.svgTray}
        />
      ))}
      <text x="28" y={mainY - threshold - 8} className={styles.zoneLabel}>
        {label}
      </text>
      {showTimeInput && timeInputProps && (
        <foreignObject x={canvasWidth - 260} y={subY + 8} width="240" height="44">
          <div xmlns="http://www.w3.org/1999/xhtml" className={wood.timeInputWrap}>
            <label htmlFor={`time-input-${key}`}>总用时：</label>
            <input
              id={`time-input-${key}`}
              type="text"
              inputMode="numeric"
              value={timeInputProps.value}
              onChange={timeInputProps.onChange}
              className={wood.timeInput}
              readOnly={timeInputProps.readOnly}
            />
            <span>分钟</span>
          </div>
        </foreignObject>
      )}
    </g>
  );
}

export default TimelineCanvas;
