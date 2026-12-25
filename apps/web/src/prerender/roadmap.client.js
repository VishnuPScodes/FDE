// Inlined into /roadmap. The page is complete without it: this adds the planner and the moving road.
(function () {
  var plan = document.getElementById('plan');
  var road = document.getElementById('road');
  var stops = Array.prototype.slice.call(road.querySelectorAll('.r-stop'));
  var pace = document.getElementById('pace');
  road.classList.add('is-live');

  function update() {
    var start = plan.querySelector('input[name=start]:checked');
    var skip = start.dataset.skip;
    var hours = 0;
    var first = null;
    document.querySelectorAll('[data-phase]').forEach(function (item) {
      item.classList.toggle('is-skipped', skip !== '' && item.dataset.phase === skip);
    });
    stops.forEach(function (stop) {
      if (stop.dataset.phase === skip) return;
      hours += Number(stop.dataset.hours);
      first = first || stop;
    });
    var weeks = Math.ceil(hours / Number(pace.value));
    var finish = new Date(Date.now() + weeks * 7 * 864e5);
    document.getElementById('pace-out').textContent = pace.value;
    document.getElementById('finish').textContent = finish.toLocaleDateString('en', { month: 'long', year: 'numeric' });
    document.getElementById('plan-note').textContent = weeks + (weeks === 1 ? ' week. ' : ' weeks. ') + start.dataset.note + ' Your own projects take extra time.';
    document.getElementById('plan-go').href = '#' + first.id;
  }
  plan.addEventListener('input', update);
  // Carry the answer into level 1, unless they already chose one there (see hooks/useTopicStart.ts).
  document.getElementById('plan-start').addEventListener('click', function () {
    var start = plan.querySelector('input[name=start]:checked').dataset.start;
    if (!start) return;
    try {
      var saved = JSON.parse(localStorage.getItem('fde-topic-starts') || '{}');
      if (saved['python-basics']) return;
      saved['python-basics'] = start;
      localStorage.setItem('fde-topic-starts', JSON.stringify(saved));
    } catch { /* storage blocked */ }
  });
  plan.addEventListener('submit', function (event) { event.preventDefault(); });
  update();

  var queued = false;
  function draw() {
    queued = false;
    var middle = window.innerHeight * 0.55;
    var box = road.getBoundingClientRect();
    road.style.setProperty('--done', Math.max(0, Math.min(1, (middle - box.top) / box.height)));
    stops.forEach(function (stop) {
      var top = stop.getBoundingClientRect().top;
      stop.classList.toggle('is-reached', top < middle);
      if (top < window.innerHeight * 0.72) stop.classList.add('is-seen');
    });
  }
  function onScroll() { if (!queued) { queued = true; requestAnimationFrame(draw); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  draw();
})();
