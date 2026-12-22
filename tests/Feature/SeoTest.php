<?php

namespace Tests\Feature;

use Tests\Concerns\InteractsWithContent;
use Tests\TestCase;

class SeoTest extends TestCase
{
    use InteractsWithContent;

    protected function setUp(): void
    {
        parent::setUp();

        $this->setGlobals('settings', [
            'site_name' => 'studio guez',
            'meta_description' => 'Bureau de graphisme à Genève.',
        ]);
        $this->setGlobals('contact', [
            'email' => 'hello@studio-guez.ch',
            'socials' => [
                ['name' => 'Instagram', 'url' => 'https://www.instagram.com/studioguez/'],
                ['name' => 'LinkedIn', 'url' => 'https://www.linkedin.com/company/studio-guez/'],
            ],
            'street' => 'Route de la Galaise 23A',
            'postal_code' => '1228',
            'locality' => 'Plan-les-Ouates',
            'country' => 'CH',
        ]);
        $this->makeProject('Fondation ForPro', 'signalétique', [[3000, 2000, 'Entrée du bâtiment']]);
    }

    public function test_the_homepage_falls_back_to_the_site_settings(): void
    {
        $this->makePage('home', 'home', ['title' => 'Accueil']);

        $this->get('/')
            ->assertSee('<title>studio guez</title>', false)
            ->assertSee('<meta name="description" content="Bureau de graphisme à Genève.">', false)
            ->assertSee('<meta property="og:locale" content="fr_CH">', false)
            ->assertSee('<link rel="canonical" href="http://localhost">', false);
    }

    public function test_page_fields_override_the_defaults(): void
    {
        $this->makePage('home', 'home', [
            'title' => 'Accueil',
            'meta_title' => 'studio guez — Bureau de graphisme à Genève',
            'meta_description' => 'Identités visuelles, sites web, édition et signalétique.',
        ]);

        $this->get('/')
            ->assertSee('<title>studio guez — Bureau de graphisme à Genève</title>', false)
            ->assertSee('<meta property="og:description" content="Identités visuelles, sites web, édition et signalétique.">', false);
    }

    public function test_the_share_image_defaults_to_a_cropped_project_image(): void
    {
        $this->makePage('home', 'home');

        $html = $this->get('/')->getContent();

        $this->assertMatchesRegularExpression('/<meta property="og:image" content="http:\/\/localhost\/img\/[^"]+p=og/', $html);
        $this->assertStringContainsString('<meta property="og:image:width" content="1200">', $html);
        $this->assertStringContainsString('<meta property="og:image:alt" content="Entrée du bâtiment">', $html);
        $this->assertStringContainsString('<meta name="twitter:card" content="summary_large_image">', $html);
    }

    public function test_structured_data_describes_the_studio(): void
    {
        $this->makePage('home', 'home');

        preg_match('/<script type="application\/ld\+json">(.*?)<\/script>/s', $this->get('/')->getContent(), $match);
        $data = json_decode($match[1], true);

        $this->assertSame('ProfessionalService', $data['@type']);
        $this->assertSame('studio guez', $data['name']);
        $this->assertSame('hello@studio-guez.ch', $data['email']);
        $this->assertSame('Plan-les-Ouates', $data['address']['addressLocality']);
        $this->assertSame(['https://www.instagram.com/studioguez/', 'https://www.linkedin.com/company/studio-guez/'], $data['sameAs']);
    }

    public function test_only_production_is_indexable(): void
    {
        $this->makePage('home', 'home');

        $this->get('/')->assertSee('<meta name="robots" content="noindex, nofollow">', false);

        $this->app['env'] = 'production';

        $this->get('/')->assertDontSee('noindex', false);
    }
}
