// TRACKROOM v6.11.4: Spotify account playback + existing Android MediaSession. No audio is copied.
(() => {
  'use strict';
  const enabled = /(?:^|\s)TRACKROOMAndroid\/[0-9]+(?:\.[0-9]+)*(?=\s|$)/i.test(navigator.userAgent);
  const SERVICES = [
    ['melon','멜론'], ['genie','지니뮤직'], ['flo','FLO'],
    ['bugs','벅스'], ['youtube','YouTube Music'], ['spotify','Spotify']
  ];
  const STORAGE = 'trackroom.stream.provider';
  let snapshot = null;
  let settingsNote = '';
  let settingsTimer = null;
  let settingsPending = null;
  const bridgeAvailable = () => typeof window.TrackroomNativeBridge?.postMessage === 'function';
  function setNote(message) {
    settingsNote = message;
    const el = document.getElementById?.('streamingSettingsDiagnostic');
    if (el) el.textContent = message;
  }
  function clearPending() {
    if (settingsTimer !== null) clearTimeout(settingsTimer);
    settingsTimer = null;
    settingsPending = null;
  }
  function dispatchNative(url) {
    if (bridgeAvailable()) window.TrackroomNativeBridge.postMessage(url);
    else window.location.assign(url);
  }
  if (enabled) document.documentElement.classList.add('trackroom-android');

  function preferred() {
    let stored = '';
    try { stored = localStorage.getItem(STORAGE) || ''; } catch {}
    const profile = window.TRACKROOM_USER_PLATFORM || '';
    return SERVICES.some(x => x[0] === stored) ? stored :
      enabled ? 'spotify' : SERVICES.some(x => x[0] === profile) ? profile : 'melon';
  }
  const safeHTML = value => String(value ?? '').replace(/[&<>"']/g,
    c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const formatTime = ms => {
    if (!Number.isFinite(ms) || ms < 0) return '--:--';
    const secs = Math.floor(ms / 1000);
    return `${Math.floor(secs/60)}:${String(secs%60).padStart(2,'0')}`;
  };
  const buttonText = p => p === 'spotify' ? 'Spotify에서 재생' : '음악 앱에서 재생';

  function controls(track) {
    if (!enabled || !track) return '';
    const options = SERVICES.map(([id,name]) =>
      `<option value="${id}" ${preferred()===id?'selected':''}>${safeHTML(name)}</option>`).join('');
    return `<section class="trackroom-stream-box" data-trackroom-stream="1"
      data-track-title="${safeHTML(String(track.title || '').slice(0,160))}"
      data-track-artist="${safeHTML(String(track.artist || '').slice(0,160))}">
      <label class="trackroom-stream-label">내 스트리밍 앱으로 듣기</label>
      <div class="trackroom-stream-row">
        <select class="trackroom-stream-select" aria-label="연결할 스트리밍 앱">${options}</select>
        <button class="trackroom-stream-play" type="button" data-trackroom-stream-play="1">${buttonText(preferred())}</button>
      </div>
      <section class="trackroom-media-panel" aria-label="외부 음악 앱 재생 상태">
        <div class="trackroom-media-head"><b>앱 재생 상태 동기화</b><span class="trackroom-media-chip" data-media-badge>확인 중</span></div>
        <div class="trackroom-media-now">
          <b class="trackroom-media-track" data-media-title>연결 상태 확인 중</b>
          <small class="trackroom-media-artist" data-media-artist></small>
          <small class="trackroom-media-desc" data-media-description>TRACKROOM은 음악 앱의 오디오를 복사하거나 저장하지 않아.</small>
        </div>
        <button type="button" class="trackroom-media-permission" data-media-permission hidden>계정 연결하기</button>
        <div class="trackroom-spotify-actions" data-spotify-tools hidden>
          <button type="button" data-spotify-open>Spotify 앱 열기</button>
          <button type="button" data-spotify-disconnect>Spotify 연결 해제</button>
        </div>
        <button type="button" class="trackroom-media-refresh" data-media-refresh>상태 새로고침</button>
        <div class="trackroom-media-player" data-media-player hidden>
          <input class="trackroom-media-seek" data-media-seek type="range" min="0" max="100" step="1000" value="0" aria-label="외부 음악 앱 재생 위치" />
          <div class="trackroom-media-time"><span data-media-time>--:--</span><span data-media-duration>--:--</span></div>
          <div class="trackroom-media-buttons">
            <button type="button" data-media-command="previous" aria-label="이전 곡">⏮</button>
            <button type="button" data-media-command="play" aria-label="재생">▶</button>
            <button type="button" data-media-command="pause" aria-label="일시정지" hidden>Ⅱ</button>
            <button type="button" data-media-command="next" aria-label="다음 곡">⏭</button>
          </div>
          <button type="button" class="trackroom-media-search" data-media-command="playFromSearch" hidden>이 추천곡 재생 요청</button>
          <small class="trackroom-media-support" data-media-support></small>
        </div>
      </section>
      <small class="trackroom-stream-hint">Spotify: 내 계정으로 로그인해 Spotify 앱의 음악을 재생하고 상태를 연동해. 음원은 TRACKROOM에 저장되지 않아. 멜론 등은 Android 미디어 세션을 이용해.</small>
    </section>`;
  }

  function send(action, values = {}) {
    if (!enabled) return false;
    const params = new URLSearchParams({action, ...values});
    dispatchNative(`trackroom-native://media?${params.toString()}`);
    return true;
  }
  let requestSequence = 0;
  function newRequestId() { return `${Date.now()}-${++requestSequence}`; }
  function play(track, provider) {
    if (!enabled || !track?.title || !track?.artist) return false;
    if (!SERVICES.some(s => s[0] === provider)) return false;
    if (provider === 'spotify') {
      try { localStorage.setItem(STORAGE, 'spotify'); } catch {}
      if (snapshot?.provider !== 'spotify') snapshot = null;
    }
    const spotifyId = track.sourcePlatform === 'spotify' && /^[A-Za-z0-9]{22}$/.test(String(track.sourceId || '')) ? String(track.sourceId) : '';
    const params = new URLSearchParams({provider,
      album:String(track.album || '').slice(0,160),
      durationMs:String(Math.max(0,Math.round(Number(track.durationMs)||0))),
      requestId:String(track.requestId || '').slice(0,80),
      title:String(track.title).slice(0,160), artist:String(track.artist).slice(0,160),
      musicUrl:spotifyId ? `spotify:track:${spotifyId}` : String(track.musicUrl || '').slice(0,900)});
    window.TrackroomPauseLocalPreview?.();
    dispatchNative(`trackroom-native://play?${params.toString()}`);
    return true;
  }

  function liveState() {
    if (!snapshot || snapshot.provider !== 'spotify' || snapshot.state !== 'playing') return snapshot;
    const elapsed = Math.max(0, Date.now() - (Number(snapshot.observedAtMs) || Date.now()));
    const length = Math.max(0, Number(snapshot.durationMs) || 0);
    const position = Math.max(0, Number(snapshot.positionMs) || 0);
    return {...snapshot, positionMs:Math.min(length || Number.MAX_SAFE_INTEGER, position + elapsed)};
  }

  function updatePanels() {
    updateSettings();
    if (!enabled) return;
    const selected = preferred();
    const snapshot = liveState();
    document.querySelectorAll('[data-trackroom-stream]').forEach(panel => {
      const status = panel.querySelector('[data-media-badge]');
      const title = panel.querySelector('[data-media-title]');
      const artist = panel.querySelector('[data-media-artist]');
      const desc = panel.querySelector('[data-media-description]');
      const permission = panel.querySelector('[data-media-permission]');
      const refresh = panel.querySelector('[data-media-refresh]');
      const player = panel.querySelector('[data-media-player]');
      if (!status || !title || !permission || !player) return;
      const matches = snapshot?.provider === selected;
      const spotifyMode = selected === 'spotify';
      const canRead = matches && snapshot.permission === true;
      const connected = canRead && snapshot.connected === true;
      status.textContent = !snapshot || !matches ? '확인 중' : !canRead ? (spotifyMode ? '계정 연결 전' : '권한 필요') : connected ? '연결됨' : '재생 대기';
      status.dataset.status = connected ? 'connected' : !canRead ? 'permission' : 'waiting';
      permission.hidden = canRead;
      permission.textContent = spotifyMode ? 'Spotify 계정 연결하기' : '안드로이드 알림 접근 권한 연결';
      refresh.hidden = !canRead && matches;
      const spotifyTools = panel.querySelector('[data-spotify-tools]');
      if (spotifyTools) spotifyTools.hidden = !spotifyMode || !canRead;
      player.hidden = !connected;
      if (!canRead) {
        title.textContent = spotifyMode ? 'Spotify 계정 연결' : 'Android 음악 재생 정보 연결';
        artist.textContent = '';
        desc.textContent = spotifyMode
          ? 'Spotify Premium 계정으로 연결해 줘. Android 알림 접근 권한은 필요하지 않아.'
          : '사용자가 알림 접근 권한을 허용해야 음악 앱의 MediaSession을 읽을 수 있어.';
      } else if (!connected) {
        title.textContent = `${snapshot.providerName || '음악 앱'}에서 재생 중인 곡이 없어`;
        artist.textContent = '';
        desc.textContent = snapshot.message || (spotifyMode
          ? 'Spotify 앱을 열고 곡을 재생하거나 TRACKROOM에서 원하는 곡을 골라 줘.'
          : '음악 앱을 열고 먼저 아무 곡이나 재생한 뒤 상태를 새로고침해 줘.');
      } else {
        title.textContent = snapshot.title || '곡 제목을 제공하지 않음';
        artist.textContent = [snapshot.artist,snapshot.album].filter(Boolean).join(' · ');
        desc.textContent = (snapshot.state === 'playing' ? '음악 앱에서 재생 중' : snapshot.state === 'paused' ? '음악 앱에서 일시정지됨' : '재생 상태 확인 중') +
          (snapshot.deviceName ? ` · ${snapshot.deviceName}` : '');
        const seek = panel.querySelector('[data-media-seek]');
        const duration = Math.max(0, Number(snapshot.durationMs) || 0);
        const position = Math.max(0, Number(snapshot.positionMs) || 0);
        if (seek && seek.dataset.dragging !== 'yes') {
          seek.max = String(Math.max(1, duration));
          seek.value = String(Math.min(duration || 1, position));
          seek.disabled = !snapshot.canSeek || !duration;
        }
        panel.querySelector('[data-media-time]').textContent = formatTime(snapshot.positionMs);
        panel.querySelector('[data-media-duration]').textContent = formatTime(duration);
        const playing = snapshot.state === 'playing';
        const playBtn = panel.querySelector('[data-media-command="play"]');
        const pauseBtn = panel.querySelector('[data-media-command="pause"]');
        playBtn.hidden = playing;
        pauseBtn.hidden = !playing;
        playBtn.disabled = !snapshot.canPlay;
        pauseBtn.disabled = !snapshot.canPause;
        panel.querySelector('[data-media-command="next"]').disabled = !snapshot.canNext;
        panel.querySelector('[data-media-command="previous"]').disabled = !snapshot.canPrevious;
        const searchBtn = panel.querySelector('[data-media-command="playFromSearch"]');
        searchBtn.hidden = !snapshot.canPlayFromSearch;
        panel.querySelector('[data-media-support]').textContent = snapshot.canPlayFromSearch
          ? '곡 검색 재생 명령 지원 표시됨 · 실제 정확한 곡 재생 여부는 확인 필요'
          : '이 앱은 곡 지정 검색 재생을 지원한다고 표시하지 않았어.';
      }
    });
  }

  function updateSettings() {
    const status = document.getElementById?.('streamingSettingsStatus');
    if (!status) return;
    const connect = document.getElementById('streamingSettingsConnect');
    const refresh = document.getElementById('streamingSettingsRefresh');
    if (!connect || !refresh) return;
    connect.disabled = !enabled;
    refresh.disabled = !enabled;
    if (!enabled) {
      status.textContent = '웹 브라우저/PWA로 인식됨 · Android Studio로 설치한 TRACKROOM 앱을 실행해 줘.';
      return;
    }
    const spotify = snapshot?.provider === 'spotify' ? snapshot : null;
    status.textContent = 'Android 네이티브 앱 인식 완료 · ' + (spotify?.permission
      ? (spotify.connected ? 'Spotify 연결됨 · ' + (spotify.title || '재생 상태 확인됨') : 'Spotify 계정 인증됨 · 재생 기기 확인 필요')
      : 'Spotify 연결 전 또는 상태 확인 중');
    connect.textContent = spotify?.permission ? 'Spotify 계정 연결 다시 확인' : 'Spotify 계정 연결하기';
    setNote(settingsNote || (bridgeAvailable() ? 'Android 메시지 연결 사용 가능.' : '기존 Android 연결 방식 사용 중.'));
  }

  function chooseSpotify(action) {
    if (!enabled) return;
    try { localStorage.setItem(STORAGE, 'spotify'); } catch {}
    if (snapshot?.provider !== 'spotify') snapshot = null;
    document.querySelectorAll('.trackroom-stream-select').forEach(select => {
      select.value = 'spotify';
      const playButton = select.closest('[data-trackroom-stream]')?.querySelector('.trackroom-stream-play');
      if (playButton) playButton.textContent = buttonText('spotify');
    });
    clearPending();
    settingsPending = action;
    setNote(action === 'connect' ? '연결 버튼 입력 확인 · Android 앱에 인증 요청 중…' : 'Android 앱에 상태 확인 요청 중…');
    settingsTimer = setTimeout(() => {
      const request = settingsPending;
      clearPending();
      setNote(request === 'connect'
        ? '아직 Android 응답이 없어. Client ID 입력창이 열렸다면 입력을 계속해 줘. 창이 없다면 최신 Android 앱을 설치해 줘.'
        : 'Android 상태 응답이 없어. 최신 Android 앱 설치 및 실행 여부를 확인해 줘.');
    }, 8000);
    try { send(action, {provider:'spotify'}); }
    catch (error) { clearPending(); setNote('Android 연결 요청 실패: ' + (error?.message || '알 수 없는 오류')); }
    // Dispatch first so a rendering error cannot prevent the request.
    try { updatePanels(); } catch (error) { console.warn('TRACKROOM panel update', error); }
  }

  function initSettings() {
    const connect = document.getElementById?.('streamingSettingsConnect');
    const refresh = document.getElementById?.('streamingSettingsRefresh');
    if (connect && refresh) {
      connect.addEventListener('click', event => { event.preventDefault(); chooseSpotify('connect'); });
      refresh.addEventListener('click', event => { event.preventDefault(); chooseSpotify('sync'); });
      updateSettings();
    }
  }

  function bind(root) {
    if (!enabled || !root) return;
    root.querySelectorAll('[data-trackroom-stream]').forEach(panel => {
      const select = panel.querySelector('.trackroom-stream-select');
      if (!select || select.dataset.bound) return;
      select.dataset.bound = '1';
      select.value = preferred();
      select.addEventListener('change', () => {
        if (!SERVICES.some(s => s[0] === select.value)) return;
        try { localStorage.setItem(STORAGE, select.value); } catch {}
        snapshot = null;
        document.querySelectorAll('.trackroom-stream-select').forEach(s => {
          s.value = select.value;
          const btn = s.closest('[data-trackroom-stream]')?.querySelector('.trackroom-stream-play');
          if (btn) btn.textContent = buttonText(select.value);
        });
        updatePanels();
        send('select', {provider:select.value});
      });
    });
    updatePanels();
    if (!snapshot) send('sync', {provider:preferred()});
  }

  // User-initiated commands only. Nothing is automatically dispatched to music apps.
  document.addEventListener('click', event => {
    const btn = event.target.closest('[data-trackroom-stream-play], [data-media-command], [data-media-permission], [data-media-refresh], [data-spotify-open], [data-spotify-disconnect]');
    if (!btn || !enabled) return;
    const panel = btn.closest('[data-trackroom-stream]');
    if (!panel) return;
    event.preventDefault();
    const provider = panel.querySelector('.trackroom-stream-select')?.value || preferred();
    if (btn.matches('[data-media-permission]')) return send(provider === 'spotify' ? 'connect' : 'permission', {provider});
    if (btn.matches('[data-spotify-open]')) return send('openApp', {provider:'spotify'});
    if (btn.matches('[data-spotify-disconnect]')) return send('disconnect', {provider:'spotify'});
    if (btn.matches('[data-media-refresh]')) return send('sync', {provider});
    if (btn.matches('[data-media-command]')) {
      if (btn.disabled) return;
      const action = btn.dataset.mediaCommand;
      if (action === 'playFromSearch') return send(action, {provider,
        title:panel.dataset.trackTitle || '', artist:panel.dataset.trackArtist || ''});
      return send(action, {provider});
    }
    if (!btn.matches('[data-trackroom-stream-play]')) return;
    let track = null;
    if (panel.closest('#bubbleDetail')) {
      track = window.TrackroomRoomStreamSongById?.(window.TrackroomRoomStreamSelectedId?.());
    } else if (panel.closest('#roomPlaybackOverlay')) {
      track = window.TrackroomRoomStreamActiveSong?.();
    }
    if (!track) track = {title:panel.dataset.trackTitle, artist:panel.dataset.trackArtist};
    const requestId = newRequestId();
    track = {...track,requestId};
    window.dispatchEvent(new CustomEvent('trackroom:external-stream', {detail:{provider,track}}));
    play(track, provider);
  });

  document.addEventListener('input', event => {
    if (event.target.matches?.('[data-media-seek]')) event.target.dataset.dragging = 'yes';
  });
  document.addEventListener('change', event => {
    const seek = event.target;
    if (!seek.matches?.('[data-media-seek]')) return;
    const panel = seek.closest('[data-trackroom-stream]');
    seek.dataset.dragging = 'no';
    if (panel && snapshot?.canSeek) send('seek', {
      provider:panel.querySelector('.trackroom-stream-select')?.value || preferred(),
      toMs:String(Math.max(0,Math.round(Number(seek.value)||0)))
    });
  });
  window.addEventListener('trackroom:media-session', event => {
    const state = event.detail;
    if (!state || typeof state !== 'object' || typeof state.provider !== 'string') return;
    snapshot = state;
    if (settingsPending === 'sync' && state.provider === 'spotify') { clearPending(); setNote('Android 앱 상태 응답 확인 · ' + (state.message || (state.permission ? 'Spotify 인증됨' : 'Spotify 계정 연결 전'))); }
    updatePanels();
  });
  window.addEventListener('trackroom:native-ack', event => {
    const action = event.detail?.action;
    if (settingsPending && action === settingsPending) {
      clearPending();
      setNote(action === 'connect' ? 'Android 앱이 인증 요청을 받았어. Client ID 또는 Spotify 로그인 화면을 확인해 줘.' : 'Android 앱이 상태 확인 요청을 받았어.');
    }
  });
  window.addEventListener('trackroom:native-result', event => {
    const data = event.detail || {};
    if (typeof data.message === 'string') {
      clearPending();
      setNote(data.message);
      window.TrackroomNativeStatus?.(data.message, !data.ok);
    }
  });
  document.addEventListener('DOMContentLoaded', () => { initSettings(); if (enabled) send('sync', {provider:preferred()}); });
  if (enabled) setInterval(() => {
    if (!document.hidden && snapshot?.provider === 'spotify' && snapshot.state === 'playing') {
      updatePanels();
      window.dispatchEvent(new CustomEvent('trackroom:media-tick'));
    }
  }, 1000);
  window.TrackroomStreaming = {enabled,controls,bind,play,preferred,send,formatTime,state:liveState,newRequestId};
})();
