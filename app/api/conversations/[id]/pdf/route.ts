import fs from 'fs'
import path from 'path'
import { NextRequest, NextResponse } from 'next/server'

const UPLOAD_DIR = path.join(process.cwd(), 'server', 'data', 'pdfs')

type Params = { params: Promise<{ id: string }> }
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params
  const conversationId = id.endsWith('.pdf') ? id.slice(0, -4) : id
  if (!UUID_PATTERN.test(conversationId)) {
    return NextResponse.json({ error: 'Invalid conversation ID' }, { status: 400 })
  }

  const filename = `${conversationId}.pdf`
  const pdfPath = path.join(UPLOAD_DIR, filename)

  if (!fs.existsSync(pdfPath)) {
    return NextResponse.json({ error: 'PDF not found' }, { status: 404 })
  }

  const buffer = fs.readFileSync(pdfPath)
  return new Response(buffer, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${filename}"`,
    },
  })
}
