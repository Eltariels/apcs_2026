import { createRequestHandler } from 'react-router'

const requestHandler = createRequestHandler(
  () => import('virtual:react-router/server-build'),
  import.meta.env.MODE,
)

export default {
  /** @param {Request} request */
  async fetch(request) {
    return requestHandler(request)
  },
}
