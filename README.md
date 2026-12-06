
# 📚 주택청약공고 문서 기반 Q&A 서비스 (RAG)

![무제](https://github.com/user-attachments/assets/53d1499a-7114-4e86-ba7d-be2d24713e1a)


주택청약공고 PDF를 업로드하면 문서 내용을 검색해 질문에 답하는 **RAG 기반 Q&A 서비스**입니다. 답변은 검색된 공고 내용을 근거로 생성하고, 출처 페이지를 표시합니다.

Next.js Route Handler, OpenSearch, bge-m3 임베딩 모델을 사용합니다. 채팅 모델은 HyperCLOVA X HCX-007입니다.

## 처리 흐름

1. PDF를 업로드하면 대화 ID를 만들고 PDF 파일을 저장합니다.
2. PDF에서 페이지별 텍스트를 추출하고 페이지 안에서 청크로 나눕니다.
3. 각 청크를 bge-m3로 임베딩해 OpenSearch에 페이지 번호와 함께 저장합니다.
4. 질문을 임베딩해 해당 대화의 문서에서 관련 청크를 검색합니다.
5. 검색 문서와 대화 내용을 HCX-007에 보내고, 스트리밍 답변을 화면에 표시합니다.
6. 답변의 페이지 출처를 선택하면 PDF 뷰어가 해당 페이지로 이동합니다.

청킹 값은 페이지별 최대 1,000자, 겹치는 구간 200자입니다. 청크에는 원본 페이지 번호를 보존합니다.

## 폴더 구조

```text
app/
├── api/                  # 대화, PDF, 메시지 및 채팅 API
├── components/           # 공통 UI와 레이아웃
├── features/chat/        # 채팅 화면, 요청, 훅과 유틸리티
├── contexts/             # PDF 뷰어 상태
└── lib/                  # 공통 유틸리티와 HTTP 클라이언트
server/services/
├── rag.ts                # PDF 색인 및 OpenSearch 검색
└── storage.ts            # 대화와 메시지 파일 저장
```

## 작성 배경과 설계 판단

### 만든 이유
LLM과 RAG를 공부하면서, 당시 가장 관심이 높았던 주택청약 공고를 주제로 골랐습니다. 직접 분석해 실생활에 바로 쓰고, 긴 공고문을 더 쉽게 이해하는 것이 목표였습니다.

### 설계 판단
- **OpenSearch:** 무료로 사용할 수 있는 OpenSearch 환경이 있어 선택했고, 벡터(k-NN) 검색에 활용했습니다.
- **청킹:** RAG 검색 정확도가 낮아, 문서를 페이지 안에서 청크로 나누어 검색하도록 개선했습니다. 청크에 페이지 번호를 남겨 답변의 출처를 표시합니다. 정확도 변화는 수치로 측정하지 않았습니다.

## 예시 데이터 글자 수

과거 대화 4턴과 현재 질문으로 이루어진 5턴 예시에서 각 질문의 검색 문서 context를 10,000자로 두면, 요청 content는 기존 방식의 50,018자에서 과거 질문 context를 제외한 10,018자가 됩니다. 이 값은 테스트 예시 데이터 글자 수이며 토큰 수나 성능 측정치가 아닙니다.

## 🧪 Development Setup

### 테스트 환경 정보

- MAC M1 Max(10코어 CPU 및 32코어 GPU) 메모리 64GB
- node 24.11.1
- OpenSearch 2.18

### OpenSearch 스키마

```
PUT home-cheongyak-rag-v3
{
  "settings": {
    "index": {
      "knn": true,
      "number_of_shards": 1,
      "number_of_replicas": 1
    }
  },
  "mappings": {
      "properties": {
        "chunk_index": {
          "type": "integer"
        },
        "embedding": {
          "type": "knn_vector",
          "dimension": 1024,
          "method": {
            "engine": "nmslib",
            "space_type": "cosinesimil",
            "name": "hnsw",
            "parameters": {
              "ef_construction": 200,
              "m": 32
            }
          }
        },
        "pdf_id": {
          "type": "keyword"
        },
        "text": {
          "type": "text"
        },
        "page_number": {
          "type": "integer"
        }
      }
    }
}
```

### App (Next.js)

필수 환경 변수는 OpenSearch 연결 정보, 임베딩 API URL·키, CLOVA API 토큰입니다. OpenSearch TLS 인증서 검증은 기본으로 켜져 있으며, 자체 인증서 환경에서만 `OPENSEARCH_TLS_REJECT_UNAUTHORIZED=false`로 끌 수 있습니다.

```bash
export OPENSEARCH_HOST=<OPENSEARCH_HOST>
export OPENSEARCH_USER=<OPENSEARCH_USER>
export OPENSEARCH_PASSWD=<OPENSEARCH_PASSWD>
export OPENSEARCH_PORT=<OPENSEARCH_PORT>
export OPENSEARCH_INDEX=<OPENSEARCH_INDEX>
export EMBEDDING_API_URL=<EMBEDDING_API_URL>
export EMBEDDING_API_KEY=<EMBEDDING_API_KEY>
export CLOVA_API_TOKEN=<CLOVA_API_TOKEN starting with 'nv-...'>
npm install
npm run dev
```

## 검증 명령

```bash
npm run lint
npm test
npx tsc --noEmit
npm run build
```

## 알려진 한계

- 인증 및 사용자별 접근 제어가 구현되어 있지 않습니다.
- 채팅 프록시는 요청 본문 1,000,000자, 메시지 200개, 메시지별 content 100,000자, content 합계 200,000자까지 허용합니다. 제한을 넘으면 요청이 거절되므로 새 대화를 시작해야 합니다.
- 대화와 메시지는 `server/data` 아래 JSONL 파일에 저장됩니다.
- PDF도 서버 로컬 파일 시스템에 저장되므로 여러 인스턴스 사이에 자동으로 공유되지 않습니다.
- 검색 및 답변에는 OpenSearch, 임베딩 API, CLOVA API 연결이 필요합니다.
