// The room behind the feed: a blue wall and a varnished court floor that the video stands on.
(() => {
  const feed = document.getElementById('feed'), canvas = feed?.querySelector('.room-floor');
  if (!canvas) return;
  const c = canvas.getContext('2d'), size = canvas.width;
  // Six dances to a room, then on to the next, and round again. The numbers are the mockups Aylon picked.
  const ROOMS = [
    { name: '15', tone: [223, 162, 90], seed: 89 },
    { name: '12', tone: [233, 196, 136], seed: 73 },
    { name: '11', tone: [212, 147, 74], seed: 71 },
    { name: '6', tone: [196, 130, 60], seed: 47 },
    { name: '3', tone: [227, 183, 119], seed: 37 },
  ];
  // A fixed seed lays the same boards on every visit.
  let seed, tone, shown;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const shade = (by) => 'rgb(' + tone.map((v) => Math.round(Math.max(0, Math.min(255, v + by)))).join(',') + ')';
  function board(x, y, length, width) {
    c.fillStyle = shade((random() - 0.5) * 34);
    c.fillRect(x, y, width, length);
    c.save();
    c.beginPath();
    c.rect(x, y, width, length);
    c.clip();
    for (let i = 0; i < width / 2.2; i++) {
      c.strokeStyle = random() < 0.7 ? `rgba(92,48,8,${0.05 + random() * 0.16})` : `rgba(255,232,190,${0.06 + random() * 0.14})`;
      c.lineWidth = 0.5 + random() * 1.3;
      const gx = x + random() * width;
      c.beginPath();
      c.moveTo(gx, y - 4);
      c.bezierCurveTo(gx + random() * 5 - 2.5, y + length * 0.3, gx + random() * 5 - 2.5, y + length * 0.6, gx + random() * 3 - 1.5, y + length + 4);
      c.stroke();
    }
    c.restore();
    c.strokeStyle = 'rgba(50,22,0,.38)';
    c.lineWidth = 1;
    c.strokeRect(x, y, width, length);
  }
  window.feedRoom = (at) => {
    const room = ROOMS[Math.floor(Math.max(0, at) / 6) % ROOMS.length];
    if (room === shown) return;
    shown = room;
    ({ seed, tone } = room);
    feed.dataset.room = room.name;
    for (let x = 0; x < size; x += 26) {
      for (let y = -random() * 200; y < size;) {
        const length = 90 + random() * 170;
        board(x, y, length, 26);
        y += length;
      }
    }
  };
  window.feedRoom(0);
  // The video keeps a 4:3 shape in the middle of the column, so the floor begins where its bottom edge is.
  const column = feed.querySelector('.feed-column');
  new ResizeObserver(() => {
    const width = column.clientWidth, height = column.clientHeight;
    if (!width || !height) return;
    feed.style.setProperty('--video-h', Math.min(height, (width * 3) / 4) + 'px');
    feed.style.setProperty('--video-w', Math.min(width, (height * 4) / 3) + 'px');
  }).observe(column);
})();
