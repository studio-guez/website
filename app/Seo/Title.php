<?php

namespace App\Seo;

/**
 * The document <title> of a page: its SEO title if set, the site name on the
 * homepage, otherwise "Page — Site".
 */
final class Title
{
    public static function for(?string $metaTitle, ?string $pageTitle, string $siteName, bool $isHomepage): string
    {
        if ($metaTitle) {
            return $metaTitle;
        }

        if ($isHomepage || ! $pageTitle) {
            return $siteName;
        }

        return "{$pageTitle} — {$siteName}";
    }
}
