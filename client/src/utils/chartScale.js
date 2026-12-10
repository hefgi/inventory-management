// Round "nice" step multipliers for axis ticks. 7.5 and 1.5 are included so the
// top tick stays close to the data (bars fill most of the chart) while every
// tick is still a value people read at a glance (75M, 150M, 225M...).
const NICE_STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10]

/**
 * Build an axis from 0 to a round maximum that is >= the largest value.
 * Returns the max and the tick values from top to bottom, ready to render
 * in a column (empty when there is nothing to plot). `intervals` must match the number of grid gaps drawn behind
 * the bars.
 */
export function niceScale(maxValue, intervals = 4) {
  // No data (or all zeros): no ticks, so the chart shows an empty axis instead
  // of made-up fractional labels. max stays 1 so bar heights never divide by 0.
  if (!Number.isFinite(maxValue) || maxValue <= 0) {
    return { max: 1, ticks: [] }
  }
  const rawStep = maxValue / intervals
  const magnitude = 10 ** Math.floor(Math.log10(rawStep))
  const multiplier = NICE_STEPS.find(s => s * magnitude >= rawStep)
  const step = multiplier * magnitude
  const max = step * intervals
  const ticks = Array.from({ length: intervals + 1 }, (_, i) => step * (intervals - i))
  return { max, ticks }
}
