<?php

namespace Tests\Unit;

use App\Seo\Title;
use PHPUnit\Framework\TestCase;

class TitleTest extends TestCase
{
    public function test_the_seo_title_wins(): void
    {
        $this->assertSame('Custom', Title::for('Custom', 'À propos', 'studio guez', false));
    }

    public function test_the_homepage_is_titled_after_the_site(): void
    {
        $this->assertSame('studio guez', Title::for(null, 'Accueil', 'studio guez', true));
    }

    public function test_other_pages_are_suffixed_with_the_site_name(): void
    {
        $this->assertSame('À propos — studio guez', Title::for(null, 'À propos', 'studio guez', false));
        $this->assertSame('studio guez', Title::for(null, null, 'studio guez', false));
    }
}
