// The share button that sits beside the heart on every player, and the sheet it opens.
const shareIcons = {
  send: '<path d="m14 5 7 6-7 6v-4C8 13 5 15 3 19c0-6 4-10 11-10V5Z"/>',
  whatsapp: '<path d="M4 20l1.3-4.2A8.5 8.5 0 1 1 8.4 19L4 20Z"/><path d="M9 8.5c-.3 3.2 3.2 6.8 6.5 6.5l.8-1.700-2.2-1-1 1c-1.2-.4-2.3-1.500-2.8-2.700l1-1-1-2.200L9 8.500Z"/>',
  sms: '<path d="M21 11.5c0 4.100-4 7.500-9 7.500-1 0-2-.1-2.900-.4L4 21l1.400-4C4 15.600 3 13.700 3 11.500 3 7.400 7 4 12 4s9 3.400 9 7.500Z"/>',
  facebook: '<path d="M14.500 21v-8h3l.5-3.500h-3.500V7.500c0-1 .5-1.800 2-1.800H18V2.700c-.4-.1-1.400-.2-2.600-.2-2.700 0-4.400 1.600-4.400 4.500v2.500H8V13h3v8"/>',
  copy: '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700l-1.500 1.500M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700l1.500-1.5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
};
const shareSvg = (name) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + shareIcons[name] + '</svg>';

// A link that opens the feed on this dance, on the recording being watched.
const danceLink = (id) => location.origin + location.pathname + '#feed/' + id;

function shareButton(g, watching) {
  const button = element('button', 'share icon-button');
  button.type = 'button';
  button.innerHTML = shareSvg('send');
  const label = t('שיתוף הריקוד: ', 'Share dance: ') + title(g);
  button.setAttribute('aria-label', label);
  button.title = label;
  button.onclick = () => openShare(g, watching?.() || featuredRecordings(g)[0].id);
  return button;
}

const shareSheet = element('dialog', 'share-sheet');
document.body.append(shareSheet);

function openShare(g, id) {
  const url = danceLink(id), dance = title(g);
  const text = t('בואו לרקוד: ', 'Come dance: ') + dance;
  const choices = element('div', 'share-choices');
  const note = element('p', 'share-note');
  note.setAttribute('role', 'status');

  const choice = (name, label, href) => {
    const el = element(href ? 'a' : 'button', 'share-choice share-' + name);
    if (href) {
      el.href = href;
      if (href.startsWith('https:')) Object.assign(el, { target: '_blank', rel: 'noopener noreferrer' });
      el.onclick = () => setTimeout(() => shareSheet.close(), 300);
    } else el.type = 'button';
    el.innerHTML = shareSvg(name);
    el.append(element('span', '', label));
    choices.append(el);
    return el;
  };

  choice('whatsapp', t('וואטסאפ', 'WhatsApp'), 'https://wa.me/?text=' + encodeURIComponent(text + '\n' + url));
  choice('sms', t('הודעה', 'iMessage / Text'), 'sms:?&body=' + encodeURIComponent(text + '\n' + url));
  choice('facebook', t('פייסבוק', 'Facebook'), 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url));

  const field = element('input', 'share-url');
  Object.assign(field, { type: 'text', readOnly: true, value: url, dir: 'ltr' });
  field.setAttribute('aria-label', t('קישור לריקוד', 'Link to this dance'));
  field.onfocus = () => field.select();

  const copy = choice('copy', t('העתקת קישור', 'Copy link'));
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(url);
      note.textContent = t('הקישור הועתק', 'Link copied');
    } catch {
      // Browsers inside other apps often block the clipboard, but still allow copying a selection.
      field.select();
      note.textContent = document.execCommand('copy') ? t('הקישור הועתק', 'Link copied') : t('סמנו והעתיקו את הקישור', 'Select and copy the link');
    }
  };

  const close = element('button', 'share-close');
  close.type = 'button';
  close.innerHTML = shareSvg('close');
  close.setAttribute('aria-label', t('סגירה', 'Close'));
  close.onclick = () => shareSheet.close();

  shareSheet.setAttribute('aria-label', t('שיתוף הריקוד: ', 'Share dance: ') + dance);
  shareSheet.replaceChildren(close, element('p', 'share-lead', t('שתפו את הריקוד', 'Share the dance')), element('h2', '', dance), choices, field, note);
  shareSheet.showModal();
}

// Keys and swipes in the sheet must not move the player behind it.
shareSheet.addEventListener('keydown', (e) => e.stopPropagation());
shareSheet.addEventListener('pointerdown', (e) => e.stopPropagation());
shareSheet.addEventListener('click', (e) => { if (e.target === shareSheet) shareSheet.close(); });
addEventListener('hashchange', () => shareSheet.close());
