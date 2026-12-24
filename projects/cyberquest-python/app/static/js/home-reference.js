const formatSeasonDate = isoDay => isoDay.split('-').reverse().join('.');

export function initHome(api, getDashboard) {
  const find = selector => document.querySelector(selector);
  find('.avatar').innerHTML = '<img src="/static/assets/home/academy-reference.webp" alt="">';
  const updateCheck = (kind, complete) => {
    const row = find(`[data-home-check="${kind}"]`);
    row.classList.toggle('is-complete', complete === true);
    row.querySelector('small').textContent = complete == null ? '—' : complete ? 'Орындалды' : 'Күтуде';
  };
  let request = 0;
  const updateActivity = async () => {
    const version = ++request;
    updateCheck('mission', getDashboard().mission_complete);
    try {
      const {overview} = await api('/statistics');
      if (version !== request) return;
      const today = overview.days.find(day => day.today)?.date;
      for (const kind of ['lesson', 'lab']) {
        updateCheck(kind, today ? overview.history.some(event => event.kind === kind && event.day === today) : null);
      }
      find('#home-mission-count').textContent = overview.completed_missions.toLocaleString('kk-KZ');
    } catch {
      if (version !== request) return;
      for (const kind of ['lesson', 'lab']) updateCheck(kind, null);
      find('#home-mission-count').textContent = '—';
    }
  };
  const updateSeason = async () => {
    const title = find('#home-season-title');
    try {
      const {season} = await api('/leaderboard');
      if (!season) {
        title.textContent = 'Маусым жарияланбаған';
        return;
      }
      title.textContent = season.title;
      const dates = [season.start, season.end].map(formatSeasonDate);
      find('#home-season-dates').textContent = dates.join(' – ');
      if (season.status !== 'active') {
        find('#home-season-caption').textContent = season.status === 'upcoming' ? 'Келесі маусым' : 'Соңғы маусым';
      }
    } catch {
      title.textContent = 'Маусым дерегі қолжетімсіз';
    }
  };
  window.addEventListener('cyberquest:progress-updated', updateActivity);
  void updateActivity();
  void updateSeason();
}
