import type { Period } from '../core/photo-period'
// The order determines the photo of the day. See docs/credits.md for sources.
const photos = [
  {
    image: 'mist',
    credit: 'Roberto Shumski',
    id: 'oYEGPZebzGw',
    caption: { en: 'Misty valley', vi: 'Thung lũng trong sương' },
  },
  {
    image: 'coast',
    credit: 'Steve Gribble',
    id: 'PvAC_yGyWHA',
    caption: { en: 'Rocky coast at dusk', vi: 'Bờ đá chiều tà' },
  },
  {
    image: 'terraces',
    credit: 'Hoach Le Dinh',
    id: 'PeRt3uMmjYM',
    caption: { en: 'Mù Cang Chải, Vietnam', vi: 'Mù Cang Chải, Việt Nam' },
  },
  {
    image: 'aurora',
    credit: 'Klaudia Borowiec',
    id: 'd5DwhtXE34E',
    caption: { en: 'Northern lights', vi: 'Cực quang' },
  },
  {
    image: 'dunes',
    credit: 'Francesco Ungaro',
    id: 'dKyFhj0hkhw',
    caption: { en: 'Namib Desert', vi: 'Sa mạc Namib' },
  },
  {
    image: 'lake',
    credit: 'Simon Schwyter',
    id: '1PqIBbO2YuA',
    caption: { en: 'Sunrise on the lake', vi: 'Bình minh bên hồ' },
  },
  {
    image: 'hills',
    credit: 'carlo marzetti',
    id: 'j5zuMYe4oeE',
    caption: { en: 'Rolling hills', vi: 'Đồi cỏ xanh' },
  },
  {
    image: 'island',
    credit: 'Dennis Zhang',
    id: 'VjEy-OLpUgM',
    caption: { en: 'Island at sunset', vi: 'Hoàng hôn trên đảo' },
  },
] as const

// These scenes already have a dark center. Keep the natural detail visible.
export function photoTone(name: string) {
  return name === 'coast' || name === 'dunes' ? 'low-light' : 'daylight'
}

export function photoForDay(day: string) {
  const days = Math.floor(Date.parse(day) / 86_400_000)
  return localPhoto(((days % photos.length) + photos.length) % photos.length)
}

export function photoForPeriod(day: number, period: Period) {
  const pairs = { morning: [5, 0], afternoon: [2, 6], sunset: [7, 4], night: [3, 1] }
  return localPhoto(pairs[period][day % 2])
}

function localPhoto(index: number) {
  const { image, credit, id, caption } = photos[index]
  return {
    url: chrome.runtime.getURL('photos/' + image + '.webp'),
    credit,
    caption,
    source: 'https://unsplash.com/photos/' + id,
    tone: photoTone(image),
  } as const
}
