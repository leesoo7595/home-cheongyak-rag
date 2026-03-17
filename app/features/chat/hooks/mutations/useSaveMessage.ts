'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'

import { saveMessage } from '@/features/chat/api'
import type {
  Conversation,
  MessageRequest,
  MessageResponse,
  SaveMessageResponse,
} from '@/features/chat/api.types'

function appendMessage(
  current: MessageResponse[] | undefined,
  message: MessageResponse,
) {
  if (!current) {
    return [message]
  }

  if (current.some((currentMessage) => currentMessage.id === message.id)) {
    return current
  }

  return [...current, message]
}

function upsertConversation(
  current: Conversation[] | undefined,
  conversation: Conversation,
) {
  if (!current) {
    return [conversation]
  }

  const next = current.filter((item) => item.id !== conversation.id)
  next.unshift(conversation)

  return next.sort(
    (left, right) =>
      new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
  )
}

export function useSaveMessageMutation() {
  const queryClient = useQueryClient()

  return useMutation<SaveMessageResponse, Error, MessageRequest>({
    mutationFn: (variables) => {
      const { role, content, conversationId } = variables
      const message: MessageRequest = { role, content }
      if (conversationId) {
        message.conversationId = conversationId
      }

      return saveMessage(message)
    },
    onSuccess: (res) => {
      queryClient.setQueryData<MessageResponse[]>(
        ['messages', res.conversation.id],
        (current) => appendMessage(current, res.message),
      )
      queryClient.setQueryData<Conversation[]>(['conversations'], (current) =>
        upsertConversation(current, res.conversation),
      )
      queryClient.invalidateQueries({
        queryKey: ['conversations'],
        refetchType: 'inactive',
      })
    },
    onError: (error) => {
      console.error(error)
    },
  })
}
