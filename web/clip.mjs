const formats = ['video/mp4;codecs=avc1.42E028', 'video/mp4', 'video/webm;codecs=vp8', 'video/webm'];

function recorderFor(stream, video, webmOnly) {
  for (const mimeType of formats) {
    if (webmOnly && mimeType.startsWith('video/mp4')) continue;
    if (!MediaRecorder.isTypeSupported(mimeType) || !video.canPlayType(mimeType)) continue;
    try {
      return new MediaRecorder(stream, {mimeType, videoBitsPerSecond: 8_000_000});
    } catch (error) {
      if (error.name !== 'NotSupportedError') throw error;
    }
  }
  throw new Error('This browser cannot record a playable MP4 or WebM clip.');
}

export function openClip({draw, start, end, fps, name}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'clip';
  dialog.setAttribute('aria-labelledby', 'clip-title');
  dialog.innerHTML = `
    <h2 id="clip-title">Export clip</h2>
    <p role="status"></p>
    <canvas width="1920" height="1080" aria-label="Recording preview"></canvas>
    <progress aria-label="Recording progress"></progress>
    <video controls playsinline preload="auto" hidden aria-label="Clip preview"></video>
    <div class="clipActions">
      <button autofocus>Cancel</button>
      <button class="retry" hidden>Try again</button>
      <button class="local" hidden>Save locally</button>
      <a hidden></a>
    </div>`;
  const find = selector => dialog.querySelector(selector);
  const canvas = find('canvas'), video = find('video'), progress = find('progress');
  const status = find('p'), close = find('button'), retry = find('.retry'), save = find('a');
  const local = find('.local');
  const frames = end - start + 1;
  progress.max = frames;
  let stream, recorder, animation, timeout, url;
  let webmOnly = false;

  function release() {
    cancelAnimationFrame(animation);
    clearTimeout(timeout);
    document.removeEventListener('visibilitychange', checkVisibility);
    if (recorder) {
      recorder.onstop = recorder.onerror = recorder.ondataavailable = null;
      if (recorder.state !== 'inactive') recorder.stop();
    }
    stream?.getTracks().forEach(track => track.stop());
    recorder = stream = null;
  }

  function dispose() {
    release();
    video.onloadedmetadata = video.onerror = null;
    video.pause();
    video.removeAttribute('src');
    if (url) URL.revokeObjectURL(url);
    url = null;
  }

  function fail(message) {
    dispose();
    status.textContent = message;
    close.textContent = 'Close';
    canvas.hidden = progress.hidden = video.hidden = save.hidden = local.hidden = true;
    retry.hidden = false;
  }

  function codecError(message) {
    if (!webmOnly && MediaRecorder.isTypeSupported('video/webm') && video.canPlayType('video/webm')) {
      webmOnly = true;
      retry.textContent = 'Try WebM';
    }
    fail(message);
  }

  function checkVisibility() {
    if (document.hidden) fail('Recording stopped. Keep this tab visible and try again.');
  }

  function preview(chunks) {
    const mime = recorder.mimeType.split(';')[0];
    release();
    const blob = new Blob(chunks, {type: mime});
    if (!blob.size) return codecError('The browser returned an empty recording.');
    const ext = mime === 'video/mp4' ? 'mp4' : 'webm';
    url = URL.createObjectURL(blob);
    video.onerror = () => codecError('The browser could not play this recording.');
    video.onloadedmetadata = () => {
      clearTimeout(timeout);
      if (video.videoWidth !== 1920 || video.videoHeight !== 1080) {
        return fail('The recording did not reach 1080p.');
      }
      canvas.hidden = progress.hidden = true;
      video.hidden = save.hidden = local.hidden = false;
      close.textContent = 'Close';
      status.textContent = '1920 × 1080 · ' + (frames / fps).toFixed(1) + ' s · ' +
        (ext === 'mp4' ? 'MP4' : 'WebM fallback for this browser');
      save.href = url;
      save.download = name + '.' + ext;
      save.textContent = ext === 'mp4' ? 'Download MP4' : 'Download WebM';
      local.disabled = false;
      local.onclick = async () => {
        local.disabled = true;
        status.textContent = 'Saving clip…';
        try {
          const response = await fetch('/clips/' + start, {method:'POST', body:blob});
          if (!response.ok) throw Error('Save failed');
          status.textContent = 'Saved to ' + await response.text();
        } catch {
          local.disabled = false;
          status.textContent = 'Local save failed. Check the Touchline server or use Download.';
        }
      };
    };
    timeout = setTimeout(() => fail('Video preview timed out.'), 10000);
    video.src = url;
  }

  function record() {
    if (!canvas.captureStream || !window.MediaRecorder) {
      return fail('This browser does not support canvas recording.');
    }
    if (document.hidden) return checkVisibility();
    progress.value = 0;
    canvas.hidden = progress.hidden = false;
    retry.hidden = true;
    close.textContent = 'Cancel';
    const chunks = [];
    const duration = frames * 1000 / fps;
    let began;
    function tick(now) {
      const offset = Math.floor((now - began) * fps / 1000);
      if (offset >= frames) {
        status.textContent = 'Preparing preview…';
        recorder.stop();
        return;
      }
      if (offset >= progress.value) {
        try {
          draw(canvas, start + offset);
        } catch {
          return fail('The pitch could not be rendered for this frame.');
        }
        progress.value = offset + 1;
      }
      animation = requestAnimationFrame(tick);
    }
    try {
      stream = canvas.captureStream();
      recorder = recorderFor(stream, video, webmOnly);
      webmOnly = recorder.mimeType.startsWith('video/webm');
      status.textContent = 'Recording ' + (duration / 1000).toFixed(1) + ' s at 1080p. Keep this tab visible.';
      recorder.ondataavailable = event => chunks.push(event.data);
      recorder.onerror = () => codecError('The browser stopped encoding the clip.');
      recorder.onstop = () => preview(chunks);
      document.addEventListener('visibilitychange', checkVisibility);
      timeout = setTimeout(() => fail('Recording timed out.'), duration + 10000);
      try {
        recorder.start();
      } catch {
        return codecError('The browser could not start encoding this clip.');
      }
      began = performance.now();
      tick(began);
    } catch (error) {
      fail(error.message || 'Could not start recording.');
    }
  }

  close.onclick = () => dialog.close();
  retry.onclick = record;
  dialog.onclose = () => {
    dispose();
    dialog.remove();
  };
  document.body.append(dialog);
  dialog.showModal();
  record();
}
