(() => {
  const year = (g) => g.records.find((r) => r.year)?.year || 0;
  const list = dances
    .slice()
    .sort((a, b) => (year(a) || 9999) - (year(b) || 9999) || b.main.vn - a.main.vn);
  const years = [...new Set(list.map(year))],
    first = years.map((y) => list.findIndex((g) => year(g) === y));
  const mod = (n) => ((n % list.length) + list.length) % list.length;
  const previous = read('dial-seen', []);
  const seen = new Set(Array.isArray(previous) ? previous : []);
  function remember(g) {
    const id = g.main.id;
    if (!seen.has(id)) {
      seen.add(id);
      write('dial-seen', [...seen]);
    }
    write('dial-track', id);
  }
  function shuffleIndex() {
    // A pass includes the current dance and every selection that settled.
    remember(list[idx]);
    let remaining = list.filter((g) => !seen.has(g.main.id));
    if (!remaining.length) {
      seen.clear();
      remaining = list.filter((g) => g !== list[idx]);
    }
    const next = remaining[Math.floor(Math.random() * remaining.length)] || list[idx];
    remember(next);
    return list.indexOf(next);
  }
  function randomStart() {
    const datedYears = years.filter((value) => value > 0);
    const margin = Math.floor(datedYears.length * 0.2);
    const middleYears = datedYears.slice(margin, datedYears.length - margin);
    const chosenYear = middleYears[Math.floor(Math.random() * middleYears.length)];
    const candidates = list.map((g, i) => (year(g) === chosenYear ? i : -1)).filter((i) => i >= 0);
    return candidates[Math.floor(Math.random() * candidates.length)];
  }
  let pos = 0,
    idx = -1,
    frame = 0,
    load = 0,
    opened = false,
    active = false;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const deck = element('section');
  deck.id = 'deck';
  deck.hidden = true;
  document.body.prepend(deck);
  const svg = (d) => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + d + '"/></svg>';
  deck.innerHTML = `<canvas aria-hidden="true"></canvas><div class="console">
<div class="rail"><button id="browse">${svg('M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z')}<span></span></button><a class="insignia" href="#tv"></a><div class="rail-end"><a class="tv-shortcut" href="#tv" aria-label="Nissim TV" title="Nissim TV"><svg aria-hidden="true" viewBox="0 0 32 32"><path d="M11 4l5 5 5-5"/><rect x="4" y="9" width="24" height="17" rx="4"/><path d="M23 14.5v.1M23 19v.1"/><rect x="8" y="13" width="11" height="9" rx="2"/></svg></a><button class="find-open"></button><button id="deckLanguage"></button></div></div>
<div class="turntable" role="slider" tabindex="0" aria-valuemin="1"><div class="platter"></div><div class="rotor"></div><div class="marker"></div><div class="window"></div><div class="screen" hidden></div></div>
<div class="radio" hidden><div class="radioBar"><button class="exitRadio"></button><button id="dialSound" type="button"></button><span class="remaining" dir="ltr"></span><button class="full"></button></div></div>
<div class="notice" role="status"></div><div class="caption" aria-live="polite"><h1><button class="song"></button></h1><div class="credits"></div></div>
<div class="tuner" role="slider" tabindex="0" aria-valuemin="1"><span class="era"></span><div class="scale"></div></div>
<div class="transport"><button id="mix">${svg('M3 6h3q2 0 4 3l4 6q2 3 4 3h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3')}</button>
<button class="step" id="back">${svg('M4 5h3v14H4zM20 4 7 12l13 8z')}</button>
<button class="go">${svg('M6 3.3Q6 2 7.5 2.8L21 11q1.5 1 0 2L7.5 21.2Q6 22 6 20.7Z')}</button>
<button class="step" id="ahead">${svg('M17 5h3v14h-3zM4 4l13 8-13 8z')}</button><div id="saveSlot"></div></div>
<div class="tip">${svg('M2 12h20M6 8l-4 4 4 4m12-8 4 4-4 4')}<span></span></div></div>`;
  const q = (s) => deck.querySelector(s),
    disc = q('.turntable'),
    tuner = q('.tuner'),
    scale = q('.scale'),
    win = q('.window');

  const canvas = q('canvas'),
    ctx = canvas.getContext('2d');
  function glow() {
    if (!active) return;
    const w = deck.clientWidth,
      h = deck.clientHeight,
      r = disc.getBoundingClientRect(),
      b = deck.getBoundingClientRect(),
      cx = r.left - b.left + r.width / 2,
      cy = r.top - b.top + r.height / 2,
      R = r.width / 2;
    const d = Math.min(devicePixelRatio, 2);
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
      canvas.width = w * d;
      canvas.height = h * d;
    }
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const c = ['104,203,255', '121,158,255', '247,193,123'][i],
        a = pos * 0.19 + i * 1.85;
      for (let j = 0; j < 24; j++) {
        const f = j / 24,
          y = cy + R * (0.8 - f * 0.52),
          s = Math.sin(a) * R * 0.45;
        ctx.beginPath();
        ctx.moveTo(cx - R * 4, cy + R * Math.cos(a) * 2);
        ctx.bezierCurveTo(cx - R * 1.4, cy - R * 1.7 + s + f * R, cx - R * 1.2, y + s, cx, y);
        ctx.bezierCurveTo(
          cx + R * 1.42,
          y - s,
          cx + R * 1.24,
          cy - R * 1.5 + f * R - s,
          cx + R * 4,
          cy + R * Math.sin(a) * 2,
        );
        ctx.lineWidth = j === 0 ? 1 : 0.55;
        ctx.strokeStyle = 'rgba(' + c + ',' + (j === 0 ? 0.65 : 0.18 * (1 - f)) + ')';
        ctx.stroke();
      }
    }
    for (let k = 1; k < 145; k++) {
      const a = k * 23.9 + pos * 0.003,
        l = R * (1.04 + ((k * 61) % 97) / 68);
      ctx.fillStyle = 'rgba(190,223,255,' + (0.11 + (k % 9) * 0.05) + ')';
      ctx.beginPath();
      ctx.arc(cx + l * Math.cos(a), cy + l * Math.sin(a) * 0.69, 0.45 + (k % 5) * 0.17, 0, 7);
      ctx.fill();
    }
  }
  new ResizeObserver(glow).observe(deck);
  function local() {
    q('#browse span').textContent = t('ספרייה', 'Library');
    q('#deckLanguage').textContent = t('EN', 'עב');
    q('#deckLanguage').setAttribute('aria-label', t('Switch to English', 'מעבר לעברית'));
    q('#deckLanguage').title = t('Switch to English', 'מעבר לעברית');
    q('.insignia').replaceChildren(
      document.querySelector('.brand-mark svg').cloneNode(true),
      t('ריקודי עם ניסים', 'Dance Nissim'),
    );
    q('.tip span').textContent = t(
      'סובבו את התקליט או החליקו בין השנים',
      'Spin the record or slide through the years',
    );
    deck.setAttribute('aria-label', t('מכונת הזמן לריקודים', 'Dance Time Machine'));
    for (const [el, label, max] of [
      [disc, t('בחירת ריקוד', 'Select dance'), list.length],
      [tuner, t('שנת הריקוד', 'Dance year'), years.length],
      [q('#mix'), t('ריקוד אקראי', 'Random dance')],
      [q('#ahead'), t('הריקוד הבא', 'Next dance')],
      [q('#back'), t('הריקוד הקודם', 'Previous dance')],
    ]) {
      el.setAttribute('aria-label', label);
      if (max) el.setAttribute('aria-valuemax', max);
    }
    idx = -1;
    draw();
  }
  // Only warm the starting neighborhood. Never fetch videos or follow every tick.
  const warmFrames = new Map();
  const frameURL = (g) => 'https://i.ytimg.com/vi/' + encodeURIComponent(g.main.id) + '/hq2.jpg';
  function warm(radius) {
    const connection = navigator.connection;
    if (connection?.saveData || ['slow-2g', '2g'].includes(connection?.effectiveType)) return;
    if (document.hidden) return;
    for (const offset of [0, -1, 1, -2, 2]) {
      if (Math.abs(offset) > radius) continue;
      const g = list[mod(Math.round(pos) + offset)];
      if (warmFrames.has(g) || (active && g === list[idx])) continue;
      const image = new Image();
      image.fetchPriority = 'low';
      image.decoding = 'async';
      image.src = frameURL(g);
      warmFrames.set(g, image);
    }
  }
  window.addEventListener(
    'load',
    () => {
      const prepare = () => warm(active ? 2 : 1);
      if ('requestIdleCallback' in window) window.requestIdleCallback(prepare, { timeout: 1500 });
      else setTimeout(prepare, 350);
    },
    { once: true },
  );

  function renderFrame(g) {
    const img = warmFrames.get(g) || new Image();
    img.alt = '';
    img.draggable = false;
    img.onload = () => {
      if (list[idx] !== g) return;
      if (img.naturalWidth < 300 && !img.src.includes('default')) {
        img.src = img.src.replace('hq2', 'hqdefault');
        return;
      }
      win.classList.remove('waiting');
      win.replaceChildren(img);
      if (!reduce.matches)
        img.animate(
          [
            { opacity: 0.6, transform: 'scale(1.09)' },
            { opacity: 1, transform: 'scale(1)' },
          ],
          { duration: 280 },
        );
    };
    img.onerror = () => {
      if (!img.src.includes('default')) img.src = img.src.replace('hq2', 'hqdefault');
      else if (list[idx] === g) win.replaceChildren();
    };
    if (!img.src) img.src = frameURL(g);
    else if (img.complete) {
      if (img.naturalWidth) img.onload();
      else img.onerror();
    }
  }
  // A closed ellipse in lightness and hue. Coprime turns give every dance
  // its own phase, with the same small step across the wraparound.
  function titleColor(position, count, adjustment = 0) {
    const gcd = (a, b) => (b ? gcd(b, a % b) : a);
    let turns = Math.max(1, Math.round(count / 42));
    while (turns > 1 && gcd(turns, count) !== 1) turns--;
    const phase = (2 * Math.PI * position * turns) / count;
    const orbit = (2 * Math.PI * position) / count;
    const lightness = 83 + adjustment + 2.2 * Math.cos(phase) + 1.4 * Math.sin(orbit);
    const chroma = 0.104 + 0.012 * Math.cos(orbit);
    const hue = 277 + 42 * Math.sin(phase);
    return `oklch(${lightness.toFixed(4)}% ${chroma.toFixed(5)} ${hue.toFixed(4)})`;
  }
  // Resolve 8-bit collisions once, only when the machine is first opened.
  function buildPalette(count) {
    const canvas = document.createElement('canvas');
    canvas.width = count;
    canvas.height = 1;
    const ctx = canvas.getContext('2d');
    if (!ctx || !CSS.supports('color', 'oklch(85% 0.09 220)')) return null;
    const palette = Array.from({ length: count }, (_, i) => titleColor(i, count));
    palette.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(i, 0, 1, 1);
    });
    const pixels = new Uint32Array(ctx.getImageData(0, 0, count, 1).data.buffer);
    const used = new Set();
    pixels.forEach((pixel, i) => {
      for (let attempt = 1; used.has(pixel) && attempt <= 12; attempt++) {
        const offset = Math.ceil(attempt / 2) * (attempt % 2 ? 0.32 : -0.32);
        palette[i] = titleColor(i, count, offset);
        ctx.fillStyle = palette[i];
        ctx.fillRect(0, 0, 1, 1);
        pixel = new Uint32Array(ctx.getImageData(0, 0, 1, 1).data.buffer)[0];
      }
      used.add(pixel);
    });
    return palette;
  }
  let palette;
  function draw() {
    if (palette === undefined) palette = buildPalette(list.length);
    q('h1').style.color =
      Number.isInteger(pos) && palette ? palette[mod(pos)] : titleColor(pos, list.length);
    q('.rotor').style.transform = q('.marker').style.transform = 'rotate(' + pos * 32 + 'deg)';
    glow();
    const n = mod(Math.round(pos));
    if (idx === n) return;
    const changed = idx !== -1;
    idx = n;
    const g = list[idx],
      y = year(g),
      yi = years.indexOf(y),
      label = y || t('ללא שנה', 'Undated');
    q('.song').textContent = title(g);
    q('h1').classList.toggle('long', title(g).length > 20);
    q('.credits').textContent = [name(g.main), shape(g.main)].filter(Boolean).join('  ·  ');
    q('.era').textContent = label;
    disc.setAttribute('aria-valuenow', idx + 1);
    disc.setAttribute('aria-valuetext', title(g));
    tuner.setAttribute('aria-valuenow', yi + 1);
    tuner.setAttribute('aria-valuetext', label);
    q('.go').setAttribute('aria-label', t('צפייה בריקוד ', 'Play ') + title(g));
    const had = q('#saveSlot').contains(document.activeElement);
    q('#saveSlot').replaceChildren(favorite(g), shareButton(g));
    syncFavorites();
    controls();
    if (session && changed) tune(session);
    if (had) q('.favorite').focus({ preventScroll: true });
    deck.style.setProperty('--tint', 200 + Math.round(14 * Math.sin(idx * 0.42)));
    scale.replaceChildren();
    for (let i = -13; i <= 13; i++) {
      const yr = (y || 2030) + i;
      if (yr < years[0] || yr > 2030) continue;
      const tick = element('span', yr % 5 === 0 ? 'major' : '');
      tick.style.left = 50 + i * 4.5 + '%';
      if (yr % 5 === 0) tick.append(element('b', '', yr > 2025 ? '?' : yr));
      scale.append(tick);
    }
    win.classList.add('waiting');
    clearTimeout(load);
    const ready = warmFrames.get(g)?.naturalWidth;
    if (ready) renderFrame(g);
    // Skip intermediate thumbnails while the dial is moving.
    load = setTimeout(
      () => {
        remember(g);
        if (!ready) renderFrame(g);
      },
      win.childNodes.length ? 145 : 0,
    );
  }
  function stop() {
    cancelAnimationFrame(frame);
  }
  function move(dest) {
    stop();
    const from = pos,
      start = performance.now(),
      duration = reduce.matches ? 0 : Math.min(850, 270 + Math.abs(dest - pos) * 32);
    function step(now) {
      const f = duration ? Math.max(0, Math.min(1, (now - start) / duration)) : 1;
      pos = from + (dest - from) * (1 - (1 - f) ** 3);
      draw();
      if (f < 1) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
  }
  function jumpYear(yr) {
    stop();
    const k = years.reduce(
      (a, v, i) => (Math.abs((v || 2030) - yr) < Math.abs((years[a] || 2030) - yr) ? i : a),
      0,
    );
    if (year(list[idx]) !== years[k]) {
      pos = first[k];
      draw();
    }
  }
  function play() {
    endRadio();
    stop();
    pos = idx;
    draw();
    remember(list[idx]);
    opened = true;
    navigationKeys = list.map((g) => g.key);
    openDance(list[idx], true);
  }
  function drag(el, isYear) {
    let state;
    el.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0 || screen.contains(e.target)) return;
      stop();
      const rect = el.getBoundingClientRect(),
        cx = rect.left + rect.width / 2,
        cy = rect.top + rect.height / 2;
      state = {
        x: e.clientX,
        y: e.clientY,
        cx,
        cy,
        width: rect.width,
        base: year(list[idx]) || 2030,
        start: pos,
        dist: 0,
        angle: Math.atan2(e.clientY - cy, e.clientX - cx),
        outer: Math.hypot(e.clientX - cx, e.clientY - cy) > rect.width * 0.31,
      };
      el.setPointerCapture(e.pointerId);
    };
    el.onpointermove = (e) => {
      const s = state;
      if (!s || !e.isPrimary) return;
      const dx = e.clientX - s.x,
        dy = e.clientY - s.y;
      s.dist = Math.max(s.dist, Math.hypot(dx, dy));
      if (s.dist < 5) return;
      if (isYear) {
        jumpYear(s.base - dx / (s.width * 0.045));
        return;
      }
      if (s.outer) {
        const angle = Math.atan2(e.clientY - s.cy, e.clientX - s.cx),
          da = angle - s.angle;
        pos += (Math.atan2(Math.sin(da), Math.cos(da)) * 180) / Math.PI / 32;
        s.angle = angle;
      } else pos = s.start - dx / 56;
      draw();
    };
    el.onpointerup = (e) => {
      if (!state || !e.isPrimary) return;
      const s = state;
      state = null;
      if (isYear) {
        if (s.dist < 5) jumpYear(s.base + (e.clientX - s.cx) / (s.width * 0.045));
        return;
      }
      if (s.dist < 5) return play();
      // Keep the fractional rotation. draw() already selects the nearest dance.
    };
    el.onpointercancel = () => { state = null; };
    el.onkeydown = (e) => {
      let d = ['ArrowRight', 'ArrowUp'].includes(e.key)
        ? 1
        : ['ArrowLeft', 'ArrowDown'].includes(e.key)
          ? -1
          : 0;
      if (d) {
        e.preventDefault();
        if (isYear) {
          stop();
          pos = first[Math.max(0, Math.min(years.length - 1, years.indexOf(year(list[idx])) + d))];
          draw();
        } else move(Math.round(pos) + d);
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        play();
      }
    };
  }
  drag(disc, false);
  drag(tuner, true);
  const stage = q('.radio'),
    screen = q('.screen'),
    go = q('.go'),
    mix = q('#mix'),
    playIcon = go.innerHTML;
  let shuffle = read('dial-shuffle', false),
    session = null,
    feedback,
    metadata;
  const history = [];
  function notice(text) {
    clearTimeout(feedback);
    q('.notice').textContent = text;
    feedback = setTimeout(() => (q('.notice').textContent = ''), 1900);
  }
  function controls() {
    const running = session && !session.paused;
    go.innerHTML = running ? svg('M5 4h5v16H5zM14 4h5v16h-5z') : playIcon;
    go.setAttribute(
      'aria-label',
      running ? t('השהיה', 'Pause') : t('ניגון דקה מכל ריקוד', 'Play one-minute previews'),
    );
    mix.setAttribute('aria-pressed', shuffle);
    mix.setAttribute('aria-label', t('ניגון אקראי', 'Shuffle'));
    q('#dialSound').textContent = session?.muted ? t('הפעלת קול', 'Sound on') : t('השתקה', 'Mute');
    q('#dialSound').setAttribute('aria-label', q('#dialSound').textContent);
    q('.full').textContent = t('לריקוד המלא', 'Watch full dance');
    q('.exitRadio').textContent = t('עצירה', 'Stop');
    q('.song').title = t('פתיחת הריקוד', 'Open dance');
    q('.tip span').textContent = session
      ? t('דקה מכל ריקוד', 'One minute per dance')
      : t('סובבו את התקליט או החליקו בין השנים', 'Spin the record or slide through the years');
  }
  function endRadio() {
    const old = session;
    session = null;
    if (!old) return;
    clearTimeout(old.stall);
    clearInterval(old.clock);
    clearTimeout(old.timer);
    clearTimeout(old.wait);
    old.player?.destroy();
    screen.replaceChildren();
    stage.hidden = true;
    screen.hidden = true;
    controls();
    glow();
  }
  function step(dir) {
    stop();
    const before = idx;
    const next =
      dir < 0 && history.length ? history.pop() : dir > 0 && shuffle ? shuffleIndex() : mod(idx + dir);
    if (dir > 0) {
      history.push(before);
      if (history.length > list.length) history.shift();
    }
    if (!session && !shuffle && Math.abs(next - idx) === 1) return move(next);
    pos = next;
    draw();
  }
  function tune(s) {
    if (session !== s) return;
    clearTimeout(s.timer);
    clearTimeout(s.stall);
    s.started = false;
    s.id = null;
    s.paused = false;
    screen.classList.add('tuning');
    q('.remaining').textContent = '…';
    controls();
    s.timer = setTimeout(() => {
      if (!s.ready || s.paused || session !== s) return;
      const g = list[idx];
      remember(g);
      const v = featuredRecordings(g)[0];
      s.id = v.id;
      const total = s.lengths[v.id] || 60;
      s.start = Math.max(0, Math.floor((total - 60) / 2));
      s.end = Math.min(total, s.start + 60);
      s.player.getIframe().title = title(g);
      s.player.loadVideoById({ videoId: v.id, startSeconds: s.start, endSeconds: s.end });
      s.requested = performance.now();
      s.stall = setTimeout(() => {
        if (session !== s || s.started || s.paused) return;
        if (++s.failures >= 3) {
          endRadio();
          notice(t('נסו שוב', 'Please try again'));
          return;
        }
        step(1);
      }, 8000);
    }, 160);
  }
  function radio() {
    if (session) {
      const s = session;
      if (!s.ready) {
        endRadio();
        return;
      }
      s.paused = !s.paused;
      if (s.paused) s.player.pauseVideo();
      else if (!s.id) tune(s);
      else s.player.playVideo();
      controls();
      return;
    }
    stop();
    pos = idx;
    const s = (session = { failures: 0, muted: true });
    stage.hidden = false;
    screen.hidden = false;
    controls();
    glow();
    q('.remaining').textContent = '…';
    const fail = () => {
      if (session === s) {
        endRadio();
        notice(t('נסו שוב', 'Please try again'));
      }
    };
    s.wait = setTimeout(fail, 20000);
    metadata ??= fetch('durations.json')
      .then((r) => r.json())
      .catch(() => {
        metadata = null;
        return {};
      });
    Promise.all([loadYouTubeAPI(), metadata])
      .then(([YT, lengths]) => {
        if (session !== s) return;
        s.lengths = lengths;
        const mount = element('div');
        screen.replaceChildren(mount);
        const valid = (e) =>
          session === s &&
          s.id &&
          (!e.target.getVideoData?.()?.video_id || e.target.getVideoData().video_id === s.id);
        s.player = new YT.Player(mount, {
          host: 'https://www.youtube-nocookie.com',
          width: '100%',
          height: '100%',
          playerVars: { controls: 0, playsinline: 1, rel: 0, origin: location.origin },
          events: {
            onReady: (e) => {
              if (session !== s) return;
              clearTimeout(s.wait);
              s.ready = true;
              e.target.getIframe().allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture';
              e.target.mute();
              tune(s);
              s.clock = setInterval(() => {
                if (session !== s || !s.id || s.paused) return;
                if (
                  !s.started &&
                  s.player.getPlayerState() === -1 &&
                  performance.now() - s.requested > 1100
                ) {
                  s.requested = Infinity;
                  if (s.retried !== s.id) {
                    const id = s.id,
                      failures = s.failures;
                    endRadio();
                    radio();
                    session.retried = id;
                    session.failures = failures;
                    return;
                  }
                  s.player.playVideo();
                }
                if (s.player.getPlayerState() !== 1) return;
                const left = s.end - s.player.getCurrentTime();
                q('.remaining').textContent =
                  left >= 60
                    ? '1:00'
                    : '0:' + String(Math.min(59, Math.max(0, Math.ceil(left)))).padStart(2, '0');
                if (left <= 0) step(1);
              }, 250);
            },
            onStateChange: (e) => {
              if (!valid(e)) return;
              if (e.data === 2 && !s.started) return;
              if (e.data === 1) {
                s.started = true;
                s.retried = null;
                clearTimeout(s.stall);
              }
              if (e.data === 0 && s.started && !s.paused) {
                step(1);
                return;
              }
              if (e.data === 1 || e.data === 2) {
                s.paused = e.data === 2;
                if (!s.paused) {
                  s.failures = 0;
                  screen.classList.remove('tuning');
                }
                controls();
              }
            },
            onAutoplayBlocked: () => {
              if (session === s) {
                s.paused = true;
                screen.classList.remove('tuning');
                controls();
                notice(t('לחצו לניגון', 'Tap Play to continue'));
              }
            },
            onError: (e) => {
              if (session !== s || !s.id) return;
              if (++s.failures >= 3) return fail();
              notice(t('הסרטון לא זמין, עוברים לריקוד הבא', 'Unavailable. Skipping to the next dance'));
              step(1);
            },
          },
        });
      })
      .catch(fail);
  }
  q('.exitRadio').onclick = endRadio;
  q('#dialSound').onclick = () => {
    if (!session) return;
    session.muted = !session.muted;
    if (session.ready) {
      if (session.muted) session.player.mute();
      else session.player.unMute();
    }
    controls();
  };
  q('.song').onclick = play;
  q('.full').onclick = play;
  go.onclick = radio;
  q('#ahead').onclick = () => step(1);
  q('#back').onclick = () => step(-1);
  mix.onclick = () => {
    shuffle = !shuffle;
    write('dial-shuffle', shuffle);
    controls();
    notice(shuffle ? t('ניגון אקראי פעיל', 'Shuffle on') : t('לפי שנה', 'Playing by year'));
  };
  q('#saveSlot').addEventListener('click', () =>
    notice(
      saved.has(list[idx].key)
        ? t('נשמר במועדפים', 'Saved to favorites')
        : t('הוסר מהמועדפים', 'Removed from favorites'),
    ),
  );
  q('#deckLanguage').onclick = changeLanguage;
  document.addEventListener('nissim-language-change', () => {
    if (active) local();
  });
  $('danceDialog').addEventListener('close', () => {
    if (!opened) return;
    opened = false;
    if (!active) return;
    const n = list.findIndex((g) => g.key === recent[0]);
    if (n >= 0) {
      pos = n;
      idx = -1;
      draw();
    }
  });
  function route() {
    const leaving = active;
    active = location.hash === '#dial';
    deck.hidden = !active;
    document.body.classList.toggle('spinning', active);
    stop();
    if (active) {
      pos = randomStart();
      idx = -1;
      $('libraryMenu').open = false;
      window.scrollTo({ top: 0, behavior: 'instant' });
      local();
      warm(2);
      glow();
      disc.focus({ preventScroll: true });
      radio();
    } else if (leaving) {
      endRadio();
      if (opened) $('danceDialog').close();
      clearTimeout(load);
      if (location.hash === '#collection') {
        $('collection').scrollIntoView({ behavior: 'instant' });
        document.querySelector('#collection h2').tabIndex = -1;
        document.querySelector('#collection h2').focus({ preventScroll: true });
      } else document.querySelector('.dial-link').focus({ preventScroll: true });
    }
  }
  document.addEventListener('nissim-play-dance', (e) => {
    const n = active ? list.findIndex((g) => g.key === e.detail.key) : -1;
    if (n < 0) return;
    stop();
    if (idx >= 0 && idx !== n) history.push(idx);
    pos = n;
    draw();
    if (!session) radio();
  });
  q('#browse').onclick = () => (location.hash = 'collection');
  addEventListener('hashchange', route);
  route();
})();
