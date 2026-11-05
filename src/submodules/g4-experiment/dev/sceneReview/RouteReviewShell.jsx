import { useEffect, useMemo, useRef } from 'react';
import { AssessmentPageFrame } from '../../../../shared/ui/PageFrame';
import frameStyles from '../../styles/Frame.module.css';
import CampusMap3DCanvas from '../campus/CampusMap3DCanvas';
import { BACKGROUND } from '../scene02/scene02Assets';
import { REVIEW_COLUMNS, REVIEW_ROWS, REVIEW_ROUTE_EDGES } from './reviewRoutes';
import styles from './RouteReviewShell.module.css';

const CHIP_NEUTRAL = '点击表格路线，在地图上查看走法';
const chipViewing = label => `当前查看：${label}（不是最终选择）`;

function SchoolIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="M7 21 24 8l17 13M11 19v22h26V19M18 41V29h12v12M4 41h40M24 8V3m0 1h12l-3 4 3 4H24" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg viewBox="0 0 32 40" aria-hidden="true">
      <path d="M16 38S3 23.6 3 15.5a13 13 0 1 1 26 0C29 23.6 16 38 16 38Z" />
      <circle cx="16" cy="15" r="5" />
    </svg>
  );
}

function RotateLeftIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 12a8 8 0 1 0 2.34-5.66M4 3v4h4" />
    </svg>
  );
}

function RotateRightIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 12a8 8 0 1 1-2.34-5.66M20 3v4h-4" />
    </svg>
  );
}

function ResetIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 12a8 8 0 1 1-2.34-5.66M20 3v4h-4" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function MinusIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h14" />
    </svg>
  );
}

/**
 * 场景9/10/11 共用单页布局：顶部产品栏/标题，左列五行路线对照表（上）+地图（下），
 * 右列由调用方填充（对白、资料与作答区）。查看高亮只由表格行驱动，与答案无关。
 */
export default function RouteReviewShell({
  display,
  pageId,
  state,
  dispatch,
  children,
  embedded = false,
}) {
  const { viewRouteId, rotation, elevation, zoom } = state;
  const titleRef = useRef(null);

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);

  const traversal = useMemo(() => ({
    currentId: 'gate',
    path: ['gate'],
    edgeKeys: viewRouteId ? REVIEW_ROUTE_EDGES[viewRouteId] : [],
  }), [viewRouteId]);

  // 地图节点在三页只作对照观察，点击不产生状态，也不改写作答。
  const handleMapNodeClick = () => {};

  const viewingRow = REVIEW_ROWS.find(row => row.id === viewRouteId) ?? null;

  const shellContent = (
      <div className={styles.scene}>
        <div className={styles.stage} style={{ backgroundImage: `url(${BACKGROUND})` }}>
          <header className={styles.themeBar}>
            <div className={styles.themeTitle}><SchoolIcon /><span>{display.productTitle}</span></div>
            <span className={styles.themeDivider} aria-hidden="true" />
            <div className={styles.themeLocation}><PinIcon /><span>{display.location}</span></div>
          </header>

          <div className={styles.headRow}>
            <div className={styles.headingInline}>
              <span className={styles.sceneBadge}>{display.sceneLabel}</span>
              <h1 className={styles.title} tabIndex={-1} ref={titleRef}>{display.title}</h1>
            </div>
            {display.intro && <p className={styles.intro}>{display.intro}</p>}
          </div>

          <div className={`${styles.content} ${display.intro ? styles.contentWithIntro : ''}`}>
            <section className={styles.leftCol} aria-label="路线对照与校园地图">
              <div className={styles.tableCard}>
                <table className={styles.routeTable} data-review-table>
                  <thead>
                    <tr>
                      {REVIEW_COLUMNS.map(column => <th key={column} scope="col">{column}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {REVIEW_ROWS.map(row => {
                      const isViewing = viewRouteId === row.id;
                      return (
                        <tr
                          key={row.id}
                          className={`${styles.routeRow} ${isViewing ? styles.routeRowViewing : ''}`}
                          onClick={() => dispatch({ type: 'VIEW_ROUTE', routeId: row.id })}
                          data-review-row={row.id}
                          data-review-viewing={isViewing ? 'true' : 'false'}
                        >
                          <th scope="row">
                            <button
                              type="button"
                              className={styles.routeNameButton}
                              onClick={() => dispatch({ type: 'VIEW_ROUTE', routeId: row.id })}
                              aria-pressed={isViewing}
                              data-review-route-name={row.id}
                            >
                              {row.label}
                              {isViewing && <span className={styles.viewingBadge}>查看中</span>}
                            </button>
                          </th>
                          <td className={styles.pathCell} data-cell="path">{row.pathText}</td>
                          <td data-cell="distance">{row.distance}</td>
                          <td data-cell="time">{row.time}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className={styles.mapWrap}>
                <span className={`${styles.mapChip} ${viewingRow ? styles.mapChipViewing : ''}`} data-review-map-chip>
                  {viewingRow ? chipViewing(viewingRow.label) : CHIP_NEUTRAL}
                </span>
                <CampusMap3DCanvas
                  traversal={traversal}
                  movement={null}
                  rotationRequest={rotation}
                  elevation={elevation}
                  onElevationChange={nextElevation => dispatch({ type: 'SYNC_ELEVATION', elevation: nextElevation })}
                  onVisit={handleMapNodeClick}
                  freeNavigation
                  zoomRatio={zoom}
                />
                <div className={styles.mapControls}>
                  <button type="button" className={styles.mapControl} onClick={() => dispatch({ type: 'CAMERA_ROTATE', direction: -1 })} data-review-rotate-left>
                    <RotateLeftIcon />
                    <span>左旋转</span>
                  </button>
                  <button type="button" className={styles.mapControl} onClick={() => dispatch({ type: 'CAMERA_ROTATE', direction: 1 })} data-review-rotate-right>
                    <RotateRightIcon />
                    <span>右旋转</span>
                  </button>
                  <button type="button" className={styles.mapControl} onClick={() => dispatch({ type: 'CAMERA_RESET' })} data-review-reset-view>
                    <ResetIcon />
                    <span>重置</span>
                  </button>
                  <span className={styles.zoomGroup}>
                    <button type="button" className={styles.zoomButton} onClick={() => dispatch({ type: 'CAMERA_ZOOM', delta: -0.15 })} aria-label="缩小地图" data-review-zoom-out>
                      <MinusIcon />
                    </button>
                    <span className={styles.zoomDivider} aria-hidden="true" />
                    <button type="button" className={styles.zoomButton} onClick={() => dispatch({ type: 'CAMERA_ZOOM', delta: 0.15 })} aria-label="放大地图" data-review-zoom-in>
                      <PlusIcon />
                    </button>
                  </span>
                </div>
              </div>
            </section>

            <section className={styles.sideCol} aria-label={display.sideAria}>
              {children}
            </section>
          </div>
        </div>
      </div>
  );

  if (embedded) {
    return shellContent;
  }

  return (
    <AssessmentPageFrame
      className={frameStyles.frame}
      bodyClassName={styles.frameBody}
      navigationMode="hidden"
      showNavigation={false}
      showTimer={false}
      hideNextButton
      autoRecordLifecycle={false}
      showErrorTray={false}
      pageId={pageId}
    >
      {shellContent}
    </AssessmentPageFrame>
  );
}
