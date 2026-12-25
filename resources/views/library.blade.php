<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>Framekeep · Media Library</title>
    <link rel="stylesheet" href="{{ asset('assets/style.css') }}?v={{ filemtime(public_path('assets/style.css')) }}">
    <link rel="stylesheet" href="{{ asset('assets/library.css') }}?v={{ filemtime(public_path('assets/library.css')) }}">
    <script type="module" src="{{ asset('assets/library.js') }}?v={{ filemtime(public_path('assets/library.js')) }}"></script>
</head>
<body>
<div class="layout">
    <aside class="sidebar">
        <a class="brand" href="{{ route('home') }}"><span class="brand-icon" aria-hidden="true">◎</span><span>Framekeep<small>MEDIA LIBRARY</small></span></a>
        <nav class="workspace-nav" aria-label="Platforms">
            <button type="button" class="platform-tab" data-platform="instagram" aria-current="page"><span aria-hidden="true">◎</span>Instagram</button>
            <button type="button" class="platform-tab" data-platform="x"><span aria-hidden="true">𝕏</span>X</button>
            <button type="button" class="platform-tab" data-platform="pinterest"><span aria-hidden="true">P</span>Pinterest</button>
            <button type="button" class="platform-tab" data-platform="youtube"><span aria-hidden="true">▶</span>YouTube</button>
        </nav>
    </aside>
    <main id="workspace" data-platform="instagram">
        <header class="top">
            <strong id="platform-name">Instagram</strong>
            <div>
                <span id="provider-status" class="provider-status" hidden></span>
                <button id="plans" type="button" class="button subtle">Plans</button>
                <button id="account" type="button" class="button primary">Sign in</button>
            </div>
        </header>

        <section class="hero hero-search">
            <div class="hero-inner">
                <div id="instagram-mode-pills" class="hero-pills" role="group" aria-label="Instagram source mode">
                    <button type="button" class="hero-pill active" data-mode="instagram">Public Profile / Link</button>
                    <button type="button" class="hero-pill" data-mode="instagram_pro" id="instagram-pro-pill">Connected Account</button>
                </div>
                <h1 id="platform-heading">Instagram Media Library</h1>
                <p id="platform-description">Browse and download public profiles, posts, and reels — no sign-in or password required. Connect your Instagram professional account for full history, active stories, or private/own media.</p>

                <form id="source-form" class="pill-search">
                    <label id="instagram-mode-group" class="sr-only" for="instagram-mode">Instagram source</label>
                    <select id="instagram-mode" class="sr-only" aria-hidden="true" tabindex="-1">
                        <option value="instagram">Public profile or link</option>
                        <option value="instagram_pro" id="instagram-pro-option" disabled>My connected account</option>
                    </select>
                    <label class="pill-input-wrap" id="source-group">
                        <span id="source-label" class="sr-only">Username or link</span>
                        <input id="source" autocomplete="off" placeholder="@username or Instagram link" required>
                    </label>
                    <label class="pill-input-wrap" id="instagram-edge-group" hidden>
                        <span class="sr-only">Media</span>
                        <select id="instagram-edge" class="pill-select">
                            <option value="media">Posts and reels</option>
                            <option value="stories">Active stories</option>
                        </select>
                    </label>
                    <button type="button" id="clear-source" class="pill-clear" hidden>× Clear</button>
                    <button id="fetch-media" class="pill-submit" type="submit">Import media</button>
                </form>

                <p id="source-hint" class="hero-hint">Public profiles and links work with no password. Connecting Instagram is only required for full history, stories, or private/own accounts.</p>
                <p id="source-result" class="hero-status" role="status" hidden></p>
            </div>
        </section>

        <div class="content">
            <div id="instagram-actions" class="connection-card">
                <div>
                    <strong id="instagram-connection-title">Private or full account history</strong>
                    <p id="instagram-connection-note">Public profiles work without signing in. Connect your Instagram professional account to import all your posts, reels, and active stories.</p>
                </div>
                <button type="button" class="button subtle" id="instagram-connect" disabled>Connect Instagram</button>
                <button type="button" class="button subtle" id="instagram-disconnect" hidden>Disconnect</button>
            </div>

            <section id="library-panel" class="library" aria-labelledby="library-title">
                <header class="library-head">
                    <div>
                        <h2 id="library-title">Search result</h2>
                        <p id="library-summary">Enter a public Instagram username or link above — no password needed.</p>
                    </div>
                    <div class="library-head-actions">
                        <label class="compact-select"><span>Import</span><select id="imports"><option value="">No imports yet</option></select></label>
                        <button id="download-all" class="button primary" disabled type="button">Download all ZIP</button>
                    </div>
                </header>

                <section id="profile-card" class="profile-card" aria-label="Imported profile" hidden>
                    <div class="profile-avatar-ring">
                        <img id="profile-avatar" alt="" referrerpolicy="no-referrer" hidden>
                        <span id="profile-avatar-fallback" aria-hidden="true">@</span>
                    </div>
                    <div class="profile-meta">
                        <div class="profile-handle-row">
                            <a id="profile-handle" target="_blank" rel="noopener noreferrer"></a>
                            <span id="profile-verified" class="verified-badge" title="Verified account" hidden>✓</span>
                            <a id="profile-external" class="profile-ext" target="_blank" rel="noopener noreferrer" aria-label="Open on Instagram">↗</a>
                        </div>
                        <ul id="profile-stats" class="profile-stats" hidden></ul>
                        <p id="profile-name" class="profile-name" hidden></p>
                        <p id="profile-bio" class="profile-bio" hidden></p>
                    </div>
                </section>

                <p id="scope-banner" class="scope-banner" role="note" hidden></p>

                <div class="category-bar" id="filter-bar">
                    <div id="category-tabs" class="category-tabs" role="tablist" aria-label="Media type filter"></div>
                    <label class="sr-only" for="filter">Media type</label>
                    <select id="filter" class="sr-only" aria-hidden="true" tabindex="-1">
                        <option value="">All</option>
                        <option value="photo">Photos</option>
                        <option value="video">Videos</option>
                        <option value="reel">Reels</option>
                        <option value="story">Stories</option>
                    </select>
                </div>

                <div class="selection-row">
                    <label><input id="select-visible" type="checkbox" disabled> Select visible</label>
                    <button id="download-selected" class="button plain" disabled type="button">Download selected <span id="selection-count">0</span></button>
                </div>

                <div id="gallery" class="gallery media-grid" aria-live="polite"></div>
                <p id="empty" class="empty">No media has been imported yet.</p>

                <div class="library-more">
                    <button id="load-more" class="button subtle" hidden type="button">Load more</button>
                    <button id="more-imports" class="button subtle" hidden type="button">Older imports</button>
                </div>

                <section id="export-status" class="sources" aria-live="polite" hidden>
                    <p id="export-message"></p>
                    <a id="export-link" class="button primary" hidden>Download ZIP</a>
                </section>
            </section>
        </div>
    </main>
</div>

<dialog id="preview-dialog" class="preview-dialog" aria-labelledby="preview-title">
    <div class="preview-head">
        <div>
            <h2 id="preview-title">Media preview</h2>
            <p id="preview-meta" class="preview-meta"></p>
        </div>
        <button type="button" class="icon-button" data-close aria-label="Close preview">×</button>
    </div>
    <div id="preview-media" class="preview-stage"></div>
    <p id="preview-caption" class="preview-caption"></p>
    <div class="dialog-actions">
        <a id="preview-original" target="_blank" rel="noopener noreferrer">Open original ↗</a>
        <button id="preview-download" class="button ig-download" type="button">Download</button>
    </div>
</dialog>

<dialog id="account-dialog">
    <div class="dialog-head">
        <div><h2 id="account-title">Sign in to Framekeep</h2><p id="account-description"></p></div>
        <button type="button" class="icon-button" data-close aria-label="Close">×</button>
    </div>
    <form id="account-form" class="account-form">
        <label for="email">Email</label><input id="email" type="email" autocomplete="email" required maxlength="254">
        <div id="password-group"><label for="password">Password</label><input id="password" type="password" autocomplete="current-password" required maxlength="72"></div>
        <div id="password-confirm-group" hidden><label for="password-confirmation">Confirm new password</label><input id="password-confirmation" type="password" autocomplete="new-password" maxlength="72"></div>
        <div class="dialog-actions">
            <button type="button" class="button plain" id="forgot-password">Forgot password?</button>
            <button type="button" class="button subtle" id="change-auth-mode">Create account</button>
            <button type="submit" class="button primary" id="submit-account">Sign in</button>
        </div>
    </form>
    <div id="account-actions" class="dialog-actions" hidden><button id="logout" type="button" class="button subtle">Sign out</button></div>
    <p id="account-message" class="form-status" role="status"></p>
</dialog>

<dialog id="plans-dialog">
    <div class="dialog-head">
        <div><h2>Framekeep Pro</h2><p id="offer">USD $20 per year</p></div>
        <button type="button" class="icon-button" data-close aria-label="Close">×</button>
    </div>
    <ul><li>Import from multiple sources</li><li>Download selected files or an entire import as a ZIP</li></ul>
    <p id="checkout-status" class="form-status" role="status">Checkout is currently disabled.</p>
    <div class="dialog-actions" id="checkout-gateways" hidden>
        <button class="button primary" type="button" data-gateway="stripe" hidden>Test with Stripe</button>
        <button class="button subtle" type="button" data-gateway="razorpay" hidden>Test with Razorpay</button>
    </div>
</dialog>

<p id="notice" class="notice" role="status" hidden></p>
</body>
</html>
