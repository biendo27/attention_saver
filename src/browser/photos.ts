const photos = ['mist', 'coast', 'terraces', 'aurora', 'dunes', 'lake', 'hills', 'island']

export function photoForDay(day: string) {
  const days = Math.floor(Date.parse(day) / 86_400_000)
  const image = photos[((days % photos.length) + photos.length) % photos.length]
  return chrome.runtime.getURL('photos/' + image + '.webp')
}
