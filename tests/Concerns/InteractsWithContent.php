<?php

namespace Tests\Concerns;

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Statamic\Contracts\Entries\Entry as EntryContract;
use Statamic\Facades\AssetContainer;
use Statamic\Facades\Collection;
use Statamic\Facades\Entry;
use Statamic\Facades\GlobalSet;
use Statamic\Facades\Stache;

/**
 * Lets feature tests create entries, global values and assets without touching
 * the real content/ directory or asset disks. Collection, global set and asset
 * container definitions are still read from the repository.
 */
trait InteractsWithContent
{
    private string $contentDirectory;

    protected function setUpInteractsWithContent(): void
    {
        $this->contentDirectory = storage_path('framework/testing/content');
        File::deleteDirectory($this->contentDirectory);

        foreach (['entries', 'collection-trees', 'global-variables', 'users'] as $store) {
            Stache::store($store)->directory("{$this->contentDirectory}/{$store}");
        }

        Storage::fake('projects');
        Storage::fake('assets');
    }

    protected function tearDownInteractsWithContent(): void
    {
        File::deleteDirectory($this->contentDirectory);
    }

    /**
     * @param  list<array{0: int, 1: int, 2?: string}>  $images  [width, height, alt?]
     */
    protected function makeProject(string $title, ?string $discipline, array $images, string $date = '2025-01-01', bool $published = true): EntryContract
    {
        $paths = [];
        foreach ($images as $i => $image) {
            $paths[] = $this->makeImage('projects', str($title)->slug()."-{$i}.png", $image[0], $image[1], $image[2] ?? null);
        }

        $project = Entry::make()
            ->collection('projects')
            ->slug((string) str($title)->slug())
            ->date($date)
            ->published($published)
            ->data(array_filter([
                'title' => $title,
                'discipline' => $discipline,
                'gallery' => $paths,
            ]));

        $project->save();

        return $project;
    }

    protected function makePage(string $slug, string $blueprint, array $data = [], bool $published = true): EntryContract
    {
        $page = Entry::make()
            ->collection('pages')
            ->blueprint($blueprint)
            ->slug($slug)
            ->published($published)
            ->data($data + ['title' => ucfirst($slug)]);

        $page->save();

        $tree = Collection::findByHandle('pages')->structure()->in('fr');
        $tree->append($page)->save();

        return $page;
    }

    protected function setGlobals(string $handle, array $values): void
    {
        GlobalSet::findByHandle($handle)->inDefaultSite()->data($values)->save();
    }

    protected function makeImage(string $container, string $path, int $width, int $height, ?string $alt = null): string
    {
        Storage::disk($container)->put($path, $this->png($width, $height));

        $asset = AssetContainer::findByHandle($container)->makeAsset($path);
        if ($alt) {
            $asset->set('alt', $alt);
        }
        $asset->save();

        return $path;
    }

    /**
     * Smallest file getimagesize() accepts as a PNG of the given size: a
     * signature and an IHDR chunk, no pixel data (no GD/Imagick needed).
     */
    private function png(int $width, int $height): string
    {
        $chunk = fn (string $type, string $data) => pack('N', strlen($data)).$type.$data.pack('N', crc32($type.$data));

        return "\x89PNG\r\n\x1a\n"
            .$chunk('IHDR', pack('NNCCCCC', $width, $height, 8, 2, 0, 0, 0))
            .$chunk('IEND', '');
    }
}
