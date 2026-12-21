<?php

namespace Tests\Unit;

use App\Slideshow\SlideOrder;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Random\Engine\Mt19937;
use Random\Randomizer;

class SlideOrderTest extends TestCase
{
    /** Images per project in the original slideshow (13 projects, 28 images). */
    private const REAL_DISTRIBUTION = [2, 6, 3, 2, 3, 3, 2, 1, 1, 2, 1, 1, 1];

    public function test_it_returns_every_item_exactly_once(): void
    {
        $groups = $this->grouped(self::REAL_DISTRIBUTION);

        $result = $this->order(1)->arrange($groups);

        $expected = array_merge(...array_values($groups));
        sort($expected);
        $actual = $result;
        sort($actual);

        $this->assertSame($expected, $actual);
    }

    public function test_it_never_puts_two_images_of_a_project_side_by_side_with_the_real_distribution(): void
    {
        $groups = $this->grouped(self::REAL_DISTRIBUTION);

        for ($seed = 0; $seed < 500; $seed++) {
            $result = $this->order($seed)->arrange($groups);

            $this->assertSame(0, $this->repeats($result), "Adjacent repeat with seed {$seed}: ".implode(' ', $result));
        }
    }

    public function test_it_never_repeats_when_a_perfect_arrangement_exists(): void
    {
        $random = new Randomizer(new Mt19937(42));

        for ($i = 0; $i < 500; $i++) {
            $counts = array_map(fn () => $random->getInt(1, 6), range(1, $random->getInt(2, 10)));
            $total = array_sum($counts);

            // A loop without repeats exists iff no project has more than half the images.
            if (max($counts) > intdiv($total, 2)) {
                continue;
            }

            $result = $this->order($i)->arrange($this->grouped($counts));

            $this->assertSame(0, $this->repeats($result), 'Counts '.json_encode($counts).': '.implode(' ', $result));
        }
    }

    public function test_the_order_changes_between_requests(): void
    {
        $groups = $this->grouped(self::REAL_DISTRIBUTION);

        $this->assertNotSame(
            $this->order(1)->arrange($groups),
            $this->order(2)->arrange($groups),
        );
    }

    /**
     * @param  list<int>  $counts
     */
    #[DataProvider('impossibleDistributions')]
    public function test_it_keeps_every_item_and_minimises_repeats_when_they_cannot_be_avoided(array $counts, int $minimumRepeats): void
    {
        $result = $this->order(7)->arrange($this->grouped($counts));

        $this->assertCount(array_sum($counts), $result);
        $this->assertSame($minimumRepeats, $this->repeats($result));
    }

    public static function impossibleDistributions(): array
    {
        return [
            'single project' => [[4], 4],
            'one dominant project' => [[3, 1], 2],
            'two images of one project' => [[2], 2],
        ];
    }

    public function test_it_handles_trivial_inputs(): void
    {
        $this->assertSame([], $this->order(1)->arrange([]));
        $this->assertSame(['a-0'], $this->order(1)->arrange(['a' => ['a-0'], 'b' => []]));
    }

    private function order(int $seed): SlideOrder
    {
        return new SlideOrder(new Randomizer(new Mt19937($seed)));
    }

    /**
     * @param  list<int>  $counts
     * @return array<string, list<string>>
     */
    private function grouped(array $counts): array
    {
        $groups = [];
        foreach ($counts as $i => $count) {
            $groups["p{$i}"] = array_map(fn ($n) => "p{$i}-{$n}", range(0, $count - 1));
        }

        return $groups;
    }

    /**
     * Number of neighbouring items (looping from the last back to the first)
     * that belong to the same group.
     *
     * @param  list<string>  $items
     */
    private function repeats(array $items): int
    {
        $count = count($items);
        if ($count < 2) {
            return 0;
        }

        $group = fn (string $item) => strstr($item, '-', true);
        $repeats = 0;

        for ($i = 0; $i < $count; $i++) {
            if ($group($items[$i]) === $group($items[($i + 1) % $count])) {
                $repeats++;
            }
        }

        return $repeats;
    }
}
