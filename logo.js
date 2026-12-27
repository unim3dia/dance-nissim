/* The Nissim TV logo: a television and its banner on the feed, a phone and the same banner on Nissim TV.
   Pressing either switches its screen on, with the dancers on it, then opens the other place. */
(() => {
  const VERSION = 'phone7';
  const WAVE = 3300; // How long the dancers stay when the logo leads nowhere new.
  const LEAVE = 1600; // How long they are seen before the logo opens the other place.
  const picture = (part, theme, size) => `<img src="assets/logo-${part}-${theme}.webp?v=${VERSION}" alt="" ${size} draggable="false"`;
  const figure = (device) => (theme) => `<span class="tv-mark is-${device} is-for-${theme}" aria-hidden="true"><span class="tv-mark-figure">${picture(device, theme, 'width="480" height="521"')} class="tv-mark-set">
    <span class="tv-mark-screen"><span class="tv-mark-picture">${device === 'phone' ? picture('line', theme, 'width="492" height="218"') : picture('dancers', theme, 'width="336" height="180"')}></span></span></span></span>`;
  window.nissimLogo = (...themes) => themes.map(figure('tv')).join('');
  window.nissimPhoneLogo = (...themes) => themes.map(figure('phone')).join('');

  let timer;
  const settle = () => {
    clearTimeout(timer);
    document.querySelectorAll('.is-on').forEach((link) => link.classList.remove('is-on'));
  };
  document.addEventListener('click', (e) => {
    const link = e.target.closest?.('.feed-logo, #tvHome');
    if (!link || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const leads = location.hash !== link.hash;
    // A second press does not wait, and neither does anyone who asked for less motion.
    if (leads && (link.classList.contains('is-on') || matchMedia('(prefers-reduced-motion: reduce)').matches)) return settle();
    e.preventDefault();
    settle();
    const from = location.hash;
    link.classList.add('is-on');
    timer = setTimeout(() => {
      if (leads && location.hash === from) location.hash = link.hash;
      settle();
    }, leads ? LEAVE : WAVE);
  });
  addEventListener('hashchange', settle);
})();
