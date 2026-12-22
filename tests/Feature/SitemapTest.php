<?php

namespace Tests\Feature;

use Tests\Concerns\InteractsWithContent;
use Tests\TestCase;

class SitemapTest extends TestCase
{
    use InteractsWithContent;

    public function test_it_lists_published_pages_only(): void
    {
        $this->makePage('home', 'home');
        $this->makePage('a-propos', 'about', published: false);
        $this->makeProject('Fondation ForPro', null, [[2000, 1000]]);

        $this->get('/sitemap.xml')
            ->assertOk()
            ->assertHeader('Content-Type', 'application/xml')
            ->assertSee('<loc>http://localhost</loc>', false)
            ->assertDontSee('a-propos')
            ->assertDontSee('fondation-forpro');
    }

    public function test_unpublished_pages_are_not_reachable(): void
    {
        $this->makePage('home', 'home');
        $this->makePage('a-propos', 'about', published: false);

        $this->get('/a-propos')->assertNotFound();
    }
}
