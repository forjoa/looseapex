import { AudioBufferSource, BufferTarget, canEncodeAudio, canEncodeVideo, CanvasSource, Mp4OutputFormat, Output, Quality, WebMOutputFormat, type AudioCodec, type VideoCodec } from 'mediabunny'
import { HEIGHT, WIDTH } from './overlay.ts'
import { browserProblem } from './refuse.ts'

/** Bits per second. The platforms squeeze it again: this is what they get to start from. */
const bits = (fps: number) => (fps > 30 ? 18e6 : 12e6)
const SOUND = 256e3

export interface Recipe {
  video: VideoCodec
  audio: AudioCodec
  type: 'mp4' | 'webm'
}

/**
 * MP4 with H.264 and AAC opens everywhere, so that comes first. Where the browser has no AAC of
 * its own (Firefox, and Chrome on Linux) an encoder is fetched, and only there. WebM is what is left.
 */
export async function recipe(): Promise<Recipe> {
  if (typeof VideoEncoder === 'undefined') throw new Error(browserProblem)
  const size = { width: WIDTH, height: HEIGHT, quality: new Quality({ bitrate: bits(30) }) }
  const sound = { numberOfChannels: 2, sampleRate: 48000, quality: new Quality({ bitrate: SOUND }) }
  if (await canEncodeVideo('avc', size)) {
    if (await canEncodeAudio('aac', sound)) return { video: 'avc', audio: 'aac', type: 'mp4' }
    try {
      const { registerAacEncoder } = await import('@mediabunny/aac-encoder')
      registerAacEncoder()
      if (await canEncodeAudio('aac', sound)) return { video: 'avc', audio: 'aac', type: 'mp4' }
    } catch {
      // Offline, or not allowed to: there is another way.
    }
  }
  if (await canEncodeAudio('opus', sound))
    for (const video of ['vp9', 'vp8'] as const) if (await canEncodeVideo(video, size)) return { video, audio: 'opus', type: 'webm' }
  throw new Error(browserProblem)
}

/** A video being written, in memory. */
export class VideoFile {
  private output: Output<Mp4OutputFormat | WebMOutputFormat, BufferTarget>
  private picture: CanvasSource
  private sound: AudioBufferSource
  private fps: number

  private constructor(canvas: HTMLCanvasElement, { video, audio, type }: Recipe, fps: number) {
    this.fps = fps
    this.output = new Output({ format: type === 'mp4' ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat(), target: new BufferTarget() })
    // `quality` waits for the encoder. `realtime` would throw pictures away.
    this.picture = new CanvasSource(canvas, { codec: video, quality: new Quality({ bitrate: bits(fps) }), keyFrameInterval: 1, latencyMode: 'quality' })
    this.sound = new AudioBufferSource({ codec: audio, quality: new Quality({ bitrate: SOUND }) })
    this.output.addVideoTrack(this.picture, { frameRate: fps })
    this.output.addAudioTrack(this.sound)
  }

  static async open(canvas: HTMLCanvasElement, how: Recipe, fps: number) {
    const file = new VideoFile(canvas, how, fps)
    await file.output.start()
    return file
  }

  /** The canvas as it is now. Resolves when there is room for the next one. */
  frame(n: number) {
    return this.picture.add(n / this.fps, 1 / this.fps)
  }

  async close(sound: AudioBuffer): Promise<Blob> {
    this.picture.close()
    await this.sound.add(sound)
    this.sound.close()
    await this.output.finalize()
    return new Blob([this.output.target.buffer!], { type: this.output.format.mimeType })
  }

  async cancel() {
    if (this.output.state === 'started') await this.output.cancel()
  }
}

/** Seconds of work in one picture, encoding included: `draw` paints the canvas. Nothing of it is kept. */
export async function cost(canvas: HTMLCanvasElement, how: Recipe, draw: () => void) {
  const trial = await VideoFile.open(canvas, how, 60)
  try {
    // The first ones pay for shaders and for waking the encoder.
    for (let i = 0; i < 6; i++) {
      draw()
      await trial.frame(i)
    }
    const n = 18
    const from = performance.now()
    for (let i = 0; i < n; i++) {
      draw()
      await trial.frame(i + 6)
    }
    return (performance.now() - from) / 1000 / n
  } finally {
    await trial.cancel()
  }
}
