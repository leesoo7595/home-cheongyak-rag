import { afterEach, describe, expect, it, vi } from 'vitest'
import { shouldRejectUnauthorized } from '@server/services/rag'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('OpenSearch TLS verification', () => {
  it('enables certificate verification when unset', () => {
    vi.stubEnv('OPENSEARCH_TLS_REJECT_UNAUTHORIZED', '')
    expect(shouldRejectUnauthorized()).toBe(true)
  })

  it('enables certificate verification for values other than false', () => {
    vi.stubEnv('OPENSEARCH_TLS_REJECT_UNAUTHORIZED', 'FALSE')
    expect(shouldRejectUnauthorized()).toBe(true)
  })

  it('disables certificate verification only for the exact value false', () => {
    vi.stubEnv('OPENSEARCH_TLS_REJECT_UNAUTHORIZED', 'false')
    expect(shouldRejectUnauthorized()).toBe(false)
  })
})
