<?php

namespace App\Slideshow;

use Illuminate\Support\Facades\Cache;
use Imagick;
use Statamic\Contracts\Assets\Asset;
use Throwable;

/**
 * Estimates, before the page is drawn, whether the header logo will be white
 * ('dark' image beneath it) or black ('light') over an image, so the intro can
 * use the same colours from its first paint.
 *
 * resources/js/tone.js measures the real thing in the browser; this mirrors it
 * for the two layouts of resources/css/site.css, using the Figma frames.
 */
class LogoTone
{
    /** Same threshold as resources/js/tone.js. */
    private const LIGHT_THRESHOLD = 0.6;

    /** Bump to invalidate cached results when the layouts change. */
    private const VERSION = 1;

    /**
     * Viewport ratio, header logo box (left, top, right, bottom as fractions of
     * the viewport) and the image orientation that covers the screen there.
     * Any other image is contained away from the logo, on the light slide
     * background.
     */
    private const LAYOUTS = [
        'wide' => ['ratio' => 1728 / 1117, 'box' => [45 / 1728, 38 / 1117, 338 / 1728, 113 / 1117], 'covers' => 'landscape'],
        'narrow' => ['ratio' => 393 / 852, 'box' => [11 / 393, 23 / 852, 164 / 393, 62 / 852], 'covers' => 'portrait'],
    ];

    /**
     * @return array{wide: 'light'|'dark', narrow: 'light'|'dark'}
     */
    public function for(Asset $image): array
    {
        $key = sprintf('logo-tone:%d:%s:%s', self::VERSION, $image->id(), $image->lastModified()?->timestamp);

        return Cache::rememberForever($key, fn () => $this->measure($image));
    }

    private function measure(Asset $image): array
    {
        $width = (int) $image->width();
        $height = (int) $image->height();
        $orientation = $width >= $height ? 'landscape' : 'portrait';

        $tones = [];
        foreach (self::LAYOUTS as $layout => $spec) {
            $tones[$layout] = $orientation === $spec['covers'] && $height > 0
                ? $this->toneUnder($image, $width / $height, $spec['ratio'], $spec['box'])
                : 'light';
        }

        return $tones;
    }

    /**
     * Average lightness of the part of a full-screen ("object-fit: cover",
     * centred) image that lies under the logo box.
     */
    private function toneUnder(Asset $image, float $imageRatio, float $viewportRatio, array $box): string
    {
        try {
            $picture = new Imagick;
            $picture->setOption('jpeg:size', '512x512');
            $picture->readImage($image->resolvedPath());
            $picture->thumbnailImage(256, 0);

            [$left, $top] = $this->toImage($box[0], $box[1], $imageRatio, $viewportRatio);
            [$right, $bottom] = $this->toImage($box[2], $box[3], $imageRatio, $viewportRatio);

            $w = $picture->getImageWidth();
            $h = $picture->getImageHeight();
            $picture->cropImage(
                max(1, (int) round(($right - $left) * $w)),
                max(1, (int) round(($bottom - $top) * $h)),
                (int) round($left * $w),
                (int) round($top * $h),
            );
            $picture->resizeImage(1, 1, Imagick::FILTER_BOX, 1);
            $color = $picture->getImagePixelColor(0, 0)->getColor();

            $lightness = (0.299 * $color['r'] + 0.587 * $color['g'] + 0.114 * $color['b']) / 255;

            return $lightness > self::LIGHT_THRESHOLD ? 'light' : 'dark';
        } catch (Throwable) {
            return 'light';
        }
    }

    /**
     * Viewport fraction → image fraction for a centred cover crop.
     *
     * @return array{float, float}
     */
    private function toImage(float $x, float $y, float $imageRatio, float $viewportRatio): array
    {
        return $imageRatio > $viewportRatio
            ? [0.5 + ($x - 0.5) * $viewportRatio / $imageRatio, $y]
            : [$x, 0.5 + ($y - 0.5) * $imageRatio / $viewportRatio];
    }
}
