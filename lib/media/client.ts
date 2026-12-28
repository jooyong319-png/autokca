import type { Job, Reply, Result, Meta } from './types';

function seek(video: HTMLVideoElement, time: number, signal: AbortSignal) {
  if (
    video.readyState >= 2 &&
    !video.seeking &&
    Math.abs(video.currentTime - time) < 0.00001
  )
    return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(fail, 12000);
    function clean() {
      clearTimeout(timer);
      video.removeEventListener('seeked', onSeek);
      video.removeEventListener('error', fail);
      signal.removeEventListener('abort', fail);
    }
    function onSeek() {
      clean();
      resolve();
    }
    function fail() {
      clean();
      reject(Error('invalid'));
    }
    signal.addEventListener('abort', fail);
    video.addEventListener('seeked', onSeek);
    video.addEventListener('error', fail);
    video.currentTime = time;
  });
}
type Task = { inspect: File } | Job;
export function execute<T extends Task>(
  data: T,
  signal: AbortSignal,
  video?: HTMLVideoElement | null,
  progress?: (attempt: number, percent: number) => void,
) {
  type Value = T extends Job ? Result : Meta;
  return new Promise<Value>((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL('./gif.worker.ts', import.meta.url));
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let timer: ReturnType<typeof setTimeout>;
    function resetTimer() {
      clearTimeout(timer);
      timer = setTimeout(() => fail('heavy'), 25000);
    }
    function stop() {
      worker.terminate();
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      canvas.width = 0;
    }
    function fail(key: string) {
      stop();
      reject(Error(key));
    }
    function abort() {
      fail('stopped');
    }
    signal.addEventListener('abort', abort);
    worker.onerror = () => fail('invalid');
    worker.onmessage = async ({ data: r }: { data: Reply }) => {
      if (signal.aborted) return;
      resetTimer();
      switch (r.type) {
        case 'meta':
          stop();
          resolve(r.meta as Value);
          break;
        case 'error':
          fail(r.key);
          break;
        case 'done':
          stop();
          resolve(r.result as Value);
          break;
        case 'progress':
          progress?.(r.attempt, r.percent);
          break;
        case 'frame':
          try {
            if (!video || !ctx) throw Error();
            await seek(video, r.time, signal);
            if (signal.aborted) return;
            if (canvas.width !== r.w || canvas.height !== r.h) {
              canvas.width = r.w;
              canvas.height = r.h;
            }
            ctx.drawImage(video, 0, 0, r.w, r.h);
            const pixels = ctx.getImageData(0, 0, r.w, r.h).data;
            worker.postMessage({ pixels }, [pixels.buffer]);
          } catch {
            fail('invalid');
          }
      }
    };
    resetTimer();
    worker.postMessage(data);
  });
}
