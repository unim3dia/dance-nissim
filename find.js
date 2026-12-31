// Dance search shared by the feed, Nissim TV and the Dance Time Machine. The page that is open plays the chosen dance its own way.
(() => {
  const LIMIT = 40, RECENT = 6;
  const glyph = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm4.8 11.3L21 21"/></svg>';
  const dialog = element('dialog', 'finder');
  dialog.innerHTML = `<form role="search" method="dialog"><label class="sr-only" for="findInput"></label><div class="finder-field">${glyph}<input id="findInput" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></div><button type="button" class="finder-close"></button></form>
    <p class="finder-note" role="status"></p><ul class="finder-results"></ul>`;
  document.body.append(dialog);
  const input = dialog.querySelector('input'), note = dialog.querySelector('.finder-note'), results = dialog.querySelector('ul'), close = dialog.querySelector('.finder-close');

  // Transliterations vary (Chalomot, Halomot), and so does full or short Hebrew spelling. Compare the sounds instead.
  const sound = (text) => normalize(text).replace(/ch|kh/g, 'h').replace(/tz|ts/g, 'z').replace(/ph/g, 'f').replace(/[qc]/g, 'k').replace(/w/g, 'v').replace(/y/g, 'i')
    .replace(/[ךםןףץ]/g, (c) => ({ ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' }[c])).replace(/[׳״`]/g, '').replace(/([א-ת])[יו]+(?=[א-ת])/g, '$1').replace(/(.)\1+/g, '$1');
  const index = dances.map((g) => {
    const names = [g.main.he, g.main.en].filter(Boolean);
    return { g, names: names.map(normalize), all: normalize(g.search), sounds: names.map(sound), allSounds: sound(g.search) };
  });
  function score(entry, query, words, heard, heardWords) {
    if (entry.names.some((n) => n === query)) return 6;
    if (entry.names.some((n) => n.startsWith(query))) return 5;
    if (entry.names.some((n) => words.every((w) => n.includes(w)))) return 4;
    if (entry.sounds.some((n) => n.startsWith(heard))) return 3;
    if (words.every((w) => entry.all.includes(w))) return 2;
    return heardWords.every((w) => entry.allSounds.includes(w)) ? 1 : 0;
  }
  function search(text) {
    const query = normalize(text), words = query.split(' ').filter(Boolean), heard = sound(text), heardWords = heard.split(' ').filter(Boolean);
    if (!words.length) return [];
    return index.map((entry) => ({ g: entry.g, points: score(entry, query, words, heard, heardWords) })).filter((r) => r.points)
      .sort((a, b) => b.points - a.points || b.g.main.vn - a.g.main.vn).map((r) => r.g);
  }
  function choose(g) {
    dialog.close();
    document.dispatchEvent(new CustomEvent('nissim-play-dance', { detail: { key: g.key } }));
  }
  function row(g) {
    const li = element('li'), button = element('button'), copy = element('span'), picture = image(featuredRecordings(g)[0]);
    button.type = 'button';
    picture.width = 104;
    picture.height = 78;
    copy.append(element('strong', '', title(g)), element('span', '', name(g.main)));
    if (!g.records.some((v) => v.type !== 'teaching')) copy.append(element('small', '', t('לימוד בלבד', 'Lesson only')));
    button.append(picture, copy);
    button.onclick = () => choose(g);
    li.append(button);
    return li;
  }
  function update() {
    const typed = input.value.trim(), found = typed ? search(typed) : recent.map((key) => groups.get(key)).filter(Boolean).slice(0, RECENT);
    results.replaceChildren(...found.slice(0, LIMIT).map(row));
    dialog.scrollTop = 0;
    if (!typed) note.textContent = found.length ? t('צפיתם לאחרונה', 'Watched recently') : '';
    else if (!found.length) note.textContent = t('לא נמצא ריקוד בשם הזה. נסו מילה אחת מהשם.', 'No dance by that name. Try just one word of it.');
    else if (found.length === 1) note.textContent = t('ריקוד אחד', '1 dance');
    else note.textContent = found.length > LIMIT ? t(`${LIMIT} מתוך ${found.length} ריקודים`, `${LIMIT} of ${found.length} dances`) : t(`${found.length} ריקודים`, `${found.length} dances`);
  }
  function labels() {
    const text = t('חיפוש ריקוד', 'Search for a dance');
    document.querySelectorAll('.find-open').forEach((b) => { b.setAttribute('aria-label', text); b.title = text; });
    dialog.setAttribute('aria-label', text);
    dialog.querySelector('label').textContent = text;
    input.placeholder = t('שם ריקוד או יוצר', 'Dance or creator');
    close.textContent = t('סגירה', 'Close');
  }
  document.querySelectorAll('.find-open').forEach((b) => {
    b.type = 'button';
    b.innerHTML = glyph;
    b.onclick = () => {
      input.value = '';
      update();
      dialog.showModal();
      input.focus();
    };
  });
  input.oninput = update;
  close.onclick = () => dialog.close();
  dialog.onclick = (e) => { if (e.target === dialog) dialog.close(); };
  dialog.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    const [first] = input.value.trim() ? search(input.value) : [];
    if (first) choose(first);
  };
  document.addEventListener('nissim-language-change', () => { labels(); if (dialog.open) update(); });
  addEventListener('hashchange', () => { if (dialog.open) dialog.close(); });
  labels();
})();
