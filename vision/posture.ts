import { Baseline, DistanceBaseline, DistanceState, FaceMeasurement } from '../shared/types';
import { distanceScale, median, scorePosture } from './math';
import { visionConfig as cfg } from './config';
// Blinks intentionally bypass this filter: smoothing their short closures loses events.
class ScalarFilter {
  private history: number[] = [];
  private value: number | null = null;
  private at = 0;
  update(value: number, now: number) {
    if (now - this.at > cfg.maxTrackingGapMs) this.reset();
    this.history.push(value);
    if (this.history.length > cfg.historyFrames) this.history.shift();
    const robust = median(this.history);
    const alpha = 1 - Math.exp(-Math.max(1, now - this.at) / cfg.smoothingMs);
    this.value = this.value === null ? robust : this.value + alpha * (robust - this.value);
    this.at = now;
    return this.value;
  }
  reset() {
    this.history = [];
    this.value = null;
    this.at = 0;
  }
}
export class PostureFilter {
  private filters = new Map<string, ScalarFilter>();
  private active = new Set<string>();
  private at = 0;
  private worldSpace: boolean | undefined;
  reset() {
    this.filters.clear();
    this.active.clear();
    this.at = 0;
    this.worldSpace = undefined;
  }
  update(raw: Baseline | null, base: Baseline | null, now: number) {
    if (!raw || !base) {
      this.reset();
      return { score: null, issues: [] as string[] };
    }
    if (now - this.at > cfg.maxTrackingGapMs) this.reset();
    // Never smooth world-space depth together with image-space fallback coordinates.
    if (this.worldSpace !== undefined && this.worldSpace !== !!raw.worldSpace) this.reset();
    this.worldSpace = !!raw.worldSpace;
    this.at = now;
    const current = { ...raw };
    for (const key of [
      'headOffset',
      'neckLength',
      'shoulderSlope',
      'tilt',
      'lean',
      'headPitch',
      'correctedDepth',
      'imageDepth',
      'shoulderYaw',
    ] as const) {
      if (raw[key] === undefined) {
        this.filters.delete(key);
        continue;
      }
      let filter = this.filters.get(key);
      if (!filter) {
        filter = new ScalarFilter();
        this.filters.set(key, filter);
      }
      current[key] = filter.update(raw[key]!, now);
    }
    const result = scorePosture(current, base, this.active);
    this.active = new Set(result.issues);
    return result;
  }
}
export class ProximityFilter {
  private filter = new ScalarFilter();
  private close = false;
  private last: number | null = null;
  reset() {
    this.filter.reset();
    this.close = false;
    this.last = null;
  }
  update(
    face: FaceMeasurement | null,
    base: DistanceBaseline | null,
    threshold: number,
    now: number,
  ): { ratio: number | null; state: DistanceState } {
    if (this.last !== null && (now - this.last > cfg.maxTrackingGapMs || now < this.last))
      this.reset();
    this.last = now;
    const raw = distanceScale(face, base);
    if (raw === null) {
      this.reset();
      return { ratio: null, state: 'unknown' };
    }
    const ratio = this.filter.update(raw, now);
    if (this.close) {
      if (ratio < threshold - cfg.distanceHysteresis) this.close = false;
    } else if (ratio >= threshold) this.close = true;
    return { ratio, state: this.close ? 'close' : 'comfortable' };
  }
}
export class Dwell {
  private since: number | null = null;
  private last: number | null = null;
  reset() {
    this.since = null;
    this.last = null;
  }
  observe(condition: boolean, now: number): number {
    if (!condition) {
      this.reset();
      return 0;
    }
    if (this.last !== null && (now - this.last > cfg.maxTrackingGapMs || now < this.last))
      this.reset();
    this.since ??= now;
    this.last = now;
    return now - this.since;
  }
}
