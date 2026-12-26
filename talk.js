// The site's own comments. The feed opens them for the dance on screen; the service that keeps them lives in comments/.
(() => {
  // The address of the published comments service. While it is empty, the comment button stays hidden.
  const PUBLISHED = '';
  const isTrial = location.hostname === 'localhost' && new URLSearchParams(location.search).has('comments'); // Try it at http://localhost:8138/?comments
  const SERVICE = isTrial ? 'http://localhost:8139' : PUBLISHED;
  const NAME_MAX = 40, BODY_MAX = 500, WAIT = 12000;
  const opener = document.querySelector('.feed-talk');
  if (!SERVICE) return void opener?.remove();

  const dialog = element('dialog', 'talk');
  dialog.innerHTML = `<header><h2 tabindex="-1" autofocus></h2><button type="button" class="talk-close"></button></header>
    <form><label for="talkBody"></label><textarea id="talkBody" rows="3" maxlength="${BODY_MAX}" required dir="auto"></textarea>
    <label for="talkName"></label><input id="talkName" maxlength="${NAME_MAX}" autocomplete="name" dir="auto">
    <div class="talk-trap" aria-hidden="true"><input name="website" tabindex="-1" autocomplete="off"></div>
    <button class="talk-send"></button><p class="talk-error" role="alert"></p></form>
    <p class="talk-note" role="status"></p><ul></ul>`;
  document.body.append(dialog);
  const $$ = (s) => dialog.querySelector(s);
  const body = $$('textarea'), who = $$('#talkName'), note = $$('.talk-note'), error = $$('.talk-error'), send = $$('.talk-send'), list = $$('ul'), form = $$('form');
  let dance = null, video = null, visit = 0, state = 'loading', comments = [];

  async function ask(path, options) {
    const response = await fetch(SERVICE + path, { ...options, signal: AbortSignal.timeout(WAIT) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    return data;
  }
  const PROBLEMS = {
    link: () => t('אי אפשר לשלוח קישורים בתגובה. מחקו את הקישור ונסו שוב.', 'Comments can’t include links. Remove the link and try again.'),
    slow: () => t('שלחתם כמה תגובות ברצף. חכו דקה ונסו שוב.', 'That’s a few comments in a row. Wait a minute and try again.'),
    closed: () => t('התגובות סגורות כרגע.', 'Comments are closed right now.'),
    empty: () => t('כתבו תגובה לפני השליחה.', 'Write a comment before sending.'),
  };
  const problem = (e) => (PROBLEMS[e.message] || (() => t('התגובה לא נשלחה. בדקו את החיבור לאינטרנט ונסו שוב.', 'Your comment wasn’t sent. Check your internet connection and try again.')))();

  function row(comment) {
    const li = element('li'), head = element('p', 'talk-who'), text = element('p', 'talk-text', comment.body);
    const name = element('strong', '', comment.name || t('אורח', 'Guest'));
    name.dir = 'auto';
    text.dir = 'auto';
    head.append(name, element('time', '', new Date(comment.created).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' })));
    li.append(head, text);
    return li;
  }
  function render() {
    list.replaceChildren(...comments.map(row));
    form.hidden = state === 'closed';
    if (state === 'loading') note.textContent = t('טוענים תגובות', 'Loading comments');
    else if (state === 'failed') note.textContent = t('התגובות לא נטענו. סגרו ונסו שוב.', 'Comments didn’t load. Close this and try again.');
    else if (state === 'closed') note.textContent = PROBLEMS.closed();
    else note.textContent = comments.length ? '' : t('עוד אין תגובות לריקוד הזה. כתבו את הראשונה.', 'No comments on this dance yet. Write the first one.');
  }
  function labels() {
    if (dance) $$('h2').textContent = title(dance);
    dialog.setAttribute('aria-label', t('תגובות', 'Comments'));
    $$('.talk-close').textContent = t('סגירה', 'Close');
    $$('[for=talkBody]').textContent = t('התגובה שלכם', 'Your comment');
    $$('[for=talkName]').textContent = t('השם שלכם (לא חובה)', 'Your name (optional)');
    send.textContent = t('שליחה', 'Send');
    render();
  }
  async function open(detail) {
    const run = ++visit;
    dance = groups.get(detail.key);
    video = detail.video;
    comments = [];
    state = 'loading';
    error.textContent = '';
    who.value = read('comment-name', '');
    labels();
    dialog.showModal();
    dialog.scrollTop = 0;
    let next;
    try {
      const data = await ask('/comments?v=' + dance.records.map((v) => v.id).join());
      next = { state: data.open ? 'open' : 'closed', comments: data.comments };
    } catch {
      next = { state: 'failed', comments: [] };
    }
    if (run !== visit) return;
    ({ state, comments } = next);
    render();
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    const run = visit;
    error.textContent = '';
    if (!body.value.trim()) return void (error.textContent = PROBLEMS.empty());
    send.disabled = true;
    try {
      const { comment } = await ask('/comments', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ video, name: who.value, body: body.value, website: form.elements.website.value }) });
      write('comment-name', who.value.trim());
      body.value = '';
      if (run !== visit || !comment) return;
      comments = [comment, ...comments];
      state = 'open';
      render();
      list.firstElementChild.classList.add('is-new');
    } catch (failure) {
      error.textContent = problem(failure);
    } finally {
      send.disabled = false;
    }
  };
  $$('.talk-close').onclick = () => dialog.close();
  dialog.onclick = (e) => { if (e.target === dialog) dialog.close(); };
  document.addEventListener('nissim-open-comments', (e) => open(e.detail));
  document.addEventListener('nissim-language-change', labels);
  addEventListener('hashchange', () => { if (dialog.open) dialog.close(); });
  labels();
})();
