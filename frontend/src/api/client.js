// All backend calls go through here. The token lives in sessionStorage (cleared when the tab closes).
const BASE = import.meta.env.VITE_API_URL || '/api/v1'
const KEY = 'hr_token'

export const getToken = () => sessionStorage.getItem(KEY)
export const setToken = (t) => (t ? sessionStorage.setItem(KEY, t) : sessionStorage.removeItem(KEY))

let onUnauthorized = () => {}
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn }

function messageFrom(data, status) {
  const d = data?.detail
  if (typeof d === 'string') return d
  if (Array.isArray(d)) return d.map((e) => e.msg).filter(Boolean).join('. ') || 'Some fields are invalid.'
  return status >= 500 ? 'Something went wrong on the server. Try again.' : 'The request failed.'
}

async function request(path, { method = 'GET', body, form } = {}) {
  const headers = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  let payload
  if (form) payload = form
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body) }
  let res
  try { res = await fetch(`${BASE}${path}`, { method, headers, body: payload }) }
  catch { throw new Error('Cannot reach the server. Check your connection.') }
  const data = await res.json().catch(() => null)
  if (res.status === 401 && token) onUnauthorized()
  if (!res.ok) throw new Error(messageFrom(data, res.status))
  return data
}

export const api = {
  get: (p) => request(p),
  post: (p, body = {}) => request(p, { method: 'POST', body }),
  put: (p, body) => request(p, { method: 'PUT', body }),
  // XHR so we can show upload progress
  upload: (p, form, onProgress) =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('POST', `${BASE}${p}`)
      const token = getToken()
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100))
      xhr.onerror = () => reject(new Error('Upload failed. Check your connection.'))
      xhr.onload = () => {
        let data = null
        try { data = JSON.parse(xhr.responseText) } catch { /* ignore */ }
        if (xhr.status === 401) onUnauthorized()
        xhr.status >= 200 && xhr.status < 300 ? resolve(data) : reject(new Error(messageFrom(data, xhr.status)))
      }
      xhr.send(form)
    }),
}
