'use client'

import { fetchMessages } from '@/features/chat/api'
import type { MessageResponse } from '@/features/chat/api.types'
import { useQuery } from '@tanstack/react-query'

export function useMessagesQuery(conversationId: string) {
  return useQuery<MessageResponse[]>({
    queryKey: ['messages', conversationId],
    queryFn: () => fetchMessages(conversationId),
  })
}
