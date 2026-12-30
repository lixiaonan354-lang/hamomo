// Short bursts (for instance, opening a sheet) do not change the image.
// Stay at a lower resolution until several seconds of good pacing have
// elapsed. An upgrade can wait until the current gesture has finished.
export class PixelBudget {
  private count = 0
  private late = 0
  private duration = 0
  private stable = 0
  private index = 0
  private readonly levels: number[]
  constructor(accelerated: boolean, immersive: boolean, phone: boolean) {
    this.levels = accelerated
      ? [3500000, 2640000, 1980000, 1480000, 1110000, 840000, 630000, 480000]
      : !immersive
        ? [510000, 394000]
        : phone
          ? [570000, 432000]
          : [865000, 657000, 510000]
  }
  get pixels() {
    return this.levels[this.index]!
  }
  sample(dt: number, canRestore: boolean) {
    if (dt > 0.023) this.late++
    this.duration += dt
    if (++this.count < 42) return false
    const previous = this.index
    if (this.late >= 7) {
      this.index = Math.min(this.index + 1, this.levels.length - 1)
      this.stable = 0
    } else if (this.index > 0) {
      // An occasional missed deadline should not erase several seconds
      // of good pacing. A borderline window slows down the upgrade.
      this.stable = Math.max(0, this.stable + (this.late <= 4 ? 1 : -0.5) * this.duration)
    }
    if (canRestore && this.stable >= 4 && this.late <= 4) {
      this.index--
      this.stable = 0
    }
    this.count = this.late = this.duration = 0
    return this.index !== previous
  }
}
