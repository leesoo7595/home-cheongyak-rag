import type { MessageResponse } from '@/features/chat/api.types'
import { useChatStreamMutation } from './mutations/useChatStreamMutation'
import { useCallback } from 'react'
import { useSaveMessageMutation } from './mutations/useSaveMessage'
import { buildPayloadMessages } from '../utils/buildPayloadMessages'

type UseChatSubmitParams = {
  conversationId: string
  messages: MessageResponse[]
}

export function useChatSubmit({
  conversationId,
  messages,
}: UseChatSubmitParams): {
  handleSubmit: (value: string) => Promise<void>
  isSending: boolean
  isSaving: boolean
  isStreaming: boolean
  isThinking: boolean
  streamText: string
} {
  const {
    streamText,
    mutateAsync: streamChat,
    isPending: isStreaming,
    resetStream,
    isThinking,
  } = useChatStreamMutation()

  const saveUserMessage = useSaveMessageMutation()
  const saveAssistantMessage = useSaveMessageMutation()
  const isSaving = saveUserMessage.isPending
  const isSending =
    saveUserMessage.isPending || saveAssistantMessage.isPending || isStreaming

  const handleSubmit = useCallback(
    async (value: string) => {
      const trimmed = value.trim()
      if (!trimmed || isSending) return

      try {
        const response = await saveUserMessage.mutateAsync({
          role: 'user',
          content: trimmed,
          conversationId,
        })

        const payloadMessages = buildPayloadMessages({
          messages,
          content: trimmed,
          context: response.message.context,
        })
        const result = await streamChat({
          messages: payloadMessages,
        })

        if (result?.message) {
          await saveAssistantMessage.mutateAsync({
            role: result.message.role,
            content: result.message.content,
            conversationId,
          })
          resetStream()
        } else {
          resetStream()
        }
      } catch (error) {
        // TODO: toast 등으로 에러 노출
        console.error('Failed to send message', error)
      }
    },
    [
      conversationId,
      isSending,
      messages,
      saveUserMessage,
      saveAssistantMessage,
      streamChat,
      resetStream,
    ],
  )

  return {
    streamText,
    handleSubmit,
    isSending,
    isSaving,
    isStreaming,
    isThinking,
  }
}
