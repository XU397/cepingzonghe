import { ACTIVITY_COLORS, ACTIVITY_SYMBOLS } from '../activityTheme';
import styles from './TimelineCanvas.module.css';
import wood from '../WoodTimeline.module.css';

const BLOCK_HEIGHT = 52;

/**
 * TimelineTaskBlock - SVG 任务条组件
 * 用于在时间轴画布上渲染单个任务条
 */
export function TimelineTaskBlock({ block, onPointerDown, isDragging = false, style = {} }) {
  const color = ACTIVITY_COLORS[ACTIVITY_SYMBOLS.indexOf(block.label)] ?? block.color;
  const handlePointerDown = e => {
    if (onPointerDown) {
      onPointerDown(e, block);
    }
  };

  return (
    <g
      transform={`translate(${block.x}, ${block.y})`}
      className={`${styles.blockGroup} ${!isDragging ? styles.draggable : ''}`}
      onPointerDown={handlePointerDown}
      style={style}
      data-demo-activity={block.id}
    >
      <foreignObject width={block.width} height={BLOCK_HEIGHT + 4}>
        <div
          xmlns="http://www.w3.org/1999/xhtml"
          className={wood.bar}
          data-item-id={block.id}
          style={{ '--activity-color': color }}
        >
          <span className={wood.number}>{ACTIVITY_SYMBOLS.indexOf(block.label) + 1}</span>
        </div>
      </foreignObject>
    </g>
  );
}

export default TimelineTaskBlock;
