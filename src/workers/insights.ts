import { recurring } from '../core/weak'
self.onmessage = (e) => postMessage(recurring(e.data))
