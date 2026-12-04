from pathlib import Path
import subprocess

BASE = Path(__file__).resolve().parents[1]

def read(relative):
    return (BASE / relative).read_text(encoding='utf-8')

def test_native_spotify_auth_is_pkce_and_no_secret():
    src = read('android/app/src/main/java/com/trackroom/mobile/SpotifyConnector.kt')
    assert 'code_challenge_method" to "S256"' in src
    assert 'grant_type" to "authorization_code"' in src
    assert '127.0.0.1' in src
    assert 'client_secret' not in src.lower()
    assert 'spotify_refresh_token' in src
    assert 'Spotify 계정 인증' in src

def test_spotify_lookup_is_disambiguated_and_device_is_chosen():
    src=read('android/app/src/main/java/com/trackroom/mobile/SpotifyConnector.kt')
    assert '/v1/search?q=' in src
    assert 'type=track&limit=8' in src
    assert 'chooseSpotifyTrack' in src
    assert '/me/player/devices' in src
    assert 'device_ids' in src
    assert 'is_restricted' in src
    assert '/me/player/play?device_id=' in src

def test_spotify_remote_commands_sync_with_legacy_external_sessions():
    main=read('android/app/src/main/java/com/trackroom/mobile/MainActivity.kt')
    src=read('android/app/src/main/java/com/trackroom/mobile/SpotifyConnector.kt')
    assert 'spotify.select(requested == "spotify")' in main
    assert '"permission", "connect" -> spotify.connect()' in main
    assert '"disconnect" -> spotify.disconnect()' in main
    assert '"sync", "select" -> spotify.sync()' in main
    assert 'spotify.command(action, position)' in main
    assert 'Spotify 계정 인증' in src
    assert 'put("observedAtMs", System.currentTimeMillis())' in src
    assert 'put("durationMs", length)' in src
    assert 'sendMediaSnapshot(state)' in main

def test_web_spotify_controls_and_version():
    html=read('public/index.html')
    js=read('public/native-streaming.js')
    sw=read('public/sw.js')
    assert 'v6.11.0' in html
    assert 'trackroom-shell-v6.11.0' in sw
    assert 'data-spotify-tools' in js
    assert "'connect'" in js and "'disconnect'" in js
    assert 'trackroom:media-tick' in js
    assert 'trackroom:media-tick' in read('public/app.js')
    assert 'document.hidden' in js

def test_browser_bridge_with_mock_spotify():
    subprocess.run(['node', str(BASE/'tests/spotify_v611_smoke.js')],check=True,capture_output=True,text=True)
