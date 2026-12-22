// The order determines the photo of the day. See docs/credits.md for sources.
const photos = [
  ['mist', 'Roberto Shumski'],
  ['coast', 'Steve Gribble'],
  ['terraces', 'Hoach Le Dinh'],
  ['aurora', 'Klaudia Borowiec'],
  ['dunes', 'Francesco Ungaro'],
  ['lake', 'Simon Schwyter'],
  ['hills', 'carlo marzetti'],
  ['island', 'Dennis Zhang'],
]

// These scenes already have a dark center. Keep the natural detail visible.
export function photoTone(name: string) {
  return name === 'coast' || name === 'dunes' ? 'low-light' : 'daylight'
}

export function photoForDay(day: string) {
  const days = Math.floor(Date.parse(day) / 86_400_000)
  const [image, credit] = photos[((days % photos.length) + photos.length) % photos.length]
  return { url: chrome.runtime.getURL('photos/' + image + '.webp'), credit, tone: photoTone(image) } as const
}
