<?php

namespace Tests\Feature;

use Tests\Concerns\InteractsWithContent;
use Tests\TestCase;

class HomeSlideshowTest extends TestCase
{
    use InteractsWithContent;

    protected function setUp(): void
    {
        parent::setUp();

        $this->setGlobals('settings', ['site_name' => 'studio guez', 'meta_description' => 'Bureau de graphisme.']);
        $this->setGlobals('contact', ['email' => 'hello@studio-guez.ch']);
        $this->makePage('home', 'home', ['title' => 'Accueil']);
    }

    public function test_every_image_of_published_projects_becomes_a_slide(): void
    {
        $this->makeProject('Fondation ForPro', 'signalétique', [[3000, 2000, 'Entrée du bâtiment'], [1000, 1500]]);
        $this->makeProject('Scènes du Grütli', null, [[4000, 2000]]);
        $this->makeProject('Brouillon', 'web', [[2000, 1000]], published: false);

        $html = $this->get('/')->assertOk()->getContent();

        $this->assertSame(3, substr_count($html, '<figure class="slide"'));
        $this->assertStringContainsString('<figcaption>Fondation ForPro – signalétique</figcaption>', $html);
        $this->assertStringContainsString('<figcaption>Scènes du Grütli</figcaption>', $html);
        $this->assertStringNotContainsString('Brouillon', $html);
    }

    public function test_orientation_and_alt_text_come_from_the_image(): void
    {
        $this->makeProject('Fondation ForPro', 'signalétique', [[3000, 2000, 'Entrée du bâtiment'], [1000, 1500]]);

        $slides = $this->slides($this->get('/')->getContent());

        $landscape = collect($slides)->first(fn ($slide) => str_contains($slide, 'width="3000"'));
        $portrait = collect($slides)->first(fn ($slide) => str_contains($slide, 'width="1000"'));

        $this->assertStringContainsString('data-orientation="landscape"', $landscape);
        $this->assertStringContainsString('alt="Entrée du bâtiment"', $landscape);
        $this->assertStringContainsString('data-orientation="portrait"', $portrait);
        $this->assertStringContainsString('alt="Fondation ForPro – signalétique"', $portrait);
    }

    public function test_srcset_only_lists_sizes_up_to_the_original_width(): void
    {
        $this->makeProject('Fondation ForPro', null, [[1000, 1500]]);

        $html = $this->get('/')->getContent();

        preg_match('/<source type="image\/webp" srcset="([^"]+)"/', $html, $webp);
        preg_match_all('/ (\d+)w/', html_entity_decode($webp[1]), $widths);

        $this->assertSame(['640', '828', '1000'], $widths[1]);
        $this->assertStringContainsString('sizes="(max-width: 56.99rem) calc(100vh * 0.6667), calc((100vh - 11.625rem) * 0.6667)"', $html);
    }

    public function test_the_first_slides_load_eagerly_and_the_others_are_deferred(): void
    {
        $this->makeProject('A', null, [[2000, 1000], [2000, 1000]]);
        $this->makeProject('B', null, [[2000, 1000], [2000, 1000]]);

        $html = $this->get('/')->getContent();
        $slides = $this->slides($html);

        $this->assertStringContainsString(' srcset="', $slides[0]);
        $this->assertStringContainsString('fetchpriority="high"', $slides[0]);
        $this->assertStringContainsString(' srcset="', $slides[1]);
        $this->assertStringNotContainsString('fetchpriority', $slides[1]);
        $this->assertStringContainsString('data-srcset="', $slides[2]);
        $this->assertStringContainsString('data-src="', $slides[3]);

        // The first slide's image is preloaded from the <head>.
        preg_match('/<source type="image\/webp" srcset="([^"]+)"/', $slides[0], $first);
        $this->assertStringContainsString('<link rel="preload" as="image" type="image/webp" imagesrcset="'.$first[1].'"', $html);
    }

    public function test_the_contact_email_comes_from_the_globals(): void
    {
        $this->get('/')->assertSee('href="mailto:hello@studio-guez.ch"', false);
    }

    /**
     * @return list<string>
     */
    private function slides(string $html): array
    {
        preg_match_all('/<figure class="slide".*?<\/figure>/s', $html, $matches);

        return $matches[0];
    }
}
