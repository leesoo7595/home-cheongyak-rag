import fs from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from './route'

const existsSync = vi.spyOn(fs, 'existsSync')
const readFileSync = vi.spyOn(fs, 'readFileSync')

afterEach(() => {
  vi.restoreAllMocks()
})

describe('GET conversation PDF', () => {
  it('reads a PDF when the ID is a UUID, including a .pdf suffix', async () => {
    existsSync.mockReturnValue(true)
    readFileSync.mockReturnValue(Buffer.from('pdf'))

    const response = await GET(new Request('http://localhost') as never, {
      params: Promise.resolve({ id: '550e8400-e29b-41d4-a716-446655440000.pdf' }),
    })

    expect(response.status).toBe(200)
    expect(readFileSync).toHaveBeenCalledWith(
      expect.stringMatching(/550e8400-e29b-41d4-a716-446655440000\.pdf$/),
    )
  })

  it.each(['../../secret', 'not-a-uuid.pdf', '550e8400-e29b-41d4-a716-446655440000/../../secret']) (
    'rejects unsafe ID %s before reading a file', async (id) => {
      const response = await GET(new Request('http://localhost') as never, {
        params: Promise.resolve({ id }),
      })

      expect(response.status).toBe(400)
      expect(existsSync).not.toHaveBeenCalled()
      expect(readFileSync).not.toHaveBeenCalled()
    },
  )
})
