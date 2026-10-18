const originalRect = HTMLElement.prototype.getBoundingClientRect;

/** Give jsdom the same distinct physical targets as the browser's shared palette layout. */
export function installTimelineGeometry(vi) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
    const common = this.closest('[data-timeline-common-palette]');
    const board = this.matches('[data-timeline-board]')
      ? this
      : this.closest('[data-timeline-board]') ||
        this.querySelector(':scope > [data-timeline-board]');
    if (!common && !board) return originalRect.call(this);
    const top = common
      ? 0
      : board.dataset.timelineBoard === 'inst_solution_plan_one'
        ? 120
        : board.dataset.timelineBoard === 'inst_solution_plan_two'
          ? 330
          : 0;
    const left = Number.parseFloat(this.style.left) || 0;
    const y = top + (Number.parseFloat(this.style.top) || 0);
    const width = Number.parseFloat(this.style.width) || 1000;
    const height = common
      ? this.hasAttribute('data-timeline-item')
        ? 52
        : 64
      : Number.parseFloat(this.style.height) || Number.parseFloat(board.style.height);
    return {
      x: left,
      y,
      left,
      top: y,
      right: left + width,
      bottom: y + height,
      width,
      height,
      toJSON() {
        return this;
      },
    };
  });
}
