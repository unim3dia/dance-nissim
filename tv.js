(() => {
  const ranked = [...dances].sort((a, b) => b.main.vn - a.main.vn);
  function randomize(a) {
    for (let i = a.length - 1; i; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  let lessons = false;
  const pick = (g, type) => g.records.find((v) => v.type === type);
  const entry = (g, v) => ({ ...g, air: v });
  const performances = ranked.filter((g) => pick(g, 'dance')).map((g) => entry(g, pick(g, 'dance')));
  const teaching = ranked.filter((g) => pick(g, 'teaching')).map((g) => entry(g, pick(g, 'teaching')));
  const hits = performances.slice(0, 5);
  function continuous() {
    return [...hits, ...randomize(performances.slice(5).concat(lessons ? teaching : []))];
  }

  let series = continuous(),
    at = 0,
    player,
    ready = false,
    paused = false,
    muted = true,
    shuffled = false,
    active = false,
    failed = 0,
    timeout,
    started = false,
    initialTune = true,
    tuneJob,
    serial = 0,
    opened = false;
  const channelLists = [
    [
      'קלאסיקות',
      'Classics',
      'PLby3fRztWUi0',
      [
        'jXaR2mhvu_8',
        'cn2Y4UA0vTE',
        'ei0R-5eZIUU',
        'gYFl9fd5-3s',
        'a4Evsbx4u-U',
        'UFd_3yYK0DE',
        '1M3g4C6XKuE',
        'KaLuI4eI-yE',
        'Mv0LnakANCc',
        'GnA0Wm9Kiyw',
        'iJX0MQFbp30',
        'U1lfHwoU2cE',
        '9OlTcRD87wU',
        'Pj3g1aYzFEw',
        'Zkwk1_l_sx0',
      ],
    ],
    [
      'דבקות',
      'Debkas',
      'PLHTPfB789duc',
      [
        'lP1GCJi2Qaw',
        'PfcnRf-2hcU',
        '_YVMBD_QDWM',
        'gWPDMLnMah8',
        'eA8jwfYhxTg',
        'vsIAy1pNoIg',
        '_jduCXAP5qo',
        'wV57d35x8-w',
        'E4i_xkU5xbQ',
      ],
    ],
    [
      'ריקודי זוגות',
      'Couples',
      'PLdsb-AdJZ3zg',
      [
        'U1lfHwoU2cE',
        'kxuu3EKuVoQ',
        '79_TdkWUldY',
        'eMBufGu2CEc',
        '6YokCahTzwY',
        'y_KbcTfOM-Y',
        'fn3nH44Sk5o',
        'WjAlQeDdbog',
        'MEahCxDN-co',
        '17c4CzcKeIA',
        'qqLtwlcqAk8',
        'e3UWbfqSXOw',
      ],
    ],
    [
      'ריקודי מעגל',
      'Circles',
      'PLY6GL2gRn2q4',
      [
        'iJX0MQFbp30',
        '9OlTcRD87wU',
        'Af4ogWxI648',
        'q4BDqX6gJik',
        'GS1GTivk9U8',
        '-6ghX-Tpy5s',
        '52_cZBN0Et8',
        'JPqSO97glMU',
        'yAvx87pvO5o',
        'mNEcGF01KpA',
        'jOqtMjazHI8',
        'Ky3aODfZ8Ks',
      ],
    ],
    [
      'ריקודי שורות',
      'Lines',
      'PLM11pJ2d13tY',
      ['EGwWeENw-AE', 'AkJmSVKZVoo', 'qtoQqNGcnYk', 'SWSSE8W9aAQ', 'j-8veDZcLlY'],
    ],
  ];
  const byID = new Map(dances.flatMap((g) => g.records.map((v) => [v.id, { ...g, air: v }])));
  function channelQueue(ids) {
    const seen = new Set(),
      queue = [];
    for (const id of ids) {
      const g = byID.get(id);
      if (!g) continue;
      const v =
        g.air.type === 'dance' || (lessons && g.air.type === 'teaching') ? g.air : pick(g, 'dance');
      if (v && !seen.has(v.id)) {
        seen.add(v.id);
        queue.push(entry(g, v));
      }
    }
    if (lessons) {
      for (const g of queue.slice()) {
        const lesson = pick(g, 'teaching');
        if (lesson && !seen.has(lesson.id)) {
          seen.add(lesson.id);
          queue.push(entry(g, lesson));
        }
      }
    }
    return queue;
  }
  const stations = [
    { label: () => t('להיטים', 'Greatest hits'), make: continuous },
    ...channelLists.map(([he, en, id, ids]) => ({
      label: () => t(he, en),
      id,
      make: () => channelQueue(ids),
    })),
    ...[1970, 1980, 1990, 2000].map((y) => ({
      label: () => t('שנות ה־' + (y === 2000 ? 2000 : y % 100), y + 's'),
      make: () =>
        randomize(
          performances.concat(lessons ? teaching : []).filter((g) => {
            const yr = g.records.find((v) => v.year)?.year;
            return yr >= y && yr < y + 10;
          }),
        ).slice(0, 5),
    })),
  ];
  let station = 0,
    original = series.slice();
  const tv = element('section');
  tv.id = 'television';
  tv.hidden = true;
  document.body.prepend(tv);
  const svg = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
  tv.innerHTML = `<div class="bar"><a id="tvHome" href="#tv" aria-label="Nissim TV / ריקודי עם"><img class="tv-logo-dark" src="assets/nissim-tv-logo-faces-dark.webp" alt="" width="145" height="108"><img class="tv-logo-light" src="assets/nissim-tv-logo-faces-light.webp" alt="" width="145" height="108"></a><div><button class="find-open"></button><button id="tvlang"></button><a href="#collection" id="lib"></a></div></div>
<div class="program"><div class="feature"><div class="tube" data-frame="sunset-enamel"><div class="bezel"><div id="signal"></div><div id="loadingTV" aria-hidden="true"><span class="loading-wheel"></span><span id="loadingTextTV"></span></div></div><div class="grille" aria-hidden="true"><i></i><b></b><i></i></div></div>
<div class="strip"><div class="picker"><button id="channel" aria-expanded="false" aria-controls="stations"><span></span>${svg('M6 9l6 6 6-6')}</button><div id="stations" hidden></div></div><button id="sound"></button></div>
<button id="tuneTitle"></button><div id="by"></div>
<div class="remote" dir="ltr"><button id="shuffle">${svg('M3 6h3q2 0 4 3l4 6q2 3 4 3h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3')}</button>
<button id="prev">${svg('M4 5h3v14H4zM20 4 7 12l13 8z')}</button><button id="toggle"></button><button id="next">${svg('M17 5h3v14h-3zM4 4l13 8-13 8z')}</button><div id="like"></div></div>
<div id="statusTV" role="status"></div></div><aside><h2 id="up"></h2><div id="lineup"></div><button id="moreTV"></button></aside></div>`;
  const get = (id) => tv.querySelector('#' + id);
  const machine = document.querySelector('.site-header .dial-link').cloneNode(true);
  get('tvlang').before(machine);
  const here = () => series[at],
    record = () => here().air || featuredRecordings(here())[0];
  const mod = (i) => (i + series.length) % series.length;
  const meta = (g) =>
    [name(g.main), shape(g.main), g.records.find((v) => v.year)?.year].filter(Boolean).join(' · ');
  function controls() {
    get('sound').innerHTML =
      svg('M11 4 5 9H2v6h3l6 5z' + (muted ? ' M16 9l6 6m0-6-6 6' : ' M15 8q4 4 0 8m4-11q7 7 0 14')) +
      (muted ? t('הפעלת קול', 'Sound on') : t('השתקה', 'Mute'));
    get('toggle').innerHTML = svg(paused ? 'M6 3 21 12 6 21Z' : 'M5 4h5v16H5zM14 4h5v16h-5z');
    get('toggle').setAttribute('aria-label', paused ? t('ניגון', 'Play') : t('השהיה', 'Pause'));
    get('shuffle').setAttribute('aria-pressed', shuffled);
  }
  let shown=12;
  function display() {
    const g = here();
    get('loadingTextTV').textContent = t('מכינים את הריקוד… נא להמתין', 'Getting your dance ready… Please wait');
    get('lib').textContent = t('ספרייה', 'Library');
    get('tvlang').textContent = t('EN', 'עב');
    get('tvlang').setAttribute('aria-label', t('Switch to English', 'מעבר לעברית'));
    get('tvlang').title = t('Switch to English', 'מעבר לעברית');
    get('up').textContent = t('הבאים בתור', 'Up next');
    get('channel').querySelector('span').textContent =
      stations[station].label();
    get('channel').title = t('בחירת רשימה', 'Choose playlist');
    const mode = element('button', 'include', t('לשלב סרטוני לימוד', 'Include lessons'));
    mode.setAttribute('role', 'switch');
    mode.setAttribute('aria-checked', String(lessons));
    mode.onclick = () => {
      const now = here();
      lessons = !lessons;
      const fresh = stations[station].make();
      const keep = lessons || now.air.type === 'dance';
      const rest = fresh.filter((g) => g.air.id !== now.air.id);
      if (keep) rest.splice(Math.min(at, rest.length), 0, now);
      series = rest.slice(0, station >= 6 ? 5 : undefined);
      original = series.slice();
      shuffled = false;
      if (keep) {
        at = series.indexOf(now);
        display();
      } else select(0);
      get('stations').querySelector('.include').focus({ preventScroll: true });
    };
    get('stations').replaceChildren(mode);
    stations.forEach((st, i) => {
      if ([0, 1].includes(i))
        get('stations').append(
          element(
            'div',
            'category',
            i === 0
              ? t('שידור רציף', 'Continuous')
              : i === 1
                ? t('מהערוץ של ניסים', 'From Nissim’s channel')
                : t('חמישה ריקודים לפי עשור', 'Five dances by decade'),
          ),
        );
      const item = element('button', 'choice');
      item.disabled = !!st.id && !st.make().length;
      item.setAttribute('aria-pressed', String(i === station));
      item.append(
        element('span', '', st.label()),

      );
      item.onclick = () => {
        closePicker();
        shown=12;station = i;
        series = st.make();
        original = series.slice();
        shuffled = false;
        failed = 0;
        select(0);
        get('channel').focus({ preventScroll: true });
      };
      get('stations').append(item);
    });
    get('tuneTitle').textContent = title(g);
    get('by').textContent = [meta(g), record().type === 'teaching' ? t('לימוד', 'Lesson') : '']
      .filter(Boolean)
      .join(' · ');
    get('like').replaceChildren(favorite(g));
    syncFavorites();
    for (const [id, txt] of [
      ['prev', t('הקודם', 'Previous')],
      ['next', t('הבא', 'Next')],
      ['shuffle', t('ערבוב ההמשך', 'Shuffle remaining dances')],
    ]) {
      get(id).setAttribute('aria-label', txt);
      get(id).title = txt;
    }
    get('lineup').replaceChildren();
    for (let i = 1; i <= Math.min(shown, series.length - 1); i++) {
      const n = mod(at + i),
        item = series[n],
        row = element('button', 'row'),
        art = image(item.air || item.main),
        copy = element('span');
      copy.append(
        element('strong', '', title(item)),
        element(
          'small',
          '',
          meta(item) + (item.air?.type === 'teaching' ? t(' · לימוד', ' · Lesson') : ''),
        ),
      );
      row.append(art, copy);
      row.insertAdjacentHTML('beforeend', svg('M8 5l8 7-8 7'));
      row.onclick = () => select(n);
      get('lineup').append(row);
    }
    get('moreTV').textContent=t('עוד ריקודים','More dances');
    get('moreTV').hidden=shown>=series.length-1;
    controls();
  }
  get('moreTV').onclick=()=>{shown+=12;display()};
  function closePicker() {
    get('stations').hidden = true;
    get('channel').setAttribute('aria-expanded', 'false');
  }
  get('channel').onclick = () => {
    if (!get('stations').hidden) return closePicker();
    get('stations').hidden = false;
    get('channel').setAttribute('aria-expanded', 'true');
    const menu = get('stations');
    menu.scrollTop = 0;
    const choice = menu.querySelector('[aria-pressed=true]');
    menu.scrollTop = Math.max(0, choice.offsetTop - menu.clientHeight / 2);
    if (menu.getBoundingClientRect().bottom > innerHeight - 10)
      window.scrollBy({
        top: menu.getBoundingClientRect().bottom - innerHeight + 10,
        behavior: 'instant',
      });
  };
  document.addEventListener('click', (e) => {
    if (!e.composedPath().includes(tv.querySelector('.picker'))) closePicker();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !get('stations').hidden) {
      closePicker();
      get('channel').focus();
    }
  });
  const warmImages = new Map();
  let warmJob;
  function warmNeighbors() {
    clearTimeout(warmJob);
    warmJob = setTimeout(() => {
      if (!active || navigator.connection?.saveData) return;
      const keep = new Set();
      for (const offset of [-2, -1, 0, 1, 2]) {
        const g = series[mod(at + offset)];
        const v = g.air || featuredRecordings(g)[0];
        const url = 'https://i.ytimg.com/vi/' + encodeURIComponent(v.id) + '/hqdefault.jpg';
        keep.add(url);
        if (!warmImages.has(url)) {
          const img = new Image();
          img.fetchPriority = 'low';
          img.decoding = 'async';
          img.src = url;
          img.decode?.().catch(() => {});
          warmImages.set(url, img);
        }
      }
      for (const url of warmImages.keys()) if (!keep.has(url)) warmImages.delete(url);
    }, 180);
  }
  function select(n) {
    if (!active) return;
    if (n >= series.length && station >= 6) {
      series = stations[station].make();
      original = series.slice();
      n = 0;
    }
    at = mod(n);
    paused = false;
    started = false;
    display();
    warmNeighbors();
    clearTimeout(timeout);
    clearTimeout(tuneJob);
    const id = record().id;
    get('signal').style.backgroundImage =
      'url(https://i.ytimg.com/vi/' + encodeURIComponent(id) + '/hqdefault.jpg)';
    get('signal').classList.add('tuning');
    get('signal').classList.toggle('initial-tune', initialTune);
    get('statusTV').textContent = t('טוען…', 'Tuning in…');
    if (!ready) return;
    player.getIframe().title = title(here());
    if (muted) player.mute();
    else player.unMute();
    tuneJob = setTimeout(() => {
      if (!active || paused) return;
      player.loadVideoById({ videoId: id, startSeconds: record().type === 'teaching' ? 0 : 10 });
      timeout = setTimeout(() => {
        if (!started && !paused && active) skip();
      }, 12000);
    }, 120);
  }
  function skip() {
    clearTimeout(timeout);
    if (!active) return;
    if (++failed >= 3) {
      paused = true;
      controls();
      get('statusTV').textContent = t('לחצו על הבא כדי להמשיך', 'Press Next to continue');
      return;
    }
    get('statusTV').textContent = t('עוברים לריקוד הבא', 'Switching to the next dance');
    timeout = setTimeout(() => select(at + 1), 700);
  }
  function chooseOpening() {
    const previous = read('tv-opening', null);
    const options = stations.map((st, i) => ({ i, queue: st.make() })).filter(({ i, queue }) => queue.length && i !== previous?.station);
    const choice = options[Math.floor(Math.random() * options.length)];
    station = choice.i;
    series = choice.queue;
    original = series.slice();
    const positions = series.map((g, i) => ({ i, id: (g.air || featuredRecordings(g)[0]).id })).filter(({ id }) => id !== previous?.videoId);
    at = positions[Math.floor(Math.random() * positions.length)].i;
    shown = 12;
    shuffled = false;
    write('tv-opening', { station, videoId: record().id });
  }
  function launch() {
    chooseOpening();
    active = true;
    initialTune = true;
    muted = true;
    ready = false;
    failed = 0;
    const epoch = ++serial;
    select(at);
    const mount = element('div');
    get('signal').replaceChildren(mount);
    const valid = () => active && epoch === serial;
    loadYouTubeAPI()
      .then((YT) => {
        if (!valid()) return;
        player = new YT.Player(mount, {
          host: 'https://www.youtube-nocookie.com',
          width: '100%',
          height: '100%',
          playerVars: { playsinline: 1, rel: 0, controls: 0, origin: location.origin },
          events: {
            onReady: (e) => {
              if (!valid()) return;
              ready = true;
              player = e.target;
              player.getIframe().allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture';
              select(at);
            },
            onStateChange: (e) => {
              if (!valid()) return;
              const id = e.target.getVideoData?.()?.video_id;
              if (id && id !== record().id) return;
              if (e.data === 1) {
                if (opened) {
                  player.pauseVideo();
                  return;
                }
                get('signal').classList.remove('tuning', 'initial-tune');
                initialTune = false;
                started = true;
                paused = false;
                failed = 0;
                clearTimeout(timeout);
                get('statusTV').textContent = '';
                controls();
              }
              if (e.data === 2 && started) {
                paused = true;
                controls();
              }
              if (e.data === 0 && started) select(at + 1);
            },
            onError: () => {
              if (valid()) skip();
            },
            onAutoplayBlocked: () => {
              get('signal').classList.remove('tuning', 'initial-tune');
              initialTune = false;
              if (valid()) {
                paused = true;
                controls();
                get('statusTV').textContent = t('לחצו לניגון', 'Tap Play to start');
              }
            },
          },
        });
      })
      .catch(() => {
        if (valid()) {
          paused = true;
          controls();
          get('signal').classList.remove('tuning', 'initial-tune');
          initialTune = false;
          get('statusTV').textContent = t('לחצו כדי לנסות שוב', 'Tap Play to retry');
        }
      });
  }
  function leave() {
    clearTimeout(warmJob);
    clearTimeout(tuneJob);
    if (opened) $('danceDialog').close();
    active = false;
    serial++;
    clearTimeout(timeout);
    player?.destroy();
    player = null;
    ready = false;
  }
  get('tvlang').onclick = changeLanguage;
  document.addEventListener('nissim-language-change', () => {
    get('statusTV').textContent = '';
    display();
  });
  get('toggle').onclick = () => {
    if (!ready) {
      leave();
      launch();
      return;
    }
    if (paused) {
      player.playVideo();
      paused = false;
    } else {
      player.pauseVideo();
      paused = true;
    }
    controls();
  };
  get('sound').onclick = () => {
    muted = !muted;
    if (ready) {
      if (muted) player.mute();
      else {
        player.unMute();
        if (paused) player.playVideo();
      }
    }
    controls();
  };
  get('next').onclick = () => select(at + 1);
  get('prev').onclick = () => select(at - 1);
  get('shuffle').onclick = () => {
    shuffled = !shuffled;
    const next = series.slice(at + 1);
    if (shuffled) randomize(next);
    else next.sort((a, b) => original.indexOf(a) - original.indexOf(b));
    series.splice(at + 1, next.length, ...next);
    warmNeighbors();
    display();
    get('statusTV').textContent = shuffled
      ? t('המשך בסדר אקראי', 'Up next shuffled')
      : t('סדר מקורי', 'Original order');
  };
  document.addEventListener('nissim-play-dance', (e) => {
    const g = active && groups.get(e.detail.key);
    if (!g) return;
    const v = featuredRecordings(g)[0];
    series.splice(at + 1, 0, entry(g, v));
    original = [...original, series[at + 1]];
    failed = 0;
    select(at + 1);
  });
  get('tuneTitle').onclick = () => {
    if (ready) player.pauseVideo();
    paused = true;
    clearTimeout(timeout);
    controls();
    opened = true;
    navigationKeys = [...new Set(series.map((g) => g.key))];
    openDance(groups.get(here().key), true);
  };
  $('danceDialog').addEventListener('close', () => {
    if (opened) {
      opened = false;
      display();
    }
  });
  const back = element('a', 'backTV', 'Nissim TV');
  back.href = '#tv';
  document.querySelector('.section-heading').append(back);
  const themeButton = $('theme');
  function route() {
    const visible = location.hash === '#tv';
    tv.hidden = !visible;
    document.body.classList.toggle('onair', visible);
    if (visible) {get('tvlang').after(themeButton);get('lib').hidden=true;get('lib').after($('libraryMenu'));}
    else {$('textSize').after(themeButton);document.querySelector('.header-tools').append($('libraryMenu'));}
    if (visible) {
      $('libraryMenu').open = false;
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (!active) launch();
    } else {
      closePicker();
      if (active) leave();
      if (location.hash === '#collection') $('collection').scrollIntoView({ behavior: 'instant' });
    }
  }
  window.addEventListener('hashchange', route);
  route();
})();
