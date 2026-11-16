import { api } from '../../services/api/apiClient'

export const tripService = {
  list: () => api.get('/trips'),
}
