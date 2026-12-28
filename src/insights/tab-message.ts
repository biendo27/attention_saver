// A blocked renderer must never hold the serial worker queue. A missing
// response is ambiguous, especially after asking a page to display an alert.
export async function tabReply<T>(tab: number, message: object): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const timeout = new Promise<undefined>((resolve) => {
      timer = setTimeout(() => resolve(undefined), 900)
    })
    return await Promise.race([chrome.tabs.sendMessage(tab, message, { frameId: 0 }), timeout])
  } catch {
    return undefined
  } finally {
    clearTimeout(timer)
  }
}
