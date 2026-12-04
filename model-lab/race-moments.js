/* HORSEDAYS_MOMENTS_V11: own-horse tracking and one-time winning-jockey celebration.
 * No changes to race physics, race order, camera director, or save data.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HorseDaysRaceMoments = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  class Moments {
    constructor(random = Math.random) {
      this.random = random;
      this.ownerNumber = 0;
      this.firstWinnerNumber = 0;
      this.firstFinishAt = -1;
      this.winnerCelebrates = false;
      this.lastTime = -1;
    }
    reset() {
      this.ownerNumber = 0;
      this.firstWinnerNumber = 0;
      this.firstFinishAt = -1;
      this.winnerCelebrates = false;
      this.lastTime = -1;
    }
    update(time, rows, frame) {
      if (!frame || !rows || !rows.length) return;
      if (this.lastTime >= 0 && time < this.lastTime - 0.35) this.reset();
      this.lastTime = time;
      // The Unity race engine places the player's entered horse at runner index zero.
      // The draw order, rank, and barrier number can all change, so never assume horse number 1.
      const self = frame.runners && frame.runners.find(r => r.index === 0);
      this.ownerNumber = self ? self.number : 0;
      if (!this.firstWinnerNumber) {
        const winner = rows.find(r => r.finished && r.rank === 1) || rows.find(r => r.finished);
        if (winner) {
          this.firstWinnerNumber = winner.number;
          this.firstFinishAt = time;
          this.winnerCelebrates = this.random() < 0.38;
        }
      }
    }
    pose(number, time) {
      if (!this.winnerCelebrates || number !== this.firstWinnerNumber || this.firstFinishAt < 0) return 0;
      const dt = time - this.firstFinishAt;
      if (dt < 0 || dt >= 3.3) return 0;
      const up = clamp(dt / 0.33, 0, 1);
      const down = clamp((3.3 - dt) / 0.55, 0, 1);
      return up * up * (3 - 2 * up) * down * down * (3 - 2 * down);
    }
    drawOwner(ctx, rows, vp, rect, project) {
      if (!this.ownerNumber) return;
      const horse = rows.find(r => r.number === this.ownerNumber);
      if (!horse || horse.fallen) return;
      const q = project(vp, [horse.x, 2.95, horse.z], rect.width, rect.height);
      if (!Number.isFinite(q.x) || !Number.isFinite(q.y) || q.depth <= 0) return;
      const w = rect.width, h = rect.height;
      // A small pin identifies the owned runner; horse names and ranks already
      // have their own commentary and position displays. Never pin an offscreen
      // horse to the edge, where it would appear to mark a different runner.
      if (q.x < 12 || q.x > w - 12 || q.y < 20 || q.y > h - 8) return;
      ctx.save();
      ctx.fillStyle = 'rgba(247,223,155,.88)';
      ctx.strokeStyle = 'rgba(20,37,28,.75)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(q.x - 4, q.y - 10);
      ctx.lineTo(q.x + 4, q.y - 10);
      ctx.lineTo(q.x, q.y - 4);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();

    }
  }
  return {Moments};
});

