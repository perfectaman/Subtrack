import type { Projection } from './budget';
import type { Simulation } from './commitments';

const isNegative = ({ lowest }: Projection) => lowest !== null && Number(lowest.amount) < 0;

/** Ce que la simulation change, au-delà des totaux. */
export function effectsOf({ before, after }: Pick<Simulation, 'before' | 'after'>) {
  return {
    overdraft: isNegative(after) ? after.lowest : null,
    alreadyOverdrawn: isNegative(before) ? before.lowest : null,
    newDeficits: after.months
      .filter(({ net }, index) => Number(net) < 0 && Number(before.months[index]?.net) >= 0)
      .map(({ month }) => month),
  };
}
