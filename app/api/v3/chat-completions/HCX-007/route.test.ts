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
})
