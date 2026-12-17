import { generateId } from '../engine/elements/factory'
import { saveFileBlob } from './db'

export interface LoadedImage {
  fileId: string
  naturalWidth: number
  naturalHeight: number
}

const SUPPORTED_TYPES = ['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp', 'image/gif']

export const pickAndStoreImage = (): Promise<LoadedImage | null> =>
  new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = SUPPORTED_TYPES.join(',')
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) return resolve(null)
      if (!SUPPORTED_TYPES.includes(file.type)) {
        resolve(null)
        return
      }
      const dimensions = await readImageDimensions(file)
      const fileId = generateId()
      await saveFileBlob(fileId, file, file.type)
      resolve({ fileId, naturalWidth: dimensions.width, naturalHeight: dimensions.height })
    }
    input.click()
  })

const readImageDimensions = (file: Blob): Promise<{ width: number; height: number }> =>
  new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      resolve({ width: img.naturalWidth || 400, height: img.naturalHeight || 300 })
      URL.revokeObjectURL(url)
    }
    img.onerror = () => {
      resolve({ width: 400, height: 300 })
      URL.revokeObjectURL(url)
    }
    img.src = url
  })
