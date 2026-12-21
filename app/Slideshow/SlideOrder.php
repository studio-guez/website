<?php

namespace App\Slideshow;

use Random\Randomizer;

/**
 * Shuffles grouped items (e.g. images grouped by project) so that two items of
 * the same group are never next to each other, including between the last and
 * the first item since the slideshow loops.
 *
 * Each step picks a random group (weighted by how many items it still has)
 * among the groups that keep the rest of the sequence solvable. When the input
 * cannot be arranged without repeats (e.g. a single project), it still returns
 * every item and only places repeats where they cannot be avoided.
 */
final class SlideOrder
{
    private Randomizer $randomizer;

    public function __construct(?Randomizer $randomizer = null)
    {
        $this->randomizer = $randomizer ?? new Randomizer;
    }

    /**
     * @template T
     *
     * @param  array<array-key, list<T>>  $groups  Items keyed by group (e.g. project id).
     * @return list<T>
     */
    public function arrange(array $groups): array
    {
        $queues = [];
        foreach ($groups as $key => $items) {
            if ($items !== []) {
                $queues[$key] = $this->randomizer->shuffleArray(array_values($items));
            }
        }

        $remaining = array_sum(array_map('count', $queues));
        $result = [];
        $first = null;
        $previous = null;

        while ($remaining > 0) {
            $key = $this->pick($queues, $remaining, $previous, $first);

            $result[] = array_shift($queues[$key]);
            $remaining--;

            if ($queues[$key] === []) {
                unset($queues[$key]);
            }

            $first ??= $key;
            $previous = $key;
        }

        return $result;
    }

    /**
     * @param  array<array-key, list<mixed>>  $queues
     */
    private function pick(array $queues, int $remaining, int|string|null $previous, int|string|null $first): int|string
    {
        $counts = array_map('count', $queues);

        $candidates = array_filter(
            $counts,
            fn (int $count, int|string $key) => $key !== $previous,
            ARRAY_FILTER_USE_BOTH,
        );

        // Only the previous group is left: a repeat is unavoidable.
        if ($candidates === []) {
            return array_key_first($counts);
        }

        $solvable = array_filter(
            $candidates,
            fn (int $count, int|string $key) => $this->isSolvable($counts, $key, $remaining, $first ?? $key),
            ARRAY_FILTER_USE_BOTH,
        );

        if ($solvable === []) {
            // No perfect arrangement exists: spread the largest group first so
            // repeats are pushed as late as possible.
            return array_search(max($candidates), $candidates, true);
        }

        return $this->weightedPick($solvable);
    }

    /**
     * Whether the items left after taking one from $picked can still be laid
     * out with no adjacent repeats, given that the next item must differ from
     * $picked and the very last item must differ from the $first group.
     *
     * @param  array<array-key, int>  $counts
     */
    private function isSolvable(array $counts, int|string $picked, int $remaining, int|string $first): bool
    {
        $counts[$picked]--;
        $left = $remaining - 1;

        foreach ($counts as $key => $count) {
            $blockedAtStart = $key === $picked;
            $blockedAtEnd = $key === $first;

            $maxSlots = match (true) {
                $blockedAtStart && $blockedAtEnd => intdiv($left - 1, 2),
                $blockedAtStart || $blockedAtEnd => intdiv($left, 2),
                default => intdiv($left + 1, 2),
            };

            if ($count > max($maxSlots, 0)) {
                return false;
            }
        }

        return true;
    }

    /**
     * @param  array<array-key, int>  $weights
     */
    private function weightedPick(array $weights): int|string
    {
        $target = $this->randomizer->getInt(1, array_sum($weights));

        foreach ($weights as $key => $weight) {
            $target -= $weight;
            if ($target <= 0) {
                return $key;
            }
        }

        return array_key_last($weights);
    }
}
