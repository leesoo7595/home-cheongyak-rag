'use client'

import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'

import { streamChatCompletions } from '@/features/chat/api'
import type {
  ChatCompletionsRequestMessage,
  StreamingChatCompletionsResultEvent,
} from '@/features/chat/chat-completions.types'

interface ChatStreamParams {
  messages: ChatCompletionsRequestMessage[]
}

type StreamStatus = 'idle' | 'thinking' | 'streaming'

export function useChatStreamMutation() {
  const [streamText, setStreamText] = useState('')
  const [streamStatus, setStreamStatus] = useState<StreamStatus>('idle')

  const resetStream = () => {
    setStreamText('')
    setStreamStatus('idle')
  }

  const mutation = useMutation({
    mutationFn: async ({
      messages,
    }: ChatStreamParams): Promise<
      StreamingChatCompletionsResultEvent | undefined
    > => {
      setStreamText('')
      setStreamStatus('thinking')

      try {
        return await streamChatCompletions({
          body: {
            messages,
          },
          onToken: (e) => {
            const chunk = e.message.content ?? ''
            if (chunk) {
              setStreamStatus((prev) =>
                prev === 'thinking' ? 'streaming' : prev,
              )

              setStreamText((prev) => prev + chunk)
            }
          },
          onResult: () => {
            setStreamStatus('idle')
          },
          onError: (e) => {
            console.error('stream error', e)
            resetStream()
          },
        })
      } catch (error) {
        resetStream()
        throw error
      }
    },
  })

  const isThinking = streamStatus === 'thinking'
  const isStreaming = streamStatus === 'streaming'
  return {
    ...mutation,
    streamText,
    streamStatus,
    isThinking,
    isStreaming,
    resetStream,
  }
}
