import { API_URL } from './api'

export function productImageSrc(image_url: string | null | undefined, width = 800): string | null {
  if (!image_url) return null
  const v = image_url.trim()
  if (!v) return null
  
  if (v.includes('res.cloudinary.com') && v.includes('/upload/')) {
    return v.replace('/upload/', `/upload/f_auto,q_auto,w_${width},c_limit/`)
  }

  if (v.startsWith('http://') || v.startsWith('https://')) return v
  if (v.startsWith('/')) return `${API_URL}${v}`
  return `${API_URL}/${v}`
}
