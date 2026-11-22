import { apiRequest } from './api.js'
import { getClientId } from '../clientId.js'

export async function fetchRecommendations(page = 1, limit = 10) {
  const userId = getClientId()

  if (!userId) {
    throw new Error('A saved developer profile is required')
  }

  const params = new URLSearchParams({
    userId,
    page: String(page),
    limit: String(limit),
  })

  return apiRequest(`/recommendations?${params.toString()}`)
}
