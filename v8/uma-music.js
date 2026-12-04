(() => {
  const groups = window.umaMusicTracks;
  if (!groups) return;
  let host = window;
  try { if (parent.umaSingle) host = parent; } catch {}
  const key = 'uma-tracen-music-v1';
  const audio = () => {
    const a = new host.Audio();
    a.preload = 'none';
    return a;
  };
  if (!host.umaMusic) {
    const player = audio();
    let stored = {};
    try { stored = JSON.parse(host.localStorage.getItem(key)) || {}; } catch {}
    let mode = stored.mode === 'manual' ? 'manual' : 'auto';
    let selected = Object.fromEntries(Object.keys(groups).map(k => [k, groups[k].find(t => t.id === stored[k]) || groups[k][0]]));
    let scene = 'daily', track = selected.daily, active = false, objectUrl = '', revision = 0, message = '';
    let volume = Number.isFinite(stored.volume) ? Math.min(1, Math.max(0, stored.volume)) : 0.35;
    player.volume = volume;
    const update = () => host.dispatchEvent(new host.Event('uma-music-change'));
    const save = () => {
      try { host.localStorage.setItem(key,JSON.stringify({mode,volume,daily:selected.daily.id,race:selected.race.id})); } catch {}
    };
    const load = (next, play = active) => {
      const current = ++revision;
      player.pause();
      track = next;
      player.loop = !!track.local;
      player.src = track.src;
      active = play;
      message = '';
      if (play) player.play().catch(() => {
        if (current !== revision) return;
        active = false; message = '无法播放，请重试或选择本地音频。'; update();
      });
      update();
    };
    player.addEventListener('ended', () => {active = false; update();});
    player.addEventListener('error', () => {
      if (!active) return;
      active = false; message = '音源暂时不可用，可切换曲目。'; update();
    });
    host.umaMusic = Object.freeze({
      view: () => ({mode,selected,track,active,volume,message,scene}),
      setScene(next) {
        if (next === scene || !groups[next]) return;
        scene = next;
        if (mode === 'auto' && !track.local) load(selected[scene]);
        else update();
      },
      setMode(next) {
        mode = next === 'auto' ? 'auto' : 'manual'; save();
        if (mode === 'auto') load(selected[scene]);
        else update();
      },
      select(group,id) {
        const next = groups[group]?.find(t => t.id === id);
        if (!next) return;
        selected[group] = next; save();
        load(next,true);
      },
      toggle() {
        if (active) {++revision; active = false; player.pause(); update();}
        else if (!player.getAttribute('src') || player.ended || player.error) load(track,true);
        else {
          const current = ++revision;
          active = true; message = ''; update();
          player.play().catch(() => {
            if (current !== revision) return;
            active = false; message = '无法播放，请重试或换曲。'; update();
          });
        }
      },
      setVolume(next) { volume = Math.max(0,Math.min(1,next)); player.volume = volume; save(); update(); },
      local(file) {
        if (!file || !(file.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(file.name))) return;
        if (objectUrl) host.URL.revokeObjectURL(objectUrl);
        objectUrl = host.URL.createObjectURL(file);
        mode = 'manual'; save();
        load({name:file.name,src:objectUrl,local:true},true);
      }
    });
    try {host.addEventListener('pagehide', () => {player.pause(); if (objectUrl) host.URL.revokeObjectURL(objectUrl);},{once:true});} catch {}
  }
  const m = host.umaMusic;
  const panel = document.createElement('details');
  panel.className = 'uma-music';
  panel.innerHTML = '<summary>♫ 音乐</summary><div class="uma-music-box"><strong data-track></strong><div><button type="button" data-play>播放</button> <a data-source target="_blank" rel="noopener noreferrer">Apple Music</a></div><label>场景切换 <select data-mode><option value="auto">自动切换</option><option value="manual">不自动切换</option></select></label><div data-tracks></div><label>音量 <input data-volume type="range" min="0" max="1" step=".05"></label><label>播放本地音频 <input data-file type="file" accept="audio/*,.mp3,.ogg,.m4a,.flac,.wav"></label><small>官方原声试听；完整曲目可用自己的本地音频。</small><small data-message role="status"></small></div>';
  const q = s => panel.querySelector(s);
  for (const [group,tracks] of Object.entries(groups)) {
    const label = document.createElement('label');
    label.textContent = group === 'daily' ? '日常 · ' : '比赛 · ';
    const select = document.createElement('select');
    select.dataset.group = group;
    for (const t of tracks) select.add(new Option(t.name,t.id));
    const play = document.createElement('button');
    play.type = 'button'; play.textContent = '播放';
    play.setAttribute('aria-label', '播放'+(group === 'daily'?'日常':'比赛')+'选曲');
    play.onclick = () => m.select(group,select.value);
    select.onchange = () => m.select(group,select.value);
    label.append(select); q('[data-tracks]').append(label,play);
  }
  q('[data-play]').onclick = () => m.toggle();
  q('[data-mode]').onchange = e => m.setMode(e.target.value);
  q('[data-volume]').oninput = e => m.setVolume(+e.target.value);
  q('[data-file]').onchange = e => m.local(e.target.files[0]);
  const sync = () => {
    const s = m.view();
    q('[data-track]').textContent = s.track.name;
    q('[data-mode]').value = s.mode;
    q('[data-volume]').value = s.volume;
    q('[data-play]').textContent = s.active ? '暂停' : '播放';
    q('[data-message]').textContent = s.message;
    const a = q('[data-source]');
    a.hidden = !s.track.link;
    if (s.track.link) a.href = s.track.link;
    panel.querySelectorAll('[data-group]').forEach(e => {e.value=s.selected[e.dataset.group].id;});
  };
  const page = () => window.umaLocation || location;
  let lastFinish = '';
  const detect = () => {
    const p = page(), state = window.umaPreview?.get();
    const turn = state?.chatTurns?.at(-1);
    const inChat = p.pathname.endsWith('/chat.html');
    const card = turn?.race;
    const finish = state?.finish;
    const finishKey = finish ? [finish.title,finish.place,finish.date,state?.raceLog?.length].join('|') : '';
    const justFinished = inChat && lastFinish && finishKey && lastFinish !== finishKey;
    if (inChat && state?.started) lastFinish = finishKey || 'none';
    const isRace = p.pathname.endsWith('/races.html') || p.hash === '#result' ||
      (inChat && (['赛前','赛中','赛果'].includes(card?.stage) || !!justFinished));
    m.setScene(isRace ? 'race' : 'daily');
  };
  host.addEventListener('uma-music-change',sync);
  addEventListener('pagehide',()=>host.removeEventListener('uma-music-change',sync),{once:true});
  for (const e of ['pageshow','hashchange','uma-live-sync','uma-preview-state-change']) addEventListener(e,detect);
  document.body.append(panel);
  const css = document.createElement('style');
  css.textContent = '.uma-music{position:fixed;z-index:2100;right:16px;bottom:clamp(72px,13vh,124px);max-width:calc(100vw - 32px);font:500 14px/1.45 system-ui,sans-serif;color:#553b56}.uma-music>summary{cursor:pointer;width:max-content;margin-left:auto;border:1px solid #e6c6dc;border-radius:20px;padding:7px 13px;background:#fff2f9;box-shadow:0 4px 14px #4f364018}.uma-music-box{width:min(330px,calc(100vw - 32px));max-height:58vh;overflow:auto;box-sizing:border-box;display:grid;gap:8px;padding:12px;background:#fff9fd;border:1px solid #e6c6dc;border-radius:15px;box-shadow:0 8px 26px #4f364027}.uma-music:not([open]) .uma-music-box{display:none}.uma-music-box label{display:flex;align-items:center;gap:6px;min-width:0}.uma-music-box [data-tracks]{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px}.uma-music-box input,.uma-music-box select{min-width:0;max-width:100%;font:inherit}.uma-music-box button{font:inherit;background:#f9e3f0;color:inherit;border:1px solid #dfbfd5;border-radius:7px;padding:4px 8px;cursor:pointer}.uma-music-box a{color:#8a3762}.uma-music-box select{flex:1;background:#fff;color:inherit;border:1px solid #dcbcd4;border-radius:6px;padding:4px}.uma-music-box [hidden]{display:none}';
  document.head.append(css);
  sync(); detect();
})();
