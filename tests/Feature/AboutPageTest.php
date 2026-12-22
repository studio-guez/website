<?php

namespace Tests\Feature;

use Tests\Concerns\InteractsWithContent;
use Tests\TestCase;

class AboutPageTest extends TestCase
{
    use InteractsWithContent;

    protected function setUp(): void
    {
        parent::setUp();

        $this->setGlobals('settings', ['site_name' => 'studio guez']);
        $this->setGlobals('contact', [
            'email' => 'hello@studio-guez.ch',
            'socials' => [
                ['name' => 'Instagram', 'url' => 'https://www.instagram.com/studioguez/'],
                ['name' => 'LinkedIn', 'url' => 'https://www.linkedin.com/company/studio-guez/'],
            ],
            'street' => 'Route de la Galaise 23A',
            'postal_code' => '1228',
            'locality' => 'Plan-les-Ouates',
        ]);
        $this->makeProject('Fondation ForPro', 'signalétique', [[2000, 1000]]);
        $this->makePage('home', 'home', ['title' => 'Accueil']);
    }

    public function test_the_homepage_carries_the_closed_overlay(): void
    {
        $this->publishAbout();

        $html = $this->get('/')->assertOk()->getContent();

        $this->assertDoesNotMatchRegularExpression('/<html[^>]*class="[^"]*is-about-open/', $html);
        $this->assertStringContainsString('<a class="about-toggle" href="/a-propos" aria-controls="a-propos" aria-expanded="false"', $html);
        $this->assertStringContainsString('<main >', $html);
        $this->assertStringContainsString('id="a-propos"', $html);
        $this->assertStringContainsString('data-title="À propos — studio guez"', $html);
        $this->assertStringContainsString('data-home-title="studio guez"', $html);
    }

    public function test_the_overlay_shows_the_page_and_contact_details(): void
    {
        $this->publishAbout();

        $this->get('/')
            ->assertSee('<a href="mailto:hello@studio-guez.ch">hello@studio-guez.ch</a>', false)
            ->assertSee('<a href="https://www.instagram.com/studioguez/" target="_blank" rel="noopener noreferrer">Instagram</a><br><a href="https://www.linkedin.com/company/studio-guez/" target="_blank" rel="noopener noreferrer">LinkedIn</a>', false)
            ->assertSee('1228 Plan-les-Ouates')
            ->assertSee('<strong>studio guez</strong> est un studio de design graphique.', false)
            ->assertSee('<li><strong>Sonia Dominguez</strong><br>creative director</li>', false)
            ->assertSee('<li>signalétique et espace</li>', false)
            ->assertSee('<li>Musée Ariana</li>', false);
    }

    public function test_the_about_page_is_the_slideshow_with_the_overlay_open(): void
    {
        $this->publishAbout();

        $this->get('/a-propos')
            ->assertOk()
            ->assertSee('<html lang="fr" class="is-about-open ', false)
            ->assertSee('<title>À propos — studio guez</title>', false)
            ->assertSee('<link rel="canonical" href="http://localhost/a-propos">', false)
            ->assertSee('<a class="about-toggle" href="/" aria-controls="a-propos" aria-expanded="true"', false)
            ->assertSee('<main inert>', false)
            ->assertSee('<figure class="slide"', false);
    }

    public function test_nothing_links_to_an_unpublished_about_page(): void
    {
        $this->makePage('a-propos', 'about', ['title' => 'À propos'], published: false);

        $html = $this->get('/')->getContent();

        $this->assertStringNotContainsString('about-toggle', $html);
        $this->assertStringNotContainsString('id="a-propos"', $html);
        $this->get('/a-propos')->assertNotFound();
    }

    public function test_the_sitemap_lists_the_published_about_page(): void
    {
        $this->publishAbout();

        $this->get('/sitemap.xml')->assertSee('<loc>http://localhost/a-propos</loc>', false);
    }

    private function publishAbout(): void
    {
        $this->makePage('a-propos', 'about', [
            'title' => 'À propos',
            'intro' => [
                ['type' => 'paragraph', 'content' => [
                    ['type' => 'text', 'marks' => [['type' => 'bold']], 'text' => 'studio guez'],
                    ['type' => 'text', 'text' => ' est un studio de design graphique.'],
                ]],
            ],
            'team' => [['name' => 'Sonia Dominguez', 'role' => 'creative director']],
            'services' => ['signalétique et espace'],
            'clients' => ['Musée Ariana'],
        ]);
    }
}
