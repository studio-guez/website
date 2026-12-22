<?php

namespace App\Tags;

use App\Seo\Title;
use Statamic\Contracts\Entries\Entry;
use Statamic\Facades\Entry as EntryFacade;
use Statamic\Facades\GlobalSet;
use Statamic\Facades\Site;
use Statamic\Tags\Tags;

/**
 * {{ about }} … {{ /about }}
 *
 * The published "À propos" page (blueprint `about`), shown as an overlay over
 * the slideshow on every slideshow page. Renders nothing while it isn't
 * published. Adds:
 * - `open`: whether the current page is the À propos page itself;
 * - `document_title` / `home_title` / `home_url`: what the overlay switches the
 *   browser history to when it opens and closes.
 */
class About extends Tags
{
    public function index(): array|string
    {
        $page = $this->page();

        // An empty array would render the pair's contents with the outer context.
        if (! $page) {
            return '';
        }

        $siteName = GlobalSet::findByHandle('settings')?->inCurrentSite()?->get('site_name') ?: config('app.name');
        $home = EntryFacade::findByUri('/', Site::current()->handle());

        return array_merge($page->toAugmentedArray(), [
            'open' => $this->context->raw('id') === $page->id(),
            'document_title' => Title::for($page->get('meta_title'), $page->get('title'), $siteName, false),
            'home_url' => Site::current()->url(),
            'home_title' => Title::for($home?->get('meta_title'), $home?->get('title'), $siteName, true),
        ]);
    }

    private function page(): ?Entry
    {
        return EntryFacade::query()
            ->where('collection', 'pages')
            ->where('blueprint', 'about')
            ->whereStatus('published')
            ->first();
    }
}
