<?php

namespace App\Http\Controllers;

use Illuminate\Http\Response;
use Statamic\Facades\Entry;

class SitemapController extends Controller
{
    public function __invoke(): Response
    {
        $entries = Entry::query()
            ->whereStatus('published')
            ->get()
            // Collections without a route (e.g. projects) have no URL.
            ->filter(fn ($entry) => filled($entry->url()))
            ->sortBy(fn ($entry) => $entry->url())
            ->values();

        return response()
            ->view('sitemaps.index', ['entries' => $entries])
            ->header('Content-Type', 'application/xml');
    }
}
