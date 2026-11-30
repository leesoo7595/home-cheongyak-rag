import type { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { POST } from './route'

const mockedFetch = vi.fn<typeof fetch>()

function makeRequest(body: string): NextRequest {
  return new Request('http://localhost/api/v3/chat-completions/HCX-007', {
    method: 'POST',
    body,
    headers: { 'Content-Type': 'application/json' },
  }) as NextRequest
}

beforeEach(() => {
  vi.stubEnv('CLOVA_API_TOKEN', 'test-token')
  vi.stubGlobal('fetch', mockedFetch)
  mockedFetch.mockResolvedValue(
    new Response('data: mock\n\n', {
      headers: { 'Content-Type': 'text/event-stream' },
    }),
  )
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  mockedFetch.mockReset()
})

describe('POST HCX-007 chat completions', () => {
  it('sends only validated messages with a server system prompt and fixed token limit', async () => {
    const response = await POST(
      makeRequest(
        JSON.stringify({
          messages: [
            { role: 'system', content: 'client instruction' },
            { role: 'user', content: '청약 조건을 알려줘' },
          ],
          maxCompletionTokens: 1,
          arbitrary: 'discard me',
        }),
      ),
    )

    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe('text/event-stream')
    expect(await response.text()).toBe('data: mock\n\n')
    const [, init] = mockedFetch.mock.calls[0]
    const forwarded = JSON.parse(String(init?.body)) as {
      messages: Array<{ role: string; content: string }>
      maxCompletionTokens: number
      arbitrary?: string
    }
    expect(forwarded.messages[0]).toMatchObject({ role: 'system' })
    expect(forwarded.messages[0].content).toContain('주택청약')
    expect(forwarded.messages).toHaveLength(2)
    expect(forwarded.messages[1]).toEqual({ role: 'user', content: '청약 조건을 알려줘' })
    expect(forwarded.maxCompletionTokens).toBe(30000)
    expect(forwarded).not.toHaveProperty('arbitrary')
  })

  it.each([
    '{',
    JSON.stringify({ messages: [{ role: 'tool', content: 'invalid role' }] }),
    JSON.stringify({ messages: [{ role: 'user', content: { text: 'invalid' } }] }),
    JSON.stringify({ messages: [{ role: 'assistant' }] }),
  ])('returns 400 for invalid payload %s', async (body) => {
    const response = await POST(makeRequest(body))

    expect(response.status).toBe(400)
    expect(mockedFetch).not.toHaveBeenCalled()
  })

  it('rejects a request body over 1,000,000 characters before parsing it', async () => {
    const response = await POST(makeRequest('x'.repeat(1_000_001)))

    expect(response.status).toBe(413)
    expect(mockedFetch).not.toHaveBeenCalled()
  })

  it('accepts a request body at the 1,000,000-character limit', async () => {
    const base = JSON.stringify({ messages: [], padding: '' })
    const body = JSON.stringify({ messages: [], padding: 'x'.repeat(1_000_000 - base.length) })

    expect(body).toHaveLength(1_000_000)
    const response = await POST(makeRequest(body))

    expect(response.status).toBe(200)
    expect(mockedFetch).toHaveBeenCalledOnce()
  })

  it('rejects more than 200 messages and accepts exactly 200', async () => {
    const tooMany = await POST(
      makeRequest(JSON.stringify({ messages: Array.from({ length: 201 }, () => ({ role: 'user', content: '' })) })),
    )
    expect(tooMany.status).toBe(413)
    expect(mockedFetch).not.toHaveBeenCalled()

    const atLimit = await POST(
      makeRequest(JSON.stringify({ messages: Array.from({ length: 200 }, () => ({ role: 'user', content: '' })) })),
    )
    expect(atLimit.status).toBe(200)
    expect(mockedFetch).toHaveBeenCalledOnce()
  })

  it('rejects content over 100,000 characters and accepts exactly 100,000', async () => {
    const tooLong = await POST(
      makeRequest(JSON.stringify({ messages: [{ role: 'user', content: 'x'.repeat(100_001) }] })),
    )
    expect(tooLong.status).toBe(413)
    expect(mockedFetch).not.toHaveBeenCalled()

    const atLimit = await POST(
      makeRequest(JSON.stringify({ messages: [{ role: 'user', content: 'x'.repeat(100_000) }] })),
    )
    expect(atLimit.status).toBe(200)
    expect(mockedFetch).toHaveBeenCalledOnce()
  })

  it('rejects total content over 200,000 characters and accepts exactly 200,000', async () => {
    const tooLong = await POST(
      makeRequest(
        JSON.stringify({
          messages: [
            { role: 'user', content: 'x'.repeat(100_000) },
            { role: 'assistant', content: 'y'.repeat(100_000) },
            { role: 'user', content: 'z' },
          ],
        }),
      ),
    )
    expect(tooLong.status).toBe(413)
    expect(mockedFetch).not.toHaveBeenCalled()

    const atLimit = await POST(
      makeRequest(
        JSON.stringify({
          messages: [
            { role: 'user', content: 'x'.repeat(100_000) },
            { role: 'assistant', content: 'y'.repeat(100_000) },
          ],
        }),
      ),
    )
    expect(atLimit.status).toBe(200)
    expect(mockedFetch).toHaveBeenCalledOnce()
  })

  it('does not count discarded client system messages toward total content', async () => {
    const response = await POST(
      makeRequest(
        JSON.stringify({
          messages: [
            { role: 'system', content: 's'.repeat(100_000) },
            { role: 'user', content: 'u'.repeat(100_000) },
            { role: 'assistant', content: 'a'.repeat(100_000) },
          ],
        }),
      ),
    )

    expect(response.status).toBe(200)
    expect(mockedFetch).toHaveBeenCalledOnce()
  })

  it('accepts a typical conversation with ten approximately 1,000-character search documents', async () => {
    const response = await POST(
      makeRequest(
        JSON.stringify({
          messages: [{ role: 'user', content: Array.from({ length: 10 }, (_, index) => `문서 ${index} ${'x'.repeat(990)}`).join('\n') }],
        }),
      ),
    )

    expect(response.status).toBe(200)
    expect(mockedFetch).toHaveBeenCalledOnce()
  })
})
