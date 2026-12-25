const get = id => document.getElementById(id);
const csrf = document.querySelector('meta[name="csrf-token"]');
const pageQuery = new URLSearchParams(location.search);
const platforms = {
    instagram: {name: 'Instagram', heading: 'Instagram Media Library', intro: 'Browse and download public profiles, posts, and reels — no sign-in or password required. Connect your Instagram professional account for full history, active stories, or private/own media.', label: 'Username or link', placeholder: '@username or Instagram link', hint: 'Public profiles and links work with no password. Connecting Instagram is only required for full history, stories, or private/own accounts.', action: 'Import media', filters: ['photo', 'video', 'reel', 'story']},
    x: {name: 'X', heading: 'Media from X profiles', intro: 'Browse public photos and videos. Choose from the available video qualities when downloading.', label: 'Public username or link', placeholder: '@username or profile link', hint: 'Enter the username or link of a public X profile.', action: 'Import profile', filters: ['photo', 'video']},
    pinterest: {name: 'Pinterest', heading: 'Pins from public boards', intro: 'Browse images and videos from public boards available to the connected Pinterest API.', label: 'Public board ID', placeholder: 'Board ID', hint: 'Enter a board ID approved in the Pinterest connection settings.', action: 'Import board', filters: ['photo', 'video']},
    youtube: {name: 'YouTube', heading: 'Explore channel uploads', intro: 'Find a channel and browse its public uploads. Select a video to watch on YouTube.', label: 'YouTube channel', placeholder: 'Channel name, @handle, or link', hint: 'Use the @handle or channel ID if several channels have the same name.', action: 'Find uploads', filters: []},
};
const filterLabels = {photo: 'Photos', video: 'Videos', reel: 'Reels', story: 'Stories'};
const state = {user: null, platform: 'instagram', instagram: null, imports: new Map(), guestImport: null, rows: [], selected: new Map(), qualities: new Map(), id: null, cursor: null, importsCursor: null, version: 0, authMode: 'login', resetToken: null, catalog: {}, previewRow: null, loading: false};
const compactFmt = new Intl.NumberFormat('en', {notation: 'compact', maximumFractionDigits: 1});
const exactFmt = new Intl.NumberFormat('en');

function compactCount(value) {
    if (value === null || value === undefined || Number.isNaN(Number(value))) return null;
    const num = Number(value);
    return num >= 10000 ? compactFmt.format(num) : exactFmt.format(num);
}

function relativeTime(iso) {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const diffSec = Math.round((Date.now() - date.getTime()) / 1000);
    if (diffSec < 60) return 'just now';
    const units = [
        ['year', 31536000],
        ['month', 2592000],
        ['week', 604800],
        ['day', 86400],
        ['hour', 3600],
        ['minute', 60],
    ];
    for (const [label, seconds] of units) {
        if (diffSec >= seconds) {
            const count = Math.floor(diffSec / seconds);
            return count + ' ' + label + (count === 1 ? '' : 's') + ' ago';
        }
    }
    return '';
}

async function request(path, method = 'GET', body) {
    const response = await fetch('/api/v1/' + path, {
        method, headers: {'Accept': 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf.content},
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const message = Object.values(data.errors ?? {})[0]?.[0] ?? data.message ?? 'The request could not be completed.';
        throw Object.assign(new Error(message), {status: response.status});
    }
    return data;
}

function show(id, text) {
    const node = get(id);
    node.textContent = text;
    node.hidden = !text;
}

function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
}

function syncClearButton() {
    get('clear-source').hidden = !get('source').value || get('source-group').hidden;
}

function updateSource() {
    const platform = state.platform;
    const screen = platforms[platform];
    const instagram = platform === 'instagram';
    const ownerReady = state.catalog.instagram_pro?.available === true;
    const connected = instagram && get('instagram-mode').value === 'instagram_pro' && Boolean(state.instagram);
    const available = state.catalog[platform]?.available;
    const input = get('source');
    input.placeholder = screen.placeholder;
    input.required = !connected;
    get('source-group').hidden = connected;
    get('instagram-edge-group').hidden = !connected;
    get('instagram-mode-pills').hidden = !instagram;
    get('instagram-pro-option').disabled = !state.instagram || !ownerReady;
    get('instagram-pro-pill').disabled = !state.instagram || !ownerReady;
    if (!connected) get('instagram-mode').value = 'instagram';
    for (const pill of document.querySelectorAll('.hero-pill')) {
        pill.classList.toggle('active', pill.dataset.mode === get('instagram-mode').value);
    }
    get('instagram-actions').hidden = !instagram;
    get('instagram-connect').disabled = !ownerReady;
    get('instagram-connect').hidden = Boolean(state.instagram);
    get('instagram-disconnect').hidden = !state.instagram;
    get('instagram-connection-title').textContent = state.instagram ? '@' + state.instagram : 'Private or full account history';
    get('instagram-connection-note').textContent = state.instagram
        ? 'Your full posts, reels, and active stories are available to import.'
        : ownerReady
            ? 'Public profiles work without signing in. Connect your Instagram professional account to import all your posts, reels, and active stories.'
            : 'Public profiles work without signing in. To enable professional account connect (for full history, stories, or own/private media), set INSTAGRAM_APP_ID and INSTAGRAM_SECRET on the server.';
    get('workspace').dataset.platform = platform;
    get('platform-name').textContent = screen.name;
    get('platform-heading').textContent = screen.heading;
    get('platform-description').textContent = screen.intro;
    get('source-label').textContent = screen.label;
    get('source-hint').textContent = connected ? 'Choose which media from your connected Instagram account to import.' : screen.hint;
    get('fetch-media').textContent = screen.action;
    get('fetch-media').disabled = available === false;
    show('provider-status', available === false ? 'API setup required' : available ? (instagram ? 'Public sources available' : 'API ready') : '');
    syncClearButton();
    renderCategoryTabs();
}

function renderCategoryTabs() {
    const screen = platforms[state.platform];
    const bar = get('filter-bar');
    const container = get('category-tabs');
    if (screen.filters.length === 0) {
        bar.hidden = true;
        container.replaceChildren();
        return;
    }
    bar.hidden = false;
    const currentImport = state.user ? state.imports.get(state.id) : (state.platform === 'instagram' ? state.guestImport : null);
    const counts = currentImport?.counts ?? {};
    const active = get('filter').value;
    const tabs = [['', 'All']].concat(screen.filters.map(type => [type, filterLabels[type] ?? type]));
    container.replaceChildren(...tabs.map(([value, label]) => {
        const button = element('button', '', 'category-tab');
        button.type = 'button';
        button.setAttribute('role', 'tab');
        button.setAttribute('aria-selected', String(active === value));
        button.append(document.createTextNode(label));
        const total = value === '' ? counts.all : counts[value];
        if (typeof total === 'number' && (value === '' || total > 0 || active === value)) {
            button.append(element('span', compactCount(total), 'tab-count'));
        }
        button.addEventListener('click', () => {
            if (get('filter').value === value) return;
            get('filter').value = value;
            renderCategoryTabs();
            loadRows().catch(report);
        });
        return button;
    }));
}

function renderProfile() {
    const card = get('profile-card');
    const row = state.user ? state.imports.get(state.id) : (state.platform === 'instagram' ? state.guestImport : null);
    const profile = row?.profile;
    if (!profile || !profile.username) {
        card.hidden = true;
        return;
    }
    card.hidden = false;
    const url = safeLink(profile.url || ('https://www.instagram.com/' + profile.username + '/'));
    const handle = get('profile-handle');
    handle.textContent = '@' + profile.username;
    if (url) {
        handle.href = url;
        get('profile-external').href = url;
        get('profile-external').hidden = false;
    } else {
        handle.removeAttribute('href');
        get('profile-external').hidden = true;
    }
    get('profile-verified').hidden = !profile.is_verified;

    const avatar = get('profile-avatar');
    const fallback = get('profile-avatar-fallback');
    const avatarUrl = safeLink(profile.avatar);
    if (avatarUrl) {
        avatar.src = avatarUrl;
        avatar.hidden = false;
        fallback.hidden = true;
        avatar.onerror = () => {
            avatar.hidden = true;
            fallback.hidden = false;
        };
    } else {
        avatar.hidden = true;
        fallback.textContent = profile.username[0]?.toUpperCase() ?? '@';
        fallback.hidden = false;
    }

    const stats = get('profile-stats');
    const entries = [
        [profile.posts_count, 'posts'],
        [profile.followers_count, 'followers'],
        [profile.following_count, 'following'],
    ].filter(([val]) => typeof val === 'number');
    stats.hidden = entries.length === 0;
    stats.replaceChildren(...entries.map(([val, label]) => {
        const li = element('li');
        li.append(element('strong', compactCount(val)), element('span', label));
        return li;
    }));

    show('profile-name', profile.full_name ?? '');
    show('profile-bio', profile.bio ?? '');
}

async function updateInstagram() {
    const user = state.user;
    const identity = user ? (await request('instagram/connection')).username : null;
    if (user === state.user) {
        state.instagram = identity;
        if (identity && pageQuery.get('instagram') === 'connected' && state.catalog.instagram_pro?.available) {
            get('instagram-mode').value = 'instagram_pro';
        }
        updateSource();
    }
}

function updateAccount() {
    const mode = state.authMode;
    const isLogin = mode === 'login';
    const isRegister = mode === 'register';
    const isForgot = mode === 'forgot';
    const isReset = mode === 'reset';
    get('account').textContent = !state.user ? 'Sign in' : state.user.admin ? 'Admin' : state.user.pro ? 'Pro account' : 'Account';
    get('account-form').hidden = Boolean(state.user) && !isReset;
    get('account-actions').hidden = !state.user || isReset;
    get('account-title').textContent = state.user && !isReset
        ? 'Framekeep account'
        : isRegister ? 'Create your account'
        : isForgot ? 'Forgot your password?'
        : isReset ? 'Set a new password'
        : 'Sign in to Framekeep';
    show('account-description', state.user && !isReset
        ? state.user.email
        : isForgot ? 'Enter your email and we will send a password reset link.'
        : isReset ? 'Choose a new password of at least 10 characters.'
        : '');
    get('email').readOnly = isReset;
    get('password-group').hidden = isForgot;
    get('password').required = !isForgot;
    get('password').autocomplete = isLogin ? 'current-password' : 'new-password';
    get('password').minLength = isRegister || isReset ? 10 : 1;
    get('password-confirm-group').hidden = !isReset;
    get('password-confirmation').required = isReset;
    get('password-confirmation').minLength = isReset ? 10 : 0;
    get('forgot-password').hidden = !isLogin;
    get('change-auth-mode').textContent = isLogin ? 'Create account' : 'Sign in instead';
    get('submit-account').textContent = isRegister ? 'Create account' : isForgot ? 'Send reset link' : isReset ? 'Reset password' : 'Sign in';
}

function renderImports() {
    const options = Array.from(state.imports.values(), row => new Option(
        (row.label || row.source) + ' · ' + row.platform, row.id, false, row.id === state.id,
    ));
    get('imports').replaceChildren(...(options.length ? options : [new Option('No imports yet', '')]));
    get('more-imports').hidden = !state.importsCursor;
}

function renderButtons() {
    const visible = state.rows.filter(row => row.qualities.length);
    get('selection-count').textContent = state.selected.size;
    get('select-visible').disabled = !state.user?.full_access || !visible.length;
    get('select-visible').checked = visible.length > 0 && visible.every(row => state.selected.has(row.id));
    get('download-selected').disabled = !state.user?.full_access || !state.selected.size;
    const row = state.imports.get(state.id);
    get('download-all').hidden = state.platform === 'youtube';
    get('select-visible').closest('.selection-row').hidden = state.platform === 'youtube';
    get('download-all').disabled = !state.user?.full_access || row?.status !== 'completed' || row.platform === 'youtube';
}

function safeLink(value) {
    try {
        const url = new URL(value);
        if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
    } catch {}
    return '';
}

function openPreview(row) {
    state.previewRow = row;
    get('preview-title').textContent = row.type.charAt(0).toUpperCase() + row.type.slice(1) + ' preview';
    const metaParts = [];
    if (typeof row.likes_count === 'number') metaParts.push('♥ ' + compactCount(row.likes_count));
    if (typeof row.comments_count === 'number') metaParts.push('💬 ' + compactCount(row.comments_count));
    const when = relativeTime(row.published_at);
    if (when) metaParts.push(when);
    get('preview-meta').textContent = metaParts.join('  ·  ');

    const stage = get('preview-media');
    const image = safeLink(row.thumbnail);
    if (image) {
        const img = document.createElement('img');
        img.src = image;
        img.referrerPolicy = 'no-referrer';
        img.alt = row.title;
        stage.replaceChildren(img);
    } else {
        stage.replaceChildren(element('p', 'Preview image unavailable.'));
    }

    get('preview-caption').textContent = row.title;
    const original = get('preview-original');
    const link = safeLink(row.permalink);
    if (link) {
        original.href = link;
        original.hidden = false;
    } else {
        original.hidden = true;
    }
    const dl = get('preview-download');
    dl.hidden = !row.qualities.length;
    dl.onclick = () => transfer(row, state.qualities.get(row.id) ?? row.qualities[0].id);
    get('preview-dialog').showModal();
}

function skeletonCard() {
    const card = element('div', '', 'skeleton-card');
    card.append(
        element('div', '', 'skeleton-block skeleton-thumb'),
        element('div', '', 'skeleton-block skeleton-line'),
        element('div', '', 'skeleton-block skeleton-line short'),
        element('div', '', 'skeleton-block skeleton-btn'),
    );
    return card;
}

function mediaCard(row) {
    const card = element('article', '', 'media-card');
    const thumbnail = element('div', '', 'media-thumb');
    const image = safeLink(row.thumbnail);
    if (image) {
        const img = document.createElement('img');
        img.src = image;
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        img.alt = '';
        img.onerror = () => {
            img.remove();
            if (!thumbnail.querySelector('span.thumb-fallback')) {
                thumbnail.prepend(element('span', row.type, 'thumb-fallback'));
            }
        };
        thumbnail.append(img);
    } else {
        thumbnail.append(element('span', row.type, 'thumb-fallback'));
    }

    if (row.type !== 'photo') {
        thumbnail.append(element('span', row.type, 'thumb-badge'));
    }

    const expand = element('button', '⤢', 'thumb-expand');
    expand.type = 'button';
    expand.setAttribute('aria-label', 'Preview ' + row.title);
    expand.addEventListener('click', event => {
        event.stopPropagation();
        openPreview(row);
    });
    thumbnail.append(expand);
    thumbnail.addEventListener('click', () => openPreview(row));

    const body = element('div', '', 'card-body');
    const title = element('a', row.title, 'caption-link');
    const link = safeLink(row.permalink);
    if (link) {
        title.href = link;
        title.target = '_blank';
        title.rel = 'noopener noreferrer';
    }
    body.append(title);

    if (row.qualities.length) {
        const controls = element('div', '', 'media-actions');
        const selectedQuality = state.qualities.get(row.id) ?? row.qualities[0].id;
        let select = null;
        if (row.qualities.length > 1) {
            select = element('select', '', 'quality');
            select.setAttribute('aria-label', 'Download quality for ' + row.title);
            select.replaceChildren(...row.qualities.map(quality => new Option(
                quality.label, quality.id, false, quality.id === selectedQuality,
            )));
            select.addEventListener('change', () => {
                state.qualities.set(row.id, Number(select.value));
                if (state.selected.has(row.id)) state.selected.set(row.id, Number(select.value));
            });
            controls.append(select);
        }

        if (state.user?.full_access) {
            const checkWrap = element('label', '', 'thumb-check');
            const check = element('input');
            check.type = 'checkbox';
            check.checked = state.selected.has(row.id);
            check.setAttribute('aria-label', 'Select ' + row.title);
            checkWrap.addEventListener('click', event => event.stopPropagation());
            check.addEventListener('change', () => {
                const qualityId = select ? Number(select.value) : (state.qualities.get(row.id) ?? row.qualities[0].id);
                if (check.checked) state.selected.set(row.id, qualityId);
                else state.selected.delete(row.id);
                renderButtons();
            });
            checkWrap.append(check);
            thumbnail.append(checkWrap);
        }

        const download = element('button', 'Download', 'ig-download');
        download.type = 'button';
        download.addEventListener('click', () => transfer(row, select ? select.value : selectedQuality));
        controls.append(download);
        body.append(controls);
    } else if (state.platform === 'youtube' && link) {
        const watch = element('a', 'Watch on YouTube', 'button ig-download');
        watch.href = link;
        watch.target = '_blank';
        watch.rel = 'noopener noreferrer';
        const actions = element('div', '', 'media-actions');
        actions.append(watch);
        body.append(actions);
    }

    const statsLeft = element('div', '', 'card-stats-left');
    if (typeof row.likes_count === 'number') statsLeft.append(element('span', '♥ ' + compactCount(row.likes_count)));
    if (typeof row.comments_count === 'number') statsLeft.append(element('span', '💬 ' + compactCount(row.comments_count)));
    const when = relativeTime(row.published_at);
    if (statsLeft.childNodes.length || when) {
        const statsRow = element('div', '', 'card-stats');
        statsRow.append(statsLeft, element('span', when));
        body.append(statsRow);
    }

    card.append(thumbnail, body);
    return card;
}

function transfer(item, quality) {
    const frame = element('iframe');
    frame.hidden = true;
    frame.name = 'download-' + String(Math.random()).slice(2);
    frame.addEventListener('load', () => {
        const content = frame.contentDocument?.body?.textContent?.trim();
        if (content) {
            try { show('notice', JSON.parse(content).message); }
            catch { show('notice', 'The download could not start.'); }
            frame.remove();
        }
    });
    const form = element('form');
    form.method = 'post';
    form.target = frame.name;
    form.hidden = true;
    const isGuest = !state.user && typeof item === 'object' && Boolean(item.download_url);
    form.action = isGuest ? '/api/v1/public/instagram/download' : '/api/v1/media/' + (typeof item === 'object' ? item.id : item) + '/download';
    const fields = isGuest ? {url: item.download_url, _token: csrf.content} : {quality, _token: csrf.content};
    for (const [name, value] of Object.entries(fields)) {
        const field = element('input');
        field.name = name;
        field.value = value;
        form.append(field);
    }
    document.body.append(frame, form);
    form.submit();
    form.remove();
    setTimeout(() => frame.remove(), 900000);
}

function renderMedia() {
    renderProfile();
    renderCategoryTabs();
    const row = state.user ? state.imports.get(state.id) : (state.platform === 'instagram' ? state.guestImport : null);
    const active = ['queued', 'running'].includes(row?.status);
    get('instagram-actions').classList.toggle('attention', Boolean(row?.requires_connection));
    if (state.loading || (active && state.rows.length === 0)) {
        get('gallery').replaceChildren(...Array.from({length: 6}, skeletonCard));
        get('empty').hidden = true;
    } else {
        get('gallery').replaceChildren(...state.rows.map(mediaCard));
        get('empty').hidden = state.rows.length > 0;
    }
    get('load-more').hidden = !state.cursor;
    show('library-summary', !state.user
        ? (row ? (row.label || row.source) + ' · public preview (no sign-in needed)' : state.platform === 'instagram' ? 'Enter a public Instagram username or link above — no password needed.' : 'Sign in and choose a source to start.')
        : row
            ? (active ? 'Fetching media from ' + (row.label || row.source) + '…' : row.status === 'failed' ? 'Import failed' : (row.label || row.source))
            : 'Add a source above to start building your library.');
    show('scope-banner', row?.message ?? '');
    renderButtons();
}

function cursorQuery(cursor, type) {
    const params = new URLSearchParams();
    if (cursor) params.set('cursor', cursor);
    if (type) params.set('type', type);
    return params.size ? '?' + params : '';
}

async function loadRows(append = false) {
    if (!state.user && state.platform === 'instagram' && state.guestImport) {
        const filterType = get('filter').value;
        state.rows = filterType
            ? state.guestImport.items.filter(item => item.type === filterType)
            : state.guestImport.items.slice();
        state.cursor = null;
        renderMedia();
        return;
    }
    if (!state.id) return;
    const version = ++state.version;
    if (!append) {
        state.loading = true;
        renderMedia();
    }
    try {
        const page = await request('imports/' + state.id + '/items' + cursorQuery(append ? state.cursor : null, get('filter').value));
        if (version !== state.version) return;
        state.rows = append ? state.rows.concat(page.data) : page.data;
        state.cursor = page.next_cursor;
    } finally {
        if (version === state.version) {
            state.loading = false;
            renderMedia();
        }
    }
}

async function listImports(append = false) {
    if (!state.user) return;
    const user = state.user;
    const platform = state.platform;
    const query = new URLSearchParams({platform});
    if (append && state.importsCursor) query.set('cursor', state.importsCursor);
    const page = await request('imports?' + query);
    if (user !== state.user || platform !== state.platform) return;
    if (!append) state.imports.clear();
    for (const row of page.data) state.imports.set(row.id, row);
    state.importsCursor = page.next_cursor;
    state.id ??= page.data[0]?.id ?? null;
    renderImports();
    if (!append) await loadRows();
}

async function monitor() {
    const row = state.imports.get(state.id);
    if (!state.user || !['queued', 'running'].includes(row?.status)) return;
    const current = await request('imports/' + row.id);
    if (row.id !== state.id || !state.user) return;
    state.imports.set(row.id, current);
    renderImports();
    if (current.pages !== row.pages && state.rows.length <= 30) await loadRows();
    renderMedia();
}

async function zip(selection) {
    show('export-message', 'Preparing your archive…');
    get('export-status').hidden = false;
    get('export-link').hidden = true;
    const user = state.user;
    try {
        let task = await request('exports', 'POST', selection);
        while (user === state.user && ['queued', 'running'].includes(task.status)) {
            await new Promise(resolve => setTimeout(resolve, 2500));
            if (user !== state.user) return;
            task = await request('exports/' + task.id);
        }
        if (user !== state.user) return;
        show('export-message', task.message ?? (task.status === 'completed' ? 'Your archive is ready.' : 'The export did not complete.'));
        get('export-link').href = '/api/v1/exports/' + task.id + '/download';
        get('export-link').hidden = task.status !== 'completed';
    } catch (error) {
        if (user === state.user) show('export-message', error.message);
    }
}

const report = error => show('notice', error.message);

get('source').addEventListener('input', syncClearButton);
get('clear-source').addEventListener('click', () => {
    get('source').value = '';
    syncClearButton();
    get('source').focus();
});
for (const pill of document.querySelectorAll('.hero-pill')) {
    pill.addEventListener('click', () => {
        if (pill.disabled) return;
        get('instagram-mode').value = pill.dataset.mode;
        updateSource();
    });
}
get('instagram-mode').addEventListener('change', updateSource);

for (const tab of document.querySelectorAll('.platform-tab')) {
    tab.addEventListener('click', () => {
        if (state.platform === tab.dataset.platform) return;
        document.querySelector('.platform-tab[aria-current]').removeAttribute('aria-current');
        tab.setAttribute('aria-current', 'page');
        state.version++;
        Object.assign(state, {platform: tab.dataset.platform, guestImport: null, id: null, rows: [], cursor: null, importsCursor: null, loading: false});
        state.imports.clear();
        get('source').value = '';
        get('filter').value = '';
        show('source-result', '');
        updateSource();
        renderImports();
        renderMedia();
        listImports().catch(report);
    });
}
get('account').addEventListener('click', () => { updateAccount(); get('account-dialog').showModal(); });
get('plans').addEventListener('click', () => get('plans-dialog').showModal());
for (const close of document.querySelectorAll('[data-close]')) close.onclick = () => close.closest('dialog').close();
get('change-auth-mode').onclick = () => {
    state.authMode = state.authMode === 'login' ? 'register' : 'login';
    state.resetToken = null;
    updateAccount();
    show('account-message', '');
};
get('forgot-password').onclick = () => {
    state.authMode = 'forgot';
    updateAccount();
    show('account-message', '');
};
get('account-form').onsubmit = async event => {
    event.preventDefault();
    get('submit-account').disabled = true;
    try {
        if (state.authMode === 'forgot') {
            const result = await request('password/forgot', 'POST', {email: get('email').value});
            show('account-message', result.message);
            return;
        }
        if (state.authMode === 'reset') {
            const email = get('email').value;
            const result = await request('password/reset', 'POST', {
                email,
                token: state.resetToken ?? '',
                password: get('password').value,
                password_confirmation: get('password-confirmation').value,
            });
            if (result.csrf_token) csrf.content = result.csrf_token;
            state.user = null;
            state.resetToken = null;
            state.authMode = 'login';
            get('account-form').reset();
            get('email').value = email;
            updateAccount();
            show('account-message', result.message);
            return;
        }
        const result = await request('session/' + (state.authMode === 'register' ? 'register' : 'login'), 'POST',
            {email: get('email').value, password: get('password').value});
        csrf.content = result.csrf_token;
        state.user = result.user;
        state.guestImport = null;
        state.authMode = 'login';
        get('account-form').reset();
        show('account-message', '');
        updateAccount();
        get('account-dialog').close();
        await updateInstagram();
        await listImports();
        renderMedia();
    } catch (error) { show('account-message', error.message); }
    finally { get('submit-account').disabled = false; }
};
get('logout').onclick = async () => {
    try {
        csrf.content = (await request('session/logout', 'POST')).csrf_token;
        state.user = null;
        state.instagram = null;
        state.version++;
        state.imports.clear();
        state.selected.clear();
        state.qualities.clear();
        Object.assign(state, {guestImport: null, rows: [], id: null, cursor: null, importsCursor: null, loading: false});
        get('export-status').hidden = true;
        get('account-dialog').close();
        updateAccount();
        updateSource();
        renderImports();
        renderMedia();
    } catch (error) { show('account-message', error.message); }
};
get('source-form').onsubmit = async event => {
    event.preventDefault();
    const workspace = state.platform;
    const platform = workspace === 'instagram' ? get('instagram-mode').value : workspace;
    if (!state.user && platform !== 'instagram') {
        get('account').click();
        return;
    }
    const submit = event.submitter;
    submit.disabled = true;
    try {
        if (!state.user && platform === 'instagram') {
            state.loading = true;
            state.rows = [];
            state.cursor = null;
            get('filter').value = '';
            show('source-result', '');
            renderMedia();
            const result = await request('public/instagram/lookup', 'POST', {source: get('source').value});
            if (state.platform !== workspace) return;
            state.guestImport = result;
            state.loading = false;
            await loadRows();
            return;
        }
        const source = platform === 'instagram_pro' ? get('instagram-edge').value : get('source').value;
        const row = await request('imports', 'POST', {platform, source});
        if (state.platform !== workspace) return;
        const fresh = await request('imports/' + row.id).catch(() => row);
        state.imports.set(fresh.id, fresh);
        state.id = fresh.id;
        state.rows = [];
        state.cursor = null;
        get('filter').value = '';
        show('source-result', '');
        renderImports();
        await loadRows();
    } catch (error) {
        state.loading = false;
        show('source-result', error.message);
        renderMedia();
    }
    finally { submit.disabled = state.catalog[state.platform]?.available === false; }
};
get('imports').onchange = () => {
    state.id = Number(get('imports').value) || null;
    state.rows = [];
    state.cursor = null;
    get('filter').value = '';
    renderMedia();
    loadRows().catch(report);
};
get('filter').onchange = () => loadRows().catch(report);
get('load-more').onclick = () => loadRows(true).catch(report);
get('more-imports').onclick = () => listImports(true).catch(report);
get('select-visible').onchange = event => {
    for (const row of state.rows) {
        if (!row.qualities.length) continue;
        if (event.target.checked) state.selected.set(row.id, state.qualities.get(row.id) ?? row.qualities[0].id);
        else state.selected.delete(row.id);
    }
    renderMedia();
};
get('download-selected').onclick = () => zip({items: Array.from(state.selected, ([id, quality]) => ({id, quality}))});
get('download-all').onclick = () => zip({import_id: state.id});
get('instagram-connect').onclick = async () => {
    if (!state.user) { get('account').click(); return; }
    try { location.assign((await request('session/instagram/connect', 'POST')).url); }
    catch (error) { show('source-result', error.message); }
};
get('instagram-disconnect').onclick = async () => {
    try { await request('session/instagram', 'DELETE'); await updateInstagram(); }
    catch (error) { show('source-result', error.message); }
};
for (const button of document.querySelectorAll('[data-gateway]')) button.onclick = async () => {
    if (!state.user) {
        get('plans-dialog').close();
        get('account').click();
        return;
    }
    button.disabled = true;
    try { location.assign((await request('checkout', 'POST', {plan: 'pro-annual', gateway: button.dataset.gateway})).url); }
    catch (error) { show('checkout-status', error.message); }
    finally { button.disabled = false; }
};

request('catalog').then(data => {
    state.catalog = Object.fromEntries(data.platforms.map(platform => [platform.id, platform]));
    get('checkout-gateways').hidden = !data.checkout_enabled;
    for (const button of document.querySelectorAll('[data-gateway]')) button.hidden = !data.test_gateways?.includes(button.dataset.gateway);
    show('checkout-status', data.checkout_enabled ? 'Test mode. Use test payment details.' : 'Checkout is currently disabled.');
    const instagramStatus = pageQuery.get('instagram');
    if (instagramStatus && state.catalog.instagram_pro.available) {
        const message = {
            connected: 'Instagram is connected.',
            cancelled: 'The connection was canceled.',
            expired: 'The connection expired. Start again.',
            failed: 'Instagram could not connect your account.',
        }[instagramStatus];
        if (message) show('source-result', message);
        if (instagramStatus === 'connected' && state.instagram) get('instagram-mode').value = 'instagram_pro';
    }
    updateSource();
}).catch(report);
if (pageQuery.get('payment') === 'awaiting') show('notice', 'Test checkout returned. Pro access updates after the gateway confirms payment.');
if (pageQuery.get('payment') === 'cancelled') show('notice', 'Test checkout was canceled.');
const resetToken = pageQuery.get('reset_token');
const resetEmail = pageQuery.get('email');
if (resetToken && resetEmail) {
    state.authMode = 'reset';
    state.resetToken = resetToken;
    get('email').value = resetEmail;
    const cleanUrl = new URL(location.href);
    cleanUrl.searchParams.delete('reset_token');
    cleanUrl.searchParams.delete('email');
    history.replaceState(null, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
    updateAccount();
    get('account-dialog').showModal();
}
request('me').then(async user => {
    state.user = user;
    updateAccount();
    await updateInstagram();
    await listImports();
    renderMedia();
}).catch(error => { if (error.status !== 401) report(error); });
setInterval(() => monitor().catch(report), 3500);
