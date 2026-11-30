import { MessageResponse } from '../api.types'
import type {
  ChatCompletionsRequestMessage,
  ChatCompletionsRole,
} from '../chat-completions.types'

export function buildPayloadMessages({
  messages,
  content,
  context,
}: {
  messages: MessageResponse[]
  content: string
  context: string
}): ChatCompletionsRequestMessage[] {
  const historyMessages = messages.map((m) => ({
    role: m.role,
    content: m.content,
  }))
  return [
    ...historyMessages,
    { role: 'user' as ChatCompletionsRole, content: content + context },
  ]
}
