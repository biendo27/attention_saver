// The night that starts at 20:00 belongs to the same scene until 05:00,
// independently of the 04:00 reset for goals and focus totals.
export const periods = ['morning', 'afternoon', 'sunset', 'night'] as const
export type Period = (typeof periods)[number]
const starts = [5, 11, 17, 20]

export function photoSlot(now: Date) {
  const hour = now.getHours()
  const next = starts.find((start) => start > hour) ?? 24 + starts[0]
  const index = starts.findLastIndex((start) => start <= hour)
  const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() - Number(hour < starts[0])) / 86400000
  const end = new Date(now)
  end.setHours(next, 0, 0, 0)
  return { day, period: periods[index < 0 ? periods.length - 1 : index], end: end.getTime() }
}

export function nextPhotoRefresh(now: Date) {
  const next = new Date(now)
  next.setHours(now.getHours() < starts[0] ? starts[0] : 24 + starts[0], 0, 0, 0)
  return next.getTime()
}
