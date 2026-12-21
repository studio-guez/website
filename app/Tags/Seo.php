<?php

namespace App\Tags;

use App\Slideshow\Slides;
use Statamic\Contracts\Assets\Asset;
use Statamic\Contracts\Globals\Variables;
use Statamic\Facades\GlobalSet;
use Statamic\Facades\Image;
use Statamic\Facades\Site;
use Statamic\Facades\URL;
use Statamic\Tags\Tags;

/**
 * {{ seo }} … {{ /seo }}
 *
 * Resolves the page's SEO values with their fallbacks:
 * page `seo` fieldset → "Paramètres du site" global → computed defaults.
 */
class Seo extends Tags
{
    private const OG_WIDTH = 1200;

    private const OG_HEIGHT = 630;

    public function __construct(private Slides $slides) {}

    public function index(): array
    {
        $settings = $this->globals('settings');
        $contact = $this->globals('contact');

        $siteName = $settings?->get('site_name') ?: config('app.name');
        $description = $this->context->value('meta_description') ?: $settings?->get('meta_description');
        $image = $this->shareImage($settings);
        $imageUrl = $image ? URL::makeAbsolute(Image::manipulate($image, ['p' => 'og'])) : null;

        return [
            'title' => $this->title($siteName),
            'description' => $description,
            'canonical' => $this->context->value('permalink') ?: url()->current(),
            'site_name' => $siteName,
            'locale' => Site::current()->locale(),
            'og_image' => $imageUrl,
            'og_image_width' => $imageUrl ? self::OG_WIDTH : null,
            'og_image_height' => $imageUrl ? self::OG_HEIGHT : null,
            'og_image_alt' => $image?->get('alt'),
            'noindex' => ! app()->environment('production'),
            'json_ld' => $this->jsonLd($siteName, $settings?->get('meta_description'), $imageUrl, $contact),
        ];
    }

    private function title(string $siteName): string
    {
        if ($title = $this->context->value('meta_title')) {
            return $title;
        }

        $pageTitle = $this->context->value('title');

        if ($this->context->bool('is_homepage') || ! $pageTitle) {
            return $siteName;
        }

        return "{$pageTitle} — {$siteName}";
    }

    private function shareImage(?Variables $settings): ?Asset
    {
        $image = $this->context->value('og_image')
            ?? $settings?->augmentedValue('og_image')->value();

        return $image instanceof Asset ? $image : $this->slides->cover();
    }

    private function jsonLd(string $siteName, ?string $description, ?string $image, ?Variables $contact): string
    {
        $address = array_filter([
            '@type' => 'PostalAddress',
            'streetAddress' => $contact?->get('street'),
            'postalCode' => $contact?->get('postal_code'),
            'addressLocality' => $contact?->get('locality'),
            'addressCountry' => $contact?->get('country'),
        ]);

        $data = array_filter([
            '@context' => 'https://schema.org',
            '@type' => 'ProfessionalService',
            'name' => $siteName,
            'url' => Site::current()->absoluteUrl(),
            'email' => $contact?->get('email'),
            'description' => $description,
            'image' => $image,
            'address' => count($address) > 1 ? $address : null,
            'sameAs' => array_values(array_filter([$contact?->get('instagram_url')])) ?: null,
        ]);

        return json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_PRETTY_PRINT);
    }

    private function globals(string $handle): ?Variables
    {
        return GlobalSet::findByHandle($handle)?->inCurrentSite();
    }
}
