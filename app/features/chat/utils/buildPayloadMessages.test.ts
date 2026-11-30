import { describe, expect, it } from 'vitest'
import { buildPayloadMessages } from '@/features/chat/utils/buildPayloadMessages'
import type { MessageResponse } from '@/features/chat/api.types'

function makeMessage(
  id: string,
  role: 'user' | 'assistant',
  content: string,
  context = '',
): MessageResponse {
  return {
    id,
    role,
    content,
    context,
    conversationId: 'conversation-id',
    createdAt: '2026-01-01T00:00:00.000Z',
  }
}

describe('buildPayloadMessages', () => {
  it('keeps retrieval context only on the current question', () => {
    const context = '문서'.repeat(5000)
    const history = Array.from({ length: 4 }, (_, index) => [
      makeMessage(`user-${index}`, 'user', '질문', context),
      makeMessage(`assistant-${index}`, 'assistant', '답변'),
    ]).flat()
    const payload = buildPayloadMessages({
      messages: history,
      content: '질문',
      context,
    })
    const beforeCharacters = 4 * (2 + context.length) + 4 * 2 + 2 + context.length
    const afterCharacters = payload.reduce((total, message) => total + message.content.length, 0)

    expect(context).toHaveLength(10000)
    expect(beforeCharacters).toBe(50018)
    expect(afterCharacters).toBe(10018)
    expect(payload.slice(0, -1).filter((message) => message.role === 'user'))
      .toEqual(Array.from({ length: 4 }, () => ({ role: 'user', content: '질문' })))
    expect(payload.at(-1)).toEqual({ role: 'user', content: `질문${context}` })
  })
})
