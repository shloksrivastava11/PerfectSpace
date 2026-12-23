// const BASE = import.meta.env.VITE_API_URL || '/api'
// export async function api(path, { method = 'GET', body } = {}) {
//   const token = localStorage.getItem('ps_token')
//   const res = await fetch(BASE + path, {
//     method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
//     body: body && JSON.stringify(body),
//   })
//   const data = await res.json().catch(() => ({}))
//   if (!res.ok) throw new Error(data.message || 'Something went wrong')
//   return data
// }
// export async function upload(files) {
//   const fd = new FormData()
//   ;[...files].forEach((f) => fd.append('images', f))
//   const res = await fetch(BASE + '/upload', { method: 'POST', headers: { Authorization: `Bearer ${localStorage.getItem('ps_token')}` }, body: fd })
//   const data = await res.json().catch(() => ({}))
//   if (!res.ok) throw new Error(data.message || 'Upload failed')
//   return data.urls
// }

// export const docError = (f) => !['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(f.type) ? 'Only JPG, PNG, WebP or PDF files are allowed' : f.size > 5 * 1024 * 1024 ? 'File must be under 5 MB' : ''
// // Student sends an ID document for admin verification. Returns the updated user.
// export async function uploadDocument(file, docType) {
//   const fd = new FormData()
//   fd.append('docType', docType); fd.append('document', file)
//   const res = await fetch(BASE + '/verification', { method: 'POST', headers: { Authorization: `Bearer ${localStorage.getItem('ps_token')}` }, body: fd })
//   const data = await res.json().catch(() => ({}))
//   if (!res.ok) throw new Error(data.message || 'Upload failed')
//   return data.user
// }
// // Documents are private: fetch with the login token and show them in a new tab.
// export async function openDocument(userId) {
//   const w = window.open('', '_blank') // open synchronously so the pop-up is not blocked
//   try {
//     const res = await fetch(`${BASE}/verification/${userId}/document`, { headers: { Authorization: `Bearer ${localStorage.getItem('ps_token')}` } })
//     if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Could not open the document')
//     const url = URL.createObjectURL(await res.blob())
//     if (w) w.location.href = url
//     setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000)
//   } catch (e) { w?.close(); throw e }
// }```javascript

const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

export async function api(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('ps_token')

  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  })

  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    throw new Error(data.message || 'Something went wrong')
  }

  return data
}

export async function upload(files) {
  const fd = new FormData()
  ;[...files].forEach((f) => fd.append('images', f))

  const res = await fetch(BASE + '/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${localStorage.getItem('ps_token')}`,
    },
    body: fd,
  })

  const data = await res.json().catch(() => ({}))

  if (!res.ok) throw new Error(data.message || 'Upload failed')

  return data.urls
}

export const docError = (f) =>
  !['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(f.type)
    ? 'Only JPG, PNG, WebP or PDF files are allowed'
    : f.size > 5 * 1024 * 1024
      ? 'File must be under 5 MB'
      : ''

export async function uploadDocument(file, docType) {
  const fd = new FormData()
  fd.append('docType', docType)
  fd.append('document', file)

  const res = await fetch(BASE + '/verification', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${localStorage.getItem('ps_token')}`,
    },
    body: fd,
  })

  const data = await res.json().catch(() => ({}))

  if (!res.ok) throw new Error(data.message || 'Upload failed')

  return data.user
}

export async function openDocument(userId) {
  const w = window.open('', '_blank')

  try {
    const res = await fetch(`${BASE}/verification/${userId}/document`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('ps_token')}`,
      },
    })

    if (!res.ok) {
      throw new Error(
        (await res.json().catch(() => ({}))).message ||
        'Could not open the document'
      )
    }

    const url = URL.createObjectURL(await res.blob())

    if (w) w.location.href = url

    setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000)
  } catch (e) {
    w?.close()
    throw e
  }
}

