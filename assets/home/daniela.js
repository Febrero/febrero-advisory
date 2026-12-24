(() => {
  'use strict';
  const panel = document.getElementById('daniela');
  const get = selector => panel.querySelector(selector);
  const launcher = document.querySelector('.ask-daniela');
  const connect = get('.da-connect');
  const mic = get('.da-mic');
  const speaker = get('.da-sound');
  const input = get('input');
  const log = get('.da-log');
  const scroller = get('.da-scroll');
  const prompts = get('.da-prompts');
  const credentials = document.querySelector('.experience');
  const recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const recorderFormat = ['audio/webm', 'audio/mp4', 'audio/ogg'].find(type => window.MediaRecorder?.isTypeSupported(type));
  const online = ['febreroai.com', 'www.febreroai.com'].includes(location.hostname);
  const api = (online ? 'https://daniela-web-production.up.railway.app' : '') + '/api/daniela/';
  const assetBase = document.currentScript?.src || location.href;
  const history = [];
  let lang, config = {}, active, busy = false, sound = false, avatar, recorder, output, context;
  let muted = false, greeted = false, opening = null;
  let noticeTimer, recordTimer, speechId = 0;
  const local = (pt, en) => lang === 'pt' ? pt : en;
  const greeting = () => local(
    'Olá, eu sou a Daniela! É um gosto falar consigo. Como é que posso ajudar?',
    'Hi, I’m Daniela, Febrero’s AI assistant. What task takes up most of your team’s time?'
  );
  // The four starter buttons have reviewed Portuguese takes. Send the actual
  // exchange on subsequent turns so follow-ups still have their full context.
  const starters = new Map([
    ['Que serviços oferecem?', {
      text: 'Criamos assistentes como eu, automatizamos tarefas e fazemos vídeos para empresas. Quer que lhe mostre um exemplo?',
      clip: 'voz/servicos.wav'
    }],
    ['O que posso automatizar?', {
      text: 'Imagine que recebe uma fatura por email. Podemos ler os dados e deixar tudo pronto para a sua equipa confirmar.',
      clip: 'voz/automatizar.wav'
    }],
    ['Quanto custa?', {
      text: 'Depende do projeto. Numa conversa de vinte minutos, pode explicar ao Pedro o que precisa e pedir uma estimativa.',
      clip: 'voz/preco.wav'
    }],
    ['Mostre-me um exemplo', {
      text: 'Uma construtora demorava até dois meses a preparar um orçamento a partir das plantas. Hoje, faz isso em poucas horas!',
      clip: 'voz/exemplo.wav'
    }],
  ]);
  const status = (text = '', transient = false) => {
    clearTimeout(noticeTimer);
    get('.da-status').textContent = text;
    if (transient) noticeTimer = setTimeout(() => status(), 5000);
  };
  const service = async (path, body, timeout = 30000) => {
    const request = new AbortController();
    const signal = active.signal;
    const cancel = () => request.abort();
    signal.addEventListener('abort', cancel);
    const timer = setTimeout(cancel, timeout);
    try {
      const response = await fetch(api + path, {
        signal: request.signal, cache: 'no-store', mode: online ? 'cors' : 'same-origin',
        credentials: 'omit', referrerPolicy: 'no-referrer',
        ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      });
      if (!response.ok) throw new Error('Unavailable');
      return await response.json();
    } finally {
      signal.removeEventListener('abort', cancel);
      clearTimeout(timer);
    }
  };

  function add(text, mine = false) {
    const line = document.createElement('p');
    line.textContent = text;
    if (mine) line.className = 'mine';
    log.appendChild(line);
    scroller.scrollTop = scroller.scrollHeight;
  }
  function updateControls() {
    mic.hidden = !(recorderFormat && navigator.mediaDevices && config.transcription) && !recognition;
    mic.setAttribute('aria-pressed', String(!!recorder));
    mic.disabled = busy;
    input.readOnly = !!recorder;
    input.placeholder = recorder ? local('A ouvir…', 'Listening…') : local('Escreva a sua pergunta…', 'Ask a question…');
    get('.da-send').disabled = !!recorder || busy || !input.value.trim();
    connect.hidden = !config.avatar || !config.voice;
    connect.disabled = !avatar && (busy || !!recorder);
    connect.setAttribute('aria-pressed', String(!!avatar));
    connect.title = !avatar ? local('Ligar vídeo', 'Start video') : avatar.sessionId ?
      local('Desligar vídeo', 'End video') : local('Cancelar ligação', 'Cancel connection');
    connect.setAttribute('aria-label', connect.title);
    panel.classList.toggle('connecting', !!avatar && !avatar.sessionId);
    connect.querySelector('span').textContent = !avatar ? local('Ligar vídeo', 'Start video') :
      avatar.sessionId ? local('Desligar', 'End video') : local('A ligar…', 'Connecting…');
    speaker.setAttribute('aria-pressed', String(sound));
    speaker.querySelector('use').setAttribute('href', sound ? '#sound' : '#silent');
    speaker.title = sound ? local('Desligar som', 'Mute') : local('Ouvir respostas', 'Read replies aloud');
    speaker.setAttribute('aria-label', speaker.title);
  }
  function stopAudio() {
    speechId++;
    output?.stop();
    output = null;
    window.speechSynthesis?.cancel();
    panel.classList.remove('speaking');
  }
  function prepareAudio() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (Audio) context ||= new Audio();
  }
  function enableAudio() {
    sound = true;
    muted = false;
    const audio = get('audio');
    audio.muted = false;
    if (audio.srcObject && audio.paused) audio.play().catch(() => {});
    prepareAudio();
    if (context && context.state !== 'running') context.resume().catch(() => {});
    updateControls();
  }
  function welcome(signal) {
    if (muted) return;
    // Resume during the opening gesture, before any request for server settings.
    prepareAudio();
    function start() {
      if (signal.aborted || !panel.open || muted || sound) return;
      enableAudio();
      intro();
    }
    if (!context || context.state === 'running') return start();
    const resume = () => context.resume().then(start, () => {});
    resume();
    // A direct #daniela visit can open the dialog before the first user gesture.
    // Let a tap on the conversation unlock sound, and let questions take priority.
    panel.addEventListener('click', event => {
      if (muted || sound || event.target === panel || event.target.closest('.da-stage button, a, .da-mic')) return;
      if (event.target.closest('button')) enableAudio();
      else resume();
    }, { capture: true, signal });
  }
  async function speak(answer) {
    if (!sound || !panel.open || answer.delivered) return;
    stopAudio();
    const current = speechId;
    const ended = () => {
      if (current !== speechId) return;
      output = null;
      panel.classList.remove('speaking');
    };
    if ((answer.audio || answer.clip) && context) {
      let buffer;
      if (answer.clip) {
        const player = context;
        try {
          const response = await fetch(new URL(answer.clip, assetBase), { signal: active.signal });
          if (!response.ok) throw new Error();
          buffer = await player.decodeAudioData(await response.arrayBuffer());
        } catch {
          if (current === speechId) status('Não foi possível ouvir a gravação.', true);
          return;
        }
        if (current !== speechId) return;
      } else {
        const bytes = Uint8Array.from(atob(answer.audio), c => c.charCodeAt(0));
        const samples = new Int16Array(bytes.buffer);
        buffer = context.createBuffer(1, samples.length, 16000);
        const channel = buffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++) channel[i] = samples[i] / 32768;
      }
      output = context.createBufferSource();
      output.buffer = buffer;
      output.connect(context.destination);
      output.onended = ended;
      output.start();
    } else if (lang === 'pt' && config.ai) {
      status('A voz da Daniela está indisponível. Podemos continuar por escrito.', true);
      return;
    } else if (window.speechSynthesis) {
      const line = new SpeechSynthesisUtterance(answer.text);
      line.lang = local('pt-PT', 'en-GB');
      if (lang === 'pt') {
        const voice = speechSynthesis.getVoices().find(v => /^pt[-_]pt$/i.test(v.lang));
        if (!voice) {
          status('A voz em português de Portugal está indisponível neste dispositivo.', true);
          return;
        }
        line.voice = voice;
      }
      line.onend = line.onerror = ended;
      speechSynthesis.speak(line);
    } else {
      status(local('O áudio está indisponível.', 'Audio is unavailable.'), true);
      return;
    }
    panel.classList.add('speaking');
  }

  async function intro() {
    // Audio can unlock before the first video frame or afterwards on a direct link.
    // Both paths meet here so we only send one greeting, to the right session.
    if (opening || (avatar && !avatar.sessionId) || !panel.open || !sound ||
        greeted || history.length || busy || recorder) return;
    greeted = true;
    const current = ++speechId;
    const session_id = avatar?.sessionId;
    let answer;
    try {
      if (location.protocol !== 'file:' && (session_id || lang === 'en')) {
        answer = await service('intro', { lang, session_id });
      }
    } catch {}
    if (current !== speechId || !sound || !panel.open || busy) return;
    if (session_id && avatar?.sessionId === session_id && !answer?.delivered) unavailable();
    if (lang === 'pt' && !answer?.audio && !answer?.delivered) {
      answer = { text: greeting(), clip: 'voz/ola.wav' };
    }
    speak(answer || { text: greeting() });
  }
  function disconnect() {
    const call = avatar;
    avatar = null;
    call?.stop();
    panel.classList.remove('live', 'speaking');
    updateControls();
  }
  function unavailable() {
    disconnect();
    status(local('Vídeo indisponível. Podemos continuar por voz ou texto.', 'Video unavailable. We can still talk by voice or text.'), true);
  }
  async function startVideo() {
    if (!panel.open || avatar || !config.avatar || !config.voice) return;
    const { signal } = active;
    const audio = get('audio');
    audio.muted = !sound;
    let call;
    try {
      call = window.createDanielaAvatar({
        video: get('video'), audio, api,
        onSpeaking(value) { if (call === avatar) panel.classList.toggle('speaking', value); },
        onEnd() { if (call === avatar) unavailable(); }
      });
      avatar = call;
      updateControls();
      await call.start();
      if (signal.aborted || call !== avatar) return;
      panel.classList.add('live');
      updateControls();
    } catch {
      if (signal.aborted || (call && call !== avatar)) return;
      unavailable();
    }
  }
  async function startConversation(signal) {
    if (location.protocol === 'file:') return;
    let settings;
    try { settings = await service('config', null, 3000); } catch { return; }
    if (signal.aborted || !panel.open) return;
    config = settings;
    updateControls();
    await startVideo();
  }
  connect.addEventListener('click', async () => {
    if (avatar) {
      disconnect();
      stopAudio();
      status();
      intro();
      return;
    }
    if (!muted) enableAudio();
    status();
    await startVideo();
    intro();
  });
  speaker.addEventListener('click', () => {
    if (sound) {
      sound = false;
      muted = true;
      stopAudio();
      if (avatar) get('audio').muted = true;
    } else {
      enableAudio();
      intro();
    }
    updateControls();
  });

  async function send(value) {
    const message = value.trim().slice(0, 600);
    if (!message || busy || !panel.open || recorder) return;
    const { signal } = active;
    stopAudio();
    busy = true;
    input.value = '';
    prompts.hidden = true;
    add(message, true);
    status(local('A preparar a resposta…', 'Thinking…'));
    updateControls();
    // If the visitor asks immediately, skip the welcome and speak their answer
    // through the avatar as soon as it is ready, or locally if video failed.
    if (opening) await opening;
    if (signal.aborted) return;
    // Live video routes speech through the avatar's room for lip sync.
    let answer = lang === 'pt' && !history.length && !avatar ? starters.get(message) : undefined;
    if (!answer && config.ai) {
      try {
        answer = await service('reply', {
          message, lang, history: history.slice(-8), voice: sound,
          session_id: sound ? avatar?.sessionId : undefined
        }, sound ? 40000 : 30000);
      } catch {}
    }
    if (signal.aborted) return;
    if (!answer?.text) {
      answer = { text: window.danielaOfflineReply(message, lang, history) };
      status(local('Modo local · Respostas sobre os serviços', 'Offline · Service guide'), true);
    } else status();
    history.push({ role: 'user', content: message }, { role: 'assistant', content: answer.text });
    add(answer.text);
    busy = false;
    updateControls();
    speak(answer);
  }
  input.addEventListener('input', updateControls);
  get('form').addEventListener('submit', event => { event.preventDefault(); send(input.value); });
  prompts.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) send(button.textContent);
  });

  function releaseMic() {
    clearTimeout(recordTimer);
    const current = recorder;
    recorder = null;
    if (current?.stream) current.stream.getTracks().forEach(track => track.stop());
    else current?.abort?.();
    updateControls();
  }
  const micError = () => {
    releaseMic();
    status(local('Não consegui ouvir. Tente de novo ou escreva a pergunta.', 'I couldn’t hear you. Try again or type your question.'), true);
  };
  async function toggleMic() {
    if (recorder) { recorder.stop?.(); return; }
    const { signal } = active;
    stopAudio();
    enableAudio();
    status(local('A ouvir. Toque outra vez para enviar.', 'Listening. Tap again to send.'));
    try {
      if (recorderFormat && navigator.mediaDevices && config.transcription) {
        mic.disabled = true;
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (signal.aborted) { stream.getTracks().forEach(track => track.stop()); return; }
        const chunks = [];
        try {
          recorder = new MediaRecorder(stream, { mimeType: recorderFormat, audioBitsPerSecond: 64000 });
        } catch (error) { stream.getTracks().forEach(track => track.stop()); throw error; }
        recorder.ondataavailable = event => chunks.push(event.data);
        recorder.onstop = async () => {
          if (signal.aborted) return;
          busy = true;
          releaseMic();
          status(local('A transcrever…', 'Transcribing…'));
          try {
            const blob = new Blob(chunks, { type: recorderFormat });
            if (!blob.size || blob.size > 1500000) throw new Error();
            const audio = await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result.split(',')[1]);
              reader.onerror = reject;
              reader.readAsDataURL(blob);
            });
            if (signal.aborted) return;
            const result = await service('transcribe', { lang, audio, mime: recorderFormat });
            if (signal.aborted) return;
            if (!result.text?.trim()) throw new Error();
            busy = false;
            send(result.text);
          } catch { if (!signal.aborted) { busy = false; micError(); } }
        };
        recorder.start();
      } else {
        const browserMic = recorder = new recognition();
        browserMic.lang = local('pt-PT', 'en-GB');
        browserMic.onresult = e => {
          if (recorder !== browserMic) return;
          releaseMic();
          send(e.results[0][0].transcript);
        };
        browserMic.onend = browserMic.onerror = () => { if (recorder === browserMic) micError(); };
        browserMic.start();
      }
      updateControls();
      recordTimer = setTimeout(() => recorder?.stop(), 25000);
    } catch { if (!signal.aborted) micError(); }
  }
  mic.addEventListener('click', toggleMic);

  function resize() {
    const view = window.visualViewport;
    if (!panel.open || !view || innerWidth > 720) return;
    const keyboard = innerHeight - view.height - view.offsetTop;
    panel.style.bottom = Math.max(0, keyboard) + 'px';
    panel.style.maxHeight = view.height + 'px';
    panel.classList.toggle('compact', view.height < 515);
    scroller.scrollTop = scroller.scrollHeight;
  }
  // Keep the launcher clear of the wordmarks on the first screen.
  function positionLauncher() {
    const compact = scrollY > 50;
    launcher.classList.toggle('compact', compact);
    const row = credentials.getBoundingClientRect();
    const overlaps = innerHeight > row.top && innerHeight < row.bottom + 76;
    const lift = !compact && overlaps && row.bottom > innerHeight - 55 ? innerHeight - row.top - 4 : 0;
    launcher.style.setProperty('--lift', Math.max(0, lift) + 'px');
  }
  async function open() {
    if (panel.open) return;
    active = new AbortController();
    const { signal } = active;
    greeted = false;
    config = {};
    if (lang !== document.documentElement.lang) {
      lang = document.documentElement.lang;
      log.replaceChildren();
      history.length = 0;
      input.value = '';
      prompts.hidden = false;
      add(greeting());
    }
    status();
    updateControls();
    panel.showModal();
    opening = startConversation(signal);
    welcome(signal);
    resize();
    scroller.scrollTop = history.length ? scroller.scrollHeight : 0;
    await opening;
    if (signal.aborted) return;
    opening = null;
    intro();
  }
  function cleanup() {
    active?.abort();
    opening = null;
    busy = sound = false;
    stopAudio();
    releaseMic();
    disconnect();
    context?.close().catch(() => {});
    context = null;
    if (location.hash === '#daniela' && location.protocol !== 'file:') window.history.replaceState(null, '', location.pathname + location.search);
  }
  window.visualViewport?.addEventListener('resize', resize);
  addEventListener('resize', positionLauncher);
  addEventListener('scroll', positionLauncher, { passive: true });
  new ResizeObserver(positionLauncher).observe(document.querySelector('.hero'));
  positionLauncher();
  launcher.addEventListener('click', open);
  get('.da-close').addEventListener('click', () => panel.close());
  get('a[href="#contact"]').addEventListener('click', () => panel.close());
  panel.addEventListener('click', event => { if (event.target === panel) panel.close(); });
  panel.addEventListener('close', cleanup);
  addEventListener('pagehide', () => { if (panel.open) { panel.close(); cleanup(); } });
  if (location.hash === '#daniela') open();
  addEventListener('hashchange', () => { if (location.hash === '#daniela') open(); });
})();
