// Several probes can land within one video frame, for example when the
// heartbeat and a budget alarm fire together. Remember movement briefly,
// but never extend playback for a paused, hidden or persistently stalled video.
export function playbackProbe() {
  const samples = new WeakMap<HTMLVideoElement, { time: number; movedAt: number }>()
  return (video: HTMLVideoElement, visible: (video: HTMLVideoElement) => boolean) => {
    if (video.paused || video.ended || video.seeking || video.readyState < 2 || !visible(video)) {
      samples.delete(video)
      return false
    }
    const previous = samples.get(video)
    const time = video.currentTime
    const now = performance.now()
    const movedAt = previous && previous.time !== time ? now : (previous?.movedAt ?? -Infinity)
    samples.set(video, { time, movedAt })
    return now - movedAt <= 1000
  }
}
