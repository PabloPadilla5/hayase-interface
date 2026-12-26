import { expose } from 'abslink/w3c'

async function encode (frame: ImageBitmap) {
  const canvas = new OffscreenCanvas(frame.width, frame.height)
  canvas.getContext('2d')!.drawImage(frame, 0, 0)
  frame.close()
  return await canvas.convertToBlob({ type: 'image/png' })
}

export type Encode = typeof encode

expose(encode)
