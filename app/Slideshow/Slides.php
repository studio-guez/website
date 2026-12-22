<?php

namespace App\Slideshow;

use Illuminate\Support\Collection;
use Statamic\Contracts\Assets\Asset;
use Statamic\Contracts\Entries\Entry;
use Statamic\Facades\Entry as EntryFacade;
use Statamic\Facades\Image;

/**
 * Builds the homepage slideshow from the gallery images of published projects.
 *
 * Bound as a scoped (per-request) singleton so the random order is computed
 * once and shared by every template that needs it (the slideshow itself and
 * the LCP preload in the <head>).
 */
class Slides
{
    /** Glide preset widths, see config/statamic/assets.php. */
    private const WIDTHS = [640, 828, 1280, 1920, 2560, 3840];

    /** Width used for the plain `src` fallback. */
    private const FALLBACK_WIDTH = 1920;

    /** Slides whose image loads immediately; the others wait for window.load. */
    private const EAGER_SLIDES = 2;

    /** Breakpoints and spacing of resources/css/site.css. */
    private const TABLET_MAX = '56.99rem';

    private const PHONE_MAX = '39.99rem';

    private const TABLET_MARGINS = '3rem';

    private const PHONE_MARGINS = '1.375rem';

    /** --portrait-inset, above and below portrait images on desktop. */
    private const PORTRAIT_INSETS = '11.625rem';

    /** @var list<array<string, mixed>>|null */
    private ?array $slides = null;

    public function __construct(private SlideOrder $order, private LogoTone $logoTone) {}

    /**
     * @return list<array<string, mixed>>
     */
    public function all(): array
    {
        return $this->slides ??= $this->build();
    }

    public function first(): ?array
    {
        return $this->all()[0] ?? null;
    }

    /**
     * A stable image to represent the site (social sharing fallback): the
     * first image of the most recent published project.
     */
    public function cover(): ?Asset
    {
        return $this->projects()
            ->map(fn (Entry $project) => $this->images($project)->first())
            ->filter()
            ->first();
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function build(): array
    {
        $groups = $this->projects()
            ->mapWithKeys(fn (Entry $project) => [
                $project->id() => $this->images($project)
                    ->map(fn (Asset $image) => ['image' => $image, 'slide' => $this->slide($project, $image)])
                    ->values()
                    ->all(),
            ])
            ->all();

        return collect($this->order->arrange($groups))
            ->map(fn (array $item, int $position) => $item['slide'] + [
                'eager' => $position < self::EAGER_SLIDES,
                'priority' => $position === 0,
                // Only the first image is seen behind the intro.
                'intro_classes' => $position === 0 ? $this->introClasses($item['image']) : '',
            ])
            ->all();
    }

    /**
     * html classes giving the intro the colours the header logo will have over
     * this image: `intro-dark-wide` / `intro-dark-narrow` when it will be white.
     */
    private function introClasses(Asset $image): string
    {
        return collect($this->logoTone->for($image))
            ->filter(fn (string $tone) => $tone === 'dark')
            ->keys()
            ->map(fn (string $layout) => "intro-dark-{$layout}")
            ->implode(' ');
    }

    /**
     * @return Collection<int, Entry>
     */
    private function projects(): Collection
    {
        return EntryFacade::query()
            ->where('collection', 'projects')
            ->whereStatus('published')
            ->orderBy('date', 'desc')
            ->get();
    }

    /**
     * @return Collection<int, Asset>
     */
    private function images(Entry $project): Collection
    {
        $gallery = $project->augmentedValue('gallery')->value();

        return collect($gallery instanceof Collection ? $gallery : $gallery?->get() ?? [])
            ->filter(fn ($asset) => $asset instanceof Asset && $asset->isImage() && $asset->width() && $asset->height())
            ->values();
    }

    /**
     * @return array<string, mixed>
     */
    private function slide(Entry $project, Asset $image): array
    {
        $width = (int) $image->width();
        $height = (int) $image->height();
        $ratio = round($width / $height, 4);
        $orientation = $width >= $height ? 'landscape' : 'portrait';

        $caption = collect([$project->get('title'), $project->get('discipline')])
            ->filter()
            ->implode(' – ');

        return [
            'caption' => $caption,
            'alt' => $image->get('alt') ?: $caption,
            'width' => $width,
            'height' => $height,
            'orientation' => $orientation,
            'src' => $this->url($image, $this->presetFor(self::FALLBACK_WIDTH, $width).'_jpg'),
            'srcset_webp' => $this->srcset($image, $width, ''),
            'srcset_jpg' => $this->srcset($image, $width, '_jpg'),
            'sizes' => $this->sizes($orientation, $ratio),
        ];
    }

    /**
     * One candidate per distinct output width: presets wider than the original
     * all produce the original size (fit: max), so only the first one is kept.
     */
    private function srcset(Asset $image, int $width, string $suffix): string
    {
        return collect(self::WIDTHS)
            ->unique(fn (int $preset) => min($preset, $width))
            ->map(fn (int $preset) => $this->url($image, "slide_{$preset}{$suffix}").' '.min($preset, $width).'w')
            ->implode(', ');
    }

    private function presetFor(int $target, int $width): string
    {
        $preset = collect(self::WIDTHS)->first(fn (int $preset) => $preset >= min($target, $width))
            ?? max(self::WIDTHS);

        return "slide_{$preset}";
    }

    /**
     * Rendered width of the image, mirroring resources/css/site.css:
     * - landscape: full-bleed cover on desktop, contained between the side margins below;
     * - portrait: contained between the top/bottom insets on desktop, full-height cover below.
     */
    private function sizes(string $orientation, float $ratio): string
    {
        if ($orientation === 'portrait') {
            return '(max-width: '.self::TABLET_MAX.") calc(100vh * {$ratio}), calc((100vh - ".self::PORTRAIT_INSETS.") * {$ratio})";
        }

        return '(max-width: '.self::PHONE_MAX.') calc(100vw - '.self::PHONE_MARGINS.'), '
            .'(max-width: '.self::TABLET_MAX.') calc(100vw - '.self::TABLET_MARGINS.'), 100vw';
    }

    private function url(Asset $image, string $preset): string
    {
        return Image::manipulate($image, ['p' => $preset]);
    }
}
