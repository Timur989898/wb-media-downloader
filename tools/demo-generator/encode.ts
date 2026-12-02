export type EncodedChunk = {
  data: Uint8Array;
  timestampUs: number;
  key: boolean;
};

const copyChunk = (chunk: EncodedVideoChunk | EncodedAudioChunk): EncodedChunk => {
  const data = new Uint8Array(chunk.byteLength);
  chunk.copyTo(data);
  return { data, timestampUs: chunk.timestamp, key: chunk.type === 'key' };
};

type VideoOptions = {
  width: number;
  height: number;
  fps: number;
  seconds: number;
  keyFrameEverySeconds: number;
  drawFrame: (ctx: OffscreenCanvasRenderingContext2D, progress: number, seconds: number) => void;
};

/**
 * H.264 Constrained Baseline in Annex B: no B-frames (so decode order is presentation order) and
 * SPS/PPS inline with every key frame, as an MPEG-TS stream needs.
 */
export async function encodeVideo({
  width,
  height,
  fps,
  seconds,
  keyFrameEverySeconds,
  drawFrame,
}: VideoOptions) {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');

  const chunks: EncodedChunk[] = [];
  // Typed via `as`: TS doesn't see the assignment in the error callback and would narrow to null.
  let failure = null as DOMException | null;
  const encoder = new VideoEncoder({
    output: (chunk) => chunks.push(copyChunk(chunk)),
    error: (error) => {
      failure = error;
    },
  });
  encoder.configure({
    codec: 'avc1.42e028',
    width,
    height,
    framerate: fps,
    // Simple animated graphics: plenty for clean frames while keeping the repo light.
    bitrate: 800_000,
    avc: { format: 'annexb' },
  });

  const total = Math.round(seconds * fps);
  for (let frameIndex = 0; frameIndex < total; frameIndex += 1) {
    drawFrame(ctx, frameIndex / total, frameIndex / fps);
    const frame = new VideoFrame(canvas, {
      timestamp: Math.round((frameIndex * 1e6) / fps),
      duration: Math.round(1e6 / fps),
    });
    encoder.encode(frame, { keyFrame: frameIndex % Math.round(fps * keyFrameEverySeconds) === 0 });
    frame.close();
    while (encoder.encodeQueueSize > 8) await new Promise((resolve) => setTimeout(resolve, 5));
  }
  await encoder.flush();
  encoder.close();
  if (failure) throw failure;
  return chunks;
}

/** AAC-LC in ADTS frames: a quiet chord that fades in and out. */
export async function encodeAudio(seconds: number) {
  const sampleRate = 48_000;
  const channels = 2;
  const totalFrames = Math.round(seconds * sampleRate);

  const chunks: EncodedChunk[] = [];
  // Typed via `as`: TS doesn't see the assignment in the error callback and would narrow to null.
  let failure = null as DOMException | null;
  const encoder = new AudioEncoder({
    output: (chunk) => chunks.push(copyChunk(chunk)),
    error: (error) => {
      failure = error;
    },
  });
  encoder.configure({
    codec: 'mp4a.40.2',
    sampleRate,
    numberOfChannels: channels,
    bitrate: 96_000,
    aac: { format: 'adts' },
  });

  const block = 1024;
  for (let start = 0; start < totalFrames; start += block) {
    const count = Math.min(block, totalFrames - start);
    const samples = new Float32Array(count * channels);
    for (let i = 0; i < count; i += 1) {
      const t = (start + i) / sampleRate;
      const fade = Math.max(0, Math.min(1, t / 0.6, (seconds - t) / 0.6));
      const value =
        0.04 *
        fade *
        (Math.sin(2 * Math.PI * 220 * t) +
          0.6 * Math.sin(2 * Math.PI * 277.18 * t) +
          0.4 * Math.sin(2 * Math.PI * 329.63 * t));
      samples[i] = value;
      samples[count + i] = value;
    }
    const data = new AudioData({
      format: 'f32-planar',
      sampleRate,
      numberOfFrames: count,
      numberOfChannels: channels,
      timestamp: Math.round((start / sampleRate) * 1e6),
      data: samples,
    });
    encoder.encode(data);
    data.close();
  }
  await encoder.flush();
  encoder.close();
  if (failure) throw failure;
  return chunks;
}
