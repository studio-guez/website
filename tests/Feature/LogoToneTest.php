<?php

namespace Tests\Feature;

use App\Slideshow\LogoTone;
use Illuminate\Support\Facades\Storage;
use Imagick;
use ImagickDraw;
use ImagickPixel;
use Statamic\Contracts\Assets\Asset;
use Statamic\Facades\AssetContainer;
use Tests\Concerns\InteractsWithContent;
use Tests\TestCase;

class LogoToneTest extends TestCase
{
    use InteractsWithContent;

    protected function setUp(): void
    {
        parent::setUp();

        if (! extension_loaded('imagick')) {
            $this->markTestSkipped('Imagick is required to draw test images.');
        }
    }

    public function test_a_dark_landscape_photo_turns_the_desktop_logo_white(): void
    {
        $tone = app(LogoTone::class)->for($this->photo('dark.jpg', 1600, 1000, '#111'));

        // On phones landscape photos are letterboxed: the logo sits on the light background.
        $this->assertSame(['wide' => 'dark', 'narrow' => 'light'], $tone);
    }

    public function test_a_dark_portrait_photo_turns_the_phone_logo_white(): void
    {
        $tone = app(LogoTone::class)->for($this->photo('portrait.jpg', 1000, 1500, '#111'));

        $this->assertSame(['wide' => 'light', 'narrow' => 'dark'], $tone);
    }

    public function test_only_the_part_under_the_logo_counts(): void
    {
        $tone = app(LogoTone::class)->for($this->photo('corner.jpg', 1600, 1000, '#fff', darkCorner: true));

        $this->assertSame('dark', $tone['wide']);
    }

    public function test_unreadable_images_keep_the_default_colours(): void
    {
        $this->makeImage('projects', 'broken.png', 1600, 1000);

        $tone = app(LogoTone::class)->for(AssetContainer::findByHandle('projects')->asset('broken.png'));

        $this->assertSame(['wide' => 'light', 'narrow' => 'light'], $tone);
    }

    public function test_the_page_gets_the_intro_colours_of_its_first_image(): void
    {
        $this->setGlobals('settings', ['site_name' => 'studio guez']);
        $this->makePage('home', 'home', ['title' => 'Accueil']);
        $photo = $this->photo('dark.jpg', 1600, 1000, '#111');
        $this->makeProject('Fondation ForPro', null, [])->set('gallery', [$photo->path()])->save();

        $this->get('/')->assertSee('<html lang="fr" class="intro-dark-wide">', false);
    }

    private function photo(string $path, int $width, int $height, string $color, bool $darkCorner = false): Asset
    {
        $image = new Imagick;
        $image->newImage($width, $height, new ImagickPixel($color));

        if ($darkCorner) {
            $draw = new ImagickDraw;
            $draw->setFillColor(new ImagickPixel('#111'));
            $draw->rectangle(0, 0, $width * 0.25, $height * 0.12);
            $image->drawImage($draw);
        }

        $image->setImageFormat('jpeg');
        Storage::disk('projects')->put($path, $image->getImageBlob());

        $asset = AssetContainer::findByHandle('projects')->makeAsset($path);
        $asset->save();

        return $asset;
    }
}
