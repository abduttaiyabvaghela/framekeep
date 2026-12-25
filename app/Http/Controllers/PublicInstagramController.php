<?php

namespace App\Http\Controllers;

use App\Media\Download;
use App\Media\Instagram;
use App\Media\Platform;
use App\Media\ProviderException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PublicInstagramController
{
    public function lookup(Request $request, Instagram $instagram): JsonResponse
    {
        $data = $request->validate(['source' => ['required', 'string', 'max:255']]);
        $source = Platform::Instagram->source($data['source']);

        try {
            $page = Cache::remember(
                'public-ig:'.hash('sha256', $source),
                300,
                fn () => $instagram->page($source),
            );
        } catch (ProviderException $error) {
            $status = str_contains($error->getMessage(), 'rate limiting') ? 429 : 502;

            return response()->json(['message' => $error->getMessage()], $status);
        }

        $items = [];
        $counts = ['all' => 0];
        foreach ($page->items as $index => $item) {
            $url = isset($item['variants'][0]['url']) ? Platform::Instagram->mediaUrl($item['variants'][0]['url']) : null;
            $type = $item['type'];
            $counts[$type] = ($counts[$type] ?? 0) + 1;
            $counts['all']++;
            $items[] = [
                'id' => 'guest-'.($index + 1),
                'type' => $type,
                'title' => $item['title'],
                'permalink' => $item['permalink'],
                'thumbnail' => Platform::Instagram->mediaUrl($item['thumbnail']),
                'published_at' => $item['published_at'],
                'likes_count' => $item['likes_count'] ?? null,
                'comments_count' => $item['comments_count'] ?? null,
                'qualities' => $url ? [['id' => 0, 'label' => 'Original']] : [],
                'download_url' => $url,
            ];
        }

        $message = $page->message ?? '';
        $requiresConnection = $items === [] && (
            str_contains($message, 'restricted')
            || str_contains($message, 'no downloadable media')
            || str_contains($message, 'did not expose')
            || str_contains($message, 'did not return')
        );
        if ($requiresConnection) {
            $message = 'Instagram did not expose public media for this profile or link. If the account is private, sign in and connect your Instagram professional account (only available for your own account via Meta).';
        }

        return response()->json([
            'source' => $source,
            'label' => $page->label,
            'profile' => $page->profile,
            'message' => $message,
            'requires_connection' => $requiresConnection,
            'counts' => $counts,
            'items' => $items,
        ])->header('Cache-Control', 'no-store');
    }

    public function download(Request $request, Download $download): StreamedResponse
    {
        $url = $request->validate(['url' => ['required', 'string', 'max:4096']])['url'];
        $name = 'framekeep-instagram-'.substr(hash('sha256', $url), 0, 10);
        [$body, $type, $filename, $length] = $download->openUrl(Platform::Instagram, $url, $name);

        $headers = [
            'Content-Type' => $type,
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ];
        if ($length) {
            $headers['Content-Length'] = $length;
        }

        return response()->streamDownload(fn () => $download->copy($body, static function (string $part): void {
            echo $part;
        }, Download::MAX_FILE_BYTES), $filename, $headers);
    }
}
