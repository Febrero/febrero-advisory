// Beyond Presence receives speech from the server. This viewer only subscribes.
window.createDanielaAvatar = ({ video, audio, api, onReady, onSpeaking, onEnd }) => {
  const controller = new AbortController();
  const { signal } = controller;
  const tracks = new Map();
  let starting, room, sessionId = null, ready = false;

  function post(path, body) {
    return fetch(api + 'session' + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), mode: 'cors', cache: 'no-store', credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: path === '/end',
    });
  }

  function release() {
    if (!sessionId) return;
    post('/end', { session_id: sessionId }).catch(() => {});
    sessionId = null;
  }

  function stop() {
    if (signal.aborted) return;
    ready = false;
    controller.abort();
    release();
    for (const [element, track] of tracks) {
      track.detach(element);
      element.pause();
      element.srcObject = null;
    }
    tracks.clear();
    room?.disconnect().catch(() => {});
  }

  function lost() {
    const connected = ready;
    stop();
    if (connected) onEnd?.();
  }

  async function connect() {
    const sdk = await import('https://cdn.jsdelivr.net/npm/livekit-client@2.17.2/+esm');
    if (signal.aborted) return;
    sdk.setLogLevel(sdk.LogLevel.silent);
    // Let an in-flight allocation finish so even a late ID can be released.
    const response = await post('', {});
    if (!response.ok) throw new Error();
    const data = await response.json();
    sessionId = data.session_id;
    if (signal.aborted) return release();
    if (!sessionId || !data.livekit_url || !data.viewer_token) throw new Error();

    video.muted = video.playsInline = video.autoplay = true;
    // The conversation owns mute, including while the room connects.
    audio.autoplay = true;
    const { Room, RoomEvent, Track } = sdk;
    room = new Room({ adaptiveStream: false, dynacast: true });
    room.on(RoomEvent.Disconnected, lost);
    room.on(RoomEvent.TrackUnsubscribed, track => {
      if ([...tracks.values()].includes(track)) lost();
    });
    room.on(RoomEvent.ActiveSpeakersChanged, participants => {
      if (ready) onSpeaking?.(participants.some(p => !p.isLocal));
    });

    function subscribe(kind, element) {
      return new Promise((resolve, reject) => {
        room.on(RoomEvent.TrackSubscribed, async track => {
          if (signal.aborted || track.kind !== kind || tracks.has(element)) return;
          try {
            tracks.set(element, track);
            track.attach(element);
            await element.play();
            if (signal.aborted) return;
            // Only signal readiness once a decoded frame can be shown to the visitor.
            if (element === video && video.requestVideoFrameCallback) {
              video.requestVideoFrameCallback(resolve);
            } else resolve();
          } catch (error) { reject(error); }
        });
      });
    }
    await Promise.all([
      subscribe(Track.Kind.Video, video),
      subscribe(Track.Kind.Audio, audio),
      room.connect(data.livekit_url, data.viewer_token),
    ]);
    if (signal.aborted) return;
    ready = true;
    onReady?.(sessionId);
    return sessionId;
  }

  function start() {
    if (signal.aborted) return Promise.reject(new Error('Avatar closed'));
    if (starting) return starting;
    window.addEventListener('pagehide', stop, { signal });
    const timeout = setTimeout(stop, 14000);
    const cancelled = new Promise((_, reject) => signal.addEventListener('abort', reject, { once: true }));
    starting = Promise.race([connect(), cancelled]).catch(() => {
      stop();
      throw new Error('Avatar unavailable');
    }).finally(() => clearTimeout(timeout));
    return starting;
  }

  return { start, stop, get sessionId() { return ready ? sessionId : null; } };
};
