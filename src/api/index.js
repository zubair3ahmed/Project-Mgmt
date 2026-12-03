import { request, tokenStore } from './client'

// One resource per REST collection in docs/openapi.yaml.
const resource = path => ({
  list: query => request('GET', `/${path}`, { query }),
  get: id => request('GET', `/${path}/${id}`),
  create: body => request('POST', `/${path}`, { body }),
  update: (id, body) => request('PATCH', `/${path}/${id}`, { body }),
  remove: id => request('DELETE', `/${path}/${id}`),
})

export const api = {
  auth: {
    // as is optional ('admin' | 'finance' | 'member'): the account decides the role
    login: async ({ email, password, as }) => {
      const res = await request('POST', '/auth/login', { body: { email, password, as } })
      tokenStore.set(res.token)
      return res.user
    },
    me: () => request('GET', '/auth/me'),
    logout: async () => {
      await request('POST', '/auth/logout').catch(() => {})
      tokenStore.clear()
    },
  },
  staff: resource('staff'),
  clients: resource('clients'),
  projects: {
    ...resource('projects'),
    setStage: (id, stageId) => request('PATCH', `/projects/${id}/stage`, { body: { currentStage: stageId } }),
    requestable: () => request('GET', '/projects/requestable'),
    // finance only
    setCommercials: (id, body) => request('PATCH', `/projects/${id}/commercials`, { body }),
    setBreakup: (id, body) => request('PATCH', `/projects/${id}/breakup`, { body }),
  },
  projectStages: { list: () => request('GET', '/project-stages') },
  tasks: {
    ...resource('tasks'),
    comments: {
      list: taskId => request('GET', `/tasks/${taskId}/comments`),
      add: (taskId, text) => request('POST', `/tasks/${taskId}/comments`, { body: { text } }),
    },
    attachments: {
      list: taskId => request('GET', `/tasks/${taskId}/attachments`),
      upload: (taskId, files) => {
        const form = new FormData()
        Array.from(files).forEach(f => form.append('files', f))
        return request('POST', `/tasks/${taskId}/attachments`, { form })
      },
    },
  },
  comments: {
    update: (id, text) => request('PATCH', `/comments/${id}`, { body: { text } }),
    remove: id => request('DELETE', `/comments/${id}`),
  },
  attachments: { remove: id => request('DELETE', `/attachments/${id}`) },
  timeLogs: resource('time-logs'),
  milestones: {
    ...resource('milestones'),
    requestInvoice: id => request('POST', `/milestones/${id}/invoice-request`),
    // finance only
    setSplit: (id, split) => request('PUT', `/milestones/${id}/split`, { body: split }),
    sendInvoice: (id, body) => request('POST', `/milestones/${id}/invoice`, { body }),
    recordPayment: (id, paidDate) => request('POST', `/milestones/${id}/payment`, { body: { paidDate } }),
    undoPayment: id => request('DELETE', `/milestones/${id}/payment`),
  },
  accessRequests: {
    ...resource('access-requests'),
    decide: (id, status, level) => request('POST', `/access-requests/${id}/decision`, { body: { status, level } }),
  },
  calls: {
    start: () => request('POST', '/calls/start'),
    end: () => request('POST', '/calls/end'),
  },
  dashboard: query => request('GET', '/dashboard', { query }),
  files: resource('files'),
  activities: { list: query => request('GET', '/activities', { query }) },
  users: resource('users'),
  uploads: {
    upload: files => {
      const form = new FormData()
      Array.from(files).forEach(f => form.append('files', f))
      return request('POST', '/uploads', { form })
    },
  },
  search: q => request('GET', '/search', { query: { q } }),
  reports: {
    projects: () => request('GET', '/reports/projects'),
    staff: () => request('GET', '/reports/staff'),
  },
}

export { isRemote, ApiError } from './client'
