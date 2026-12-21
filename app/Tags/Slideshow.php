<?php

namespace App\Tags;

use App\Slideshow\Slides;
use Statamic\Tags\Tags;

class Slideshow extends Tags
{
    public function __construct(private Slides $slides) {}

    /**
     * {{ slideshow }} … {{ /slideshow }}
     *
     * Loops over every slide, in this request's random order.
     */
    public function index(): array
    {
        return $this->slides->all();
    }

    /**
     * {{ slideshow:first }} … {{ /slideshow:first }}
     *
     * The slide shown first (used to preload the LCP image).
     */
    public function first(): array
    {
        return $this->slides->first() ?? [];
    }

    /**
     * {{ slideshow:cover }}
     *
     * Stable representative image (first image of the latest project), used as
     * the last-resort social sharing image.
     */
    public function cover(): ?string
    {
        return $this->slides->cover()?->id();
    }
}
