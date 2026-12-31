// A full-screen, swipeable feed. Up and down change the dance; sideways switches between the dance and its lesson.
(() => {
  const START_OFFSET = { dance: 10, live: 0, teaching: 0 }; // Dances open with a title card, so skip past it.
  const SLOTS = 3; // One player each for the previous, current and next dance.
  const NUDGE_FIRST = 2500, NUDGE_AGAIN = 15000, NUDGE_LINGER = 45000;
  const iconOf = (selector) => document.querySelector('.header-tools > ' + selector + ' svg').outerHTML;
  const DIAL_ICON = iconOf('.dial-link'), TV_ICON = iconOf('.tv-link');
  const VIDEO_SHAPE = 4 / 3;
  const LONG_NAME = 22; // Characters. Longer names use a smaller, still large, size.
  const OVERSCAN = 1.02; // Old tapes have ragged edges.
  const PLAYER_MARGIN = 0.3; // Extra player height above and below the picture, clipped off along with the title YouTube flashes there.
  const REVEAL_DELAY = 650; // Lets the first frames settle before the still fades.
  const WARM_RATE = 0.25; // The next dance idles muted and slow: resuming a paused video flashes YouTube's pause icon for 3 seconds.
  const WARM_DRIFT = 5; // Seconds a waiting dance may drift before it restarts on arrival.
  const GUARD_EVERY = 700, GUARD_TRIES = 8; // How often, and how many times, a stalled video is started again.
  const PINCH = 1.18; // How far two fingers must spread or close to change the picture size.
  const framing = window.VIDEO_FRAMING || {};
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  const svg = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
  const ICONS = {
    talk: svg('M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.7A8.4 8.4 0 1 1 21 11.5Z'),
    muted: svg('M11 4 5 9H2v6h3l6 5zM16 9l6 6m0-6-6 6'),
    loud: svg('M11 4 5 9H2v6h3l6 5zM15 8q4 4 0 8m4-11q7 7 0 14'),
    expand: svg('M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7'),
    shrink: svg('M19 11h-6V5m0 6 7-7M5 13h6v6m0-6-7 7'),
    full: svg('M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5'),
    unfull: svg('M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5'),
    play: svg('m8 4 13 8-13 8z'),
    up: svg('m5 15 7-7 7 7'),
    grid: svg('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'),
  };

  const feed = element('section', 'feed');
  feed.id = 'feed';
  feed.hidden = true;
  feed.tabIndex = -1;
  feed.innerHTML = `<div class="feed-backdrop" aria-hidden="true"><div class="room-skirt"></div><div class="room-ground"><canvas class="room-floor" width="900" height="900"></canvas><div class="room-shine"></div></div><img class="room-mirror" alt=""><div class="room-lift"></div></div><div class="feed-column">
    <div class="feed-stage"></div>
    <header class="feed-top"><a class="feed-logo" href="#tv">${window.nissimLogo('dark')}</a>
      <div class="feed-tabs" role="group"><button data-kind="0"></button><button data-kind="1"></button></div>
      <div class="feed-links"><a class="feed-dial" href="#dial">${DIAL_ICON}</a><a class="feed-tv" href="#tv" aria-label="Nissim TV" title="Nissim TV">${TV_ICON}</a><button class="find-open"></button><button class="feed-language"></button><a class="feed-library" href="#collection">${ICONS.grid}</a></div></header>
    <div class="feed-hint" aria-hidden="true">${ICONS.up}<span></span></div>
    <div class="feed-actions"><div class="feed-save"></div><div class="feed-pass"></div><button class="feed-talk">${ICONS.talk}</button><button class="feed-sound"></button></div>
    <button class="feed-round feed-fit"></button>
    <button class="feed-round feed-full"></button>
    <div class="feed-status" role="status"></div></div>`;
  document.body.append(feed);
  const q = (s) => feed.querySelector(s);
  const column = q('.feed-column'), stage = q('.feed-stage');

  let queue = [], at = 0, lesson = false, active = false, muted = true, paused = false, whole = read('feed-whole', true);
  let nudgeTimer, nudges = 0, swiped = read('feed-swiped', false), failures = 0, epoch = 0;

  const entryFor = (g, allowLessonOnly = false) => {
    const options = featuredRecordings(g);
    const dance = options.find((v) => v.type !== 'teaching');
    if (!dance && allowLessonOnly) return { g, dance: options[0], lesson: null, lessonOnly: true };
    return dance && { g, dance, lesson: options.find((v) => v.type === 'teaching') || null };
  };
  function shuffle(list) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  const mod = (i) => ((i % queue.length) + queue.length) % queue.length;
  const item = (i = at) => queue[mod(i)];
  const recording = (i = at) => (i === at && lesson && item(i).lesson) || item(i).dance;
  const side = () => (lang === 'he' ? -1 : 1); // The lesson waits on the side the language reads towards.
  const still = (id) => 'https://i.ytimg.com/vi/' + encodeURIComponent(id) + '/hq2.jpg';

  // Each slot keeps one YouTube player for good, because moving an iframe in the page reloads it.
  const slots = Array.from({ length: SLOTS }, () => {
    const tile = element('article', 'feed-tile');
    tile.innerHTML = `<div class="feed-pair"><div class="feed-still"><img alt=""></div><div class="feed-still"><img alt=""></div><div class="feed-video"><div class="feed-player"></div></div></div>
      <button class="feed-pause" tabindex="-1" aria-hidden="true">${ICONS.play}</button><div class="feed-shade"></div><div class="feed-caption"><h2></h2><p class="feed-by"></p><p class="feed-about"></p></div>`;
    stage.append(tile);
    return { tile, pair: tile.querySelector('.feed-pair'), stills: [...tile.querySelectorAll('.feed-still')], video: tile.querySelector('.feed-video'),
      api: null, ready: false, index: null, id: null, wanted: null, playing: false, watchdog: 0 };
  });
  const slotOf = (i) => slots[((i % SLOTS) + SLOTS) % SLOTS];

  // Fill the screen around the dancers, cropping away any black bars recorded into the tape.
  function frame(box, id, margin = 0) {
    const W = column.clientWidth, H = column.clientHeight;
    const [focus = 50, top = 0, bottom = 0] = framing[id] || [];
    const visible = 1 - (top + bottom) / 100;
    const height = whole ? Math.min(H, W / VIDEO_SHAPE) : Math.max(H / visible, W / VIDEO_SHAPE) * OVERSCAN, width = height * VIDEO_SHAPE;
    const left = whole ? (W - width) / 2 : Math.min(0, Math.max(W - width, W / 2 - (width * focus) / 100));
    const y = whole ? (H - height) / 2 : (H - height * visible) / 2 - (height * top) / 100;
    const extra = height * margin;
    Object.assign(box.style, { width: width + 'px', height: height + 2 * extra + 'px', transform: `translate(${left}px,${y - extra}px)`, clipPath: `inset(${extra}px 0)` });
  }
  const frameSlot = (slot) => {
    if (slot.index === null) return;
    const e = item(slot.index);
    frame(slot.stills[0].firstElementChild, e.dance.id);
    if (e.lesson) frame(slot.stills[1].firstElementChild, e.lesson.id);
    frame(slot.video.firstElementChild, slot.id || e.dance.id, PLAYER_MARGIN);
  };

  function fill(slot, index) {
    if (slot.index === index) return;
    const e = item(index);
    Object.assign(slot, { index, id: null, playing: false });
    slot.tile.classList.remove('is-playing');
    slot.stills[0].firstElementChild.src = still(e.dance.id);
    if (e.lesson) slot.stills[1].firstElementChild.src = still(e.lesson.id);
    else slot.stills[1].firstElementChild.removeAttribute('src');
    caption(slot);
    frameSlot(slot);
    // A recycled slot jumps between the ends of the stack, which should never be visible.
    slot.tile.classList.add('is-placing');
    requestAnimationFrame(() => requestAnimationFrame(() => slot.tile.classList.remove('is-placing')));
  }
  function caption(slot) {
    if (slot.index === null) return;
    const { g, dance } = item(slot.index);
    const heading = slot.tile.querySelector('h2');
    heading.textContent = title(g);
    heading.classList.toggle('is-long', title(g).length > LONG_NAME);
    const year = g.records.find((v) => v.year)?.year;
    slot.tile.querySelector('.feed-by').textContent = name(dance);
    slot.tile.querySelector('.feed-about').textContent = [shape(dance), year].filter(Boolean).join(', ');
  }
  function place(dx = 0, dy = 0) {
    const H = column.clientHeight;
    for (const slot of slots) {
      if (slot.index === null) continue;
      const o = slot.index - at, open = !o && lesson;
      slot.tile.style.transform = `translateY(${o * H + dy}px)`;
      slot.tile.inert = !!o;
      slot.stills[1].style.left = side() * 100 + '%';
      slot.pair.style.transform = `translateX(calc(${open ? -side() * 100 : 0}% + ${o ? 0 : dx}px))`;
    }
  }

  function load(slot, id, play) {
    slot.wanted = { id, play };
    if (!slot.ready) return;
    if (play) slot.tile.classList.remove('is-playing');
    if (slot.id !== id) {
      slot.id = id;
      slot.playing = false;
      const e = item(slot.index), isLesson = e.lesson?.id === id;
      slot.video.style.left = isLesson ? side() * 100 + '%' : '0';
      frameSlot(slot);
      slot.api.mute();
      slot.api.loadVideoById({ videoId: id, startSeconds: START_OFFSET[isLesson ? 'teaching' : e.dance.type] || 0 });
    } else if (play) resume(slot);
    if (play) sound(slot);
  }
  const startOf = (slot) => (item(slot.index).lesson?.id === slot.id ? 0 : START_OFFSET[item(slot.index).dance.type] || 0);
  function resume(slot) {
    const start = startOf(slot), drift = slot.api.getCurrentTime() - start;
    slot.api.setPlaybackRate(1);
    if (drift > WARM_DRIFT || drift < -1) slot.api.seekTo(start, true);
    if (slot.api.getPlayerState() === 1) started(slot, 0);
    else slot.api.playVideo();
  }
  function started(slot, delay) {
    const { id } = slot;
    slot.playing = true;
    failures = 0;
    clearTimeout(slot.watchdog);
    q('.feed-status').textContent = '';
    setTimeout(() => { if (slot.id === id && slot.playing) slot.tile.classList.add('is-playing'); }, delay);
    preload();
  }
  // An iPhone allows sound only on players touched by a tap, so one tap on the sound button unlocks the waiting ones too.
  function unlockSound() {
    for (const slot of slots) {
      if (slot.index === at || !slot.ready || !slot.id) continue;
      slot.api.unMute();
      slot.api.mute();
    }
  }
  function sound(slot) {
    if (!slot.ready) return;
    muted ? slot.api.mute() : slot.api.unMute();
    keepPlaying(slot);
  }
  function playSilently(slot) {
    muted = true;
    slot.api.mute();
    slot.api.playVideo();
    controls();
  }
  // Phones may refuse sound, or stall, on a video that was not itself tapped. Playing silently beats stopping.
  function keepPlaying(slot) {
    const { id } = slot, run = epoch;
    let steady = 0, stalled = 0;
    clearInterval(slot.guard);
    slot.guard = setInterval(() => {
      if (run !== epoch || slot.index !== at || slot.id !== id || paused || steady > 2 || stalled > GUARD_TRIES) return clearInterval(slot.guard);
      if (document.hidden) return;
      const state = slot.api.getPlayerState();
      if (state === 1) return void steady++;
      steady = 0;
      if (state === 0 || state === 3) return; // Ended or buffering: YouTube moves on by itself.
      stalled++;
      if (!muted && (state === 2 || stalled > 3)) return playSilently(slot);
      slot.api.playVideo();
    }, GUARD_EVERY);
  }
  function onState(slot, state) {
    const current = slot.index === at && active;
    const loaded = slot.api.getVideoData?.()?.video_id;
    if (loaded && loaded !== slot.id) return;
    if (state === 1) {
      if (active && slot.index > at) return slot.api.setPlaybackRate(WARM_RATE);
      if (!current || paused) return slot.api.pauseVideo();
      if (slot.api.getPlaybackRate() !== 1) slot.api.setPlaybackRate(1);
      started(slot, REVEAL_DELAY);
    } else if (state === 0 && current) lesson ? slot.api.seekTo(0, true) : move(1);
  }
  function skipBroken(slot) {
    if (slot.index !== at || !active) return;
    if (++failures >= 4) {
      q('.feed-status').textContent = t('הסרטונים לא נטענים. בדקו את החיבור לאינטרנט.', 'Videos aren’t loading. Check your internet connection.');
      return;
    }
    if (lesson) return showLesson(false);
    move(1);
  }
  function createPlayers() {
    const run = epoch;
    loadYouTubeAPI().then((YT) => {
      if (run !== epoch) return;
      for (const slot of slots) {
        const mount = element('div');
        slot.video.firstElementChild.replaceChildren(mount);
        slot.api = new YT.Player(mount, {
          host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%',
          playerVars: { playsinline: 1, controls: 0, disablekb: 1, rel: 0, fs: 0, iv_load_policy: 3, origin: location.origin },
          events: {
            onReady: () => {
              if (run !== epoch) return;
              slot.ready = true;
              const f = slot.api.getIframe();
              f.allow = 'autoplay; encrypted-media; picture-in-picture';
              f.tabIndex = -1;
              if (slot.wanted) load(slot, slot.wanted.id, slot.wanted.play);
            },
            onStateChange: (e) => run === epoch && onState(slot, e.data),
            onError: () => run === epoch && skipBroken(slot),
            onAutoplayBlocked: () => {
              if (run !== epoch || slot.index !== at) return;
              if (!muted) return playSilently(slot);
              paused = true;
              controls();
            },
          },
        });
      }
    }).catch(() => {
      if (run === epoch) q('.feed-status').textContent = t('לא ניתן להתחבר ליוטיוב.', 'Can’t connect to YouTube.');
    });
  }
  function preload() {
    if (navigator.connection?.saveData) return;
    // Players waiting ahead: the next dance, and at the very start the one after it, so the sound button can unlock all three.
    for (const slot of slots) if (slot.index > at) load(slot, item(slot.index).dance.id, false);
  }

  function show() {
    for (const i of at ? [at - 1, at, at + 1] : [0, 1, 2]) fill(slotOf(i), i);
    for (const slot of slots) if (slot.index === at - 1 && slot.ready && slot.id) slot.api.pauseVideo();
    const slot = slotOf(at), id = recording().id;
    place();
    controls();
    load(slot, id, !paused);
    clearTimeout(slot.watchdog);
    slot.watchdog = setTimeout(() => { if (slot.index === at && !slot.playing && !paused && slot.ready) skipBroken(slot); }, 15000);
    q('.room-mirror').src = still(id);
    window.feedRoom?.(at);
    history.replaceState(null, '', '#feed/' + id);
    planNudge();
  }
  function remember() {
    recent = [item().g.key, ...recent.filter((k) => k !== item().g.key)].slice(0, 40);
    write('recent', recent);
  }
  function move(step) {
    if (!active) return;
    // The slot left behind returns to the dance, so coming back never lands on a lesson.
    at += step;
    lesson = false;
    paused = false;
    show();
    remember();
  }
  function userMove(step) {
    swiped = true;
    write('feed-swiped', true);
    failures = 0;
    move(step);
  }
  function showLesson(open) {
    if (item().lessonOnly) return place();
    if (open && !item().lesson) {
      place();
      q('.feed-status').textContent = t('אין עדיין לימוד לריקוד הזה', 'No lesson for this dance yet');
      setTimeout(() => (q('.feed-status').textContent = ''), 2200);
      return;
    }
    if (open === lesson) return place();
    lesson = open;
    paused = false;
    show();
  }
  // A searched dance plays next in line, with the one being watched just behind it.
  function playDance(g) {
    const current = item();
    if (current.g === g) return paused ? toggle() : undefined;
    queue = [entryFor(g, true), ...queue.filter((e) => e.g !== g && e !== current), current];
    for (const slot of slots) slot.index = null;
    at = 0;
    lesson = paused = false;
    failures = 0;
    show();
  }
  document.addEventListener('nissim-play-dance', (e) => {
    const g = active && dances.find((d) => d.key === e.detail.key);
    if (g) playDance(g);
  });
  function toggle() {
    paused = !paused;
    const slot = slotOf(at);
    if (slot.ready) paused ? slot.api.pauseVideo() : slot.api.playVideo();
    controls();
    planNudge();
  }

  function planNudge() {
    clearTimeout(nudgeTimer);
    feed.classList.remove('is-nudging');
    if (lesson || paused || nudges >= (swiped ? 3 : 5)) return;
    nudgeTimer = setTimeout(() => {
      if (!active || paused || lesson || document.hidden) return;
      nudges++;
      feed.classList.add('is-nudging');
      nudgeTimer = setTimeout(() => { feed.classList.remove('is-nudging'); if (!swiped) planNudge(); }, 3400);
    }, swiped ? NUDGE_LINGER : nudges ? NUDGE_AGAIN : NUDGE_FIRST);
  }

  function label(el, text) { el.setAttribute('aria-label', text); el.title = text; }
  function controls() {
    const e = item();
    feed.classList.toggle('is-paused', paused);
    feed.classList.toggle('is-whole', whole);
    const [dance, learn] = feed.querySelectorAll('.feed-tabs button');
    dance.textContent = t('ריקוד', 'Dance');
    learn.textContent = t('לימוד', 'Lesson');
    dance.setAttribute('aria-pressed', !lesson && !e.lessonOnly);
    learn.setAttribute('aria-pressed', lesson || !!e.lessonOnly);
    dance.disabled = !!e.lessonOnly;
    learn.disabled = !e.lesson && !e.lessonOnly;
    q('.feed-hint span').textContent = t('החליקו למעלה לריקוד הבא', 'Swipe up for the next dance');
    q('.feed-save').replaceChildren(favorite(e.g));
    q('.feed-pass').replaceChildren(shareButton(e.g, () => recording().id));
    if (q('.feed-talk')) label(q('.feed-talk'), t('תגובות', 'Comments')); // Absent while comments have no service to keep them.
    q('.feed-fit').innerHTML = whole ? ICONS.expand : ICONS.shrink;
    label(q('.feed-fit'), whole ? t('מילוי המסך', 'Fill the screen') : t('התמונה המלאה', 'Show the whole picture'));
    q('.feed-full').innerHTML = full ? ICONS.unfull : ICONS.full;
    label(q('.feed-full'), full ? t('יציאה ממסך מלא', 'Exit full screen') : t('מסך מלא', 'Full screen'));
    q('.feed-sound').innerHTML = muted ? ICONS.muted : ICONS.loud;
    q('.feed-sound').classList.toggle('is-muted', muted);
    label(q('.feed-sound'), muted ? t('הפעלת קול', 'Turn sound on') : t('השתקה', 'Mute'));
    q('.feed-language').textContent = t('EN', 'עב');
    label(q('.feed-language'), t('Switch to English', 'מעבר לעברית'));
    label(q('.feed-library'), t('ספריית הריקודים', 'Dance library'));
    label(q('.feed-logo'), 'Nissim TV');
    label(q('.feed-dial'), t('מכונת הזמן לריקודים', 'Dance Time Machine'));
    feed.setAttribute('aria-label', t('פיד ריקודים', 'Dance feed'));
    syncFavorites();
  }

  // Gestures. A transparent layer over the player receives them, since iframes swallow touches. A swipe may also begin on a button.
  let drag = null, pinch = null, wheelLock = 0;
  const fingers = new Map();
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  column.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    if (e.isPrimary) fingers.clear();
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) {
      drag = null;
      pinch = { from: spread(), done: false };
      feed.classList.remove('is-dragging');
      return place();
    }
    if (!e.isPrimary) return;
    pinch = null;
    drag = { x: e.clientX, y: e.clientY, axis: null, time: e.timeStamp, onVideo: stage.contains(e.target) };
    if (drag.onVideo) stage.setPointerCapture(e.pointerId);
    if (drag.onVideo) feed.classList.remove('is-nudging'); // On a button this waits for a swipe, or the button would shift away mid-tap.
  });
  column.addEventListener('pointermove', (e) => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && fingers.size === 2 && !pinch.done) {
      const ratio = spread() / pinch.from;
      if (ratio < PINCH && ratio > 1 / PINCH) return;
      pinch.done = true;
      return setWhole(ratio < 1);
    }
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.axis && Math.hypot(dx, dy) > 9) drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (!drag.axis) return;
    if (!drag.onVideo && !stage.hasPointerCapture(e.pointerId)) stage.setPointerCapture(e.pointerId); // The button under the finger is no longer being pressed.
    feed.classList.remove('is-nudging');
    feed.classList.add('is-dragging');
    const towards = dx * side() < 0; // Pulling the other pane into view.
    const free = lesson ? !towards : towards && item().lesson;
    drag.axis === 'x' ? place(free ? dx : dx * 0.18, 0) : place(0, dy);
  });
  const release = (e) => {
    fingers.delete(e.pointerId);
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, { axis, time, onVideo } = drag, quick = e.timeStamp - time < 260;
    drag = null;
    feed.classList.remove('is-dragging');
    if (e.type === 'pointercancel') return place();
    if (!axis) return onVideo ? toggle() : undefined;
    const far = (d, size) => Math.abs(d) > (quick ? 32 : size * 0.18);
    if (axis === 'y' && far(dy, column.clientHeight)) return userMove(dy < 0 ? 1 : -1);
    if (axis === 'x' && far(dx, column.clientWidth)) return showLesson(dx * side() < 0);
    place();
  };
  column.addEventListener('pointerup', release);
  column.addEventListener('pointercancel', release);
  column.addEventListener('dragstart', (e) => e.preventDefault());
  // Safari would otherwise magnify the whole page, or show all its tabs. It has to be told from the very first movement.
  const magnified = () => (window.visualViewport?.scale || 1) > 1.01; // A page already magnified must stay free to shrink back.
  const claim = (e) => {
    if (magnified() || !e.cancelable || (e.type === 'touchstart' && e.touches.length < 2)) return;
    e.preventDefault();
  };
  for (const type of ['touchstart', 'touchmove', 'gesturestart', 'gesturechange']) feed.addEventListener(type, claim, { passive: false });
  feed.addEventListener('wheel', (e) => {
    e.preventDefault();
    const now = Date.now(), sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY), d = sideways ? e.deltaX : e.deltaY;
    const settled = now - wheelLock > 160; // Trackpads keep sending momentum, so wait for a pause.
    wheelLock = now;
    if (!settled || Math.abs(d) < 4) return;
    sideways ? showLesson(d * side() > 0) : userMove(d > 0 ? 1 : -1);
  }, { passive: false });
  document.addEventListener('keydown', (e) => {
    if (!active || document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return;
    const onButton = e.target.closest?.('button,a');
    const actions = { ArrowDown: () => userMove(1), ArrowUp: () => userMove(-1), ArrowRight: () => showLesson(side() > 0), ArrowLeft: () => showLesson(side() < 0),
      m: () => q('.feed-sound').click(), ' ': onButton ? null : toggle };
    if (!actions[e.key]) return;
    e.preventDefault();
    actions[e.key]();
  });
  feed.querySelectorAll('.feed-tabs button').forEach((b) => (b.onclick = () => showLesson(b.dataset.kind === '1')));
  q('.feed-sound').onclick = () => {
    muted = !muted;
    if (paused) toggle();
    sound(slotOf(at));
    if (!muted) unlockSound();
    controls();
  };
  function setWhole(next) {
    if (next === whole) return;
    whole = next;
    write('feed-whole', whole);
    slots.forEach(frameSlot);
    controls();
  }
  q('.feed-fit').onclick = () => setWhole(!whole);
  // Full screen clears everything off the picture. Where the browser can, it also hides its own bars (iPhone Safari cannot).
  let full = false;
  function setFull(next) {
    if (next === full) return;
    full = next;
    feed.classList.toggle('is-full', full);
    if (full) feed.requestFullscreen?.().catch(() => {}); // The cleared screen already works if the browser says no.
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    controls();
  }
  q('.feed-full').onclick = () => setFull(!full);
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) setFull(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setFull(false); });
  q('.feed-talk').onclick = () => document.dispatchEvent(new CustomEvent('nissim-open-comments', { detail: { key: item().g.key, video: recording().id } }));
  q('.feed-language').onclick = changeLanguage;
  document.addEventListener('nissim-language-change', () => {
    if (!active) return;
    slots.forEach((slot) => { caption(slot); if (slot.id && item(slot.index).lesson?.id === slot.id) slot.video.style.left = side() * 100 + '%'; });
    place();
    controls();
  });
  document.addEventListener('visibilitychange', () => {
    if (!active) return;
    for (const slot of [slotOf(at), slotOf(at + 1)]) {
      if (!slot.ready || !slot.id || (paused && slot.index === at)) continue;
      document.hidden ? slot.api.pauseVideo() : slot.api.playVideo();
    }
  });
  new ResizeObserver(() => { if (active) { slots.forEach(frameSlot); place(); } }).observe(column);

  function launch(id) {
    active = true;
    epoch++;
    // A new random order every time, with dances watched lately at the back.
    const mixed = shuffle(dances.map((g) => entryFor(g)).filter(Boolean)), watched = (e) => recent.includes(e.g.key);
    queue = [...mixed.filter((e) => !watched(e)), ...mixed.filter(watched)];
    const linked = id && dances.find((g) => g.records.some((v) => v.id === id));
    if (linked) queue = [entryFor(linked, true), ...queue.filter((e) => e.g !== linked)];
    at = 0;
    lesson = !!id && item().lesson?.id === id;
    paused = false;
    muted = true;
    nudges = failures = 0;
    show();
    remember();
    createPlayers();
    feed.focus({ preventScroll: true });
  }
  function leave() {
    setFull(false);
    active = false;
    epoch++;
    clearTimeout(nudgeTimer);
    for (const slot of slots) {
      clearTimeout(slot.watchdog);
      clearInterval(slot.guard);
      slot.api?.destroy?.();
      Object.assign(slot, { api: null, ready: false, index: null, id: null, wanted: null, playing: false });
      slot.tile.classList.remove('is-playing');
    }
  }
  const covered = () => [document.querySelector('.site-header'), document.querySelector('main'), document.querySelector('body > footer'), document.querySelector('.skip')];
  // The address follows the dance on screen so it can be shared, but refreshing the page should bring a new one.
  let refreshed = performance.getEntriesByType('navigation')[0]?.type === 'reload';
  function route() {
    const match = /^(?:#feed(?:\/([\w-]{11}))?)?$/.exec(location.hash), open = !!match;
    feed.hidden = !open;
    document.body.classList.toggle('in-feed', open);
    for (const el of covered()) if (el) el.inert = open;
    if (active) leave();
    if (!open) return void (refreshed = false);
    $('libraryMenu').open = false;
    launch(refreshed ? undefined : match[1]);
    refreshed = false;
  }
  addEventListener('hashchange', route);
  route();
})();
