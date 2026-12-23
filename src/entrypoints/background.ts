import { installPhotoDownloads } from '../background/photo-downloads'
import { defineBackground } from 'wxt/utils/define-background'
import { installWorker } from '../background/worker'

export default defineBackground(() => {
  installWorker()
  installPhotoDownloads()
})
