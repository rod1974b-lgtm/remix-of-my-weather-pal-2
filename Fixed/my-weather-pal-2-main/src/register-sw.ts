import { FEATURE_FLAGS } from "@/lib/constants";

function registerSW(swUrl: string) {
  // Only register SW if PWA is enabled
  if (!FEATURE_FLAGS.ENABLE_PWA) {
    return;
  }

  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return
  }

  // If the service worker is already installed, skip
  navigator.serviceWorker.getRegistration().then((registration) => {
    if (registration) {
      return
    }

    // Register the service worker
    navigator.serviceWorker.register(swUrl).then((registration) => {
      console.log('SW registered: ', registration)

      // Update found event
      registration.onupdatefound = () => {
        const installingWorker = registration.installing
        if (installingWorker == null) {
          return
        }
        installingWorker.onstatechange = () => {
          if (installingWorker.state === 'installed') {
            if (navigator.serviceWorker.controller) {
              // Update found new content!
              console.log('New content is available and will be used.')
            } else {
              // At this point, the newly cached content has been read,
              // but the previous content is still cached, so the log
              // and display will NOT be updated until the page is
              // reloaded.
              console.log('Content is cached for offline use.')
            }
          }
        }
      }
    }).catch((error) => {
      console.error('SW registration failed: ', error)
    })
  })
}

export default registerSW
