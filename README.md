# Lecture AI Backend

Backend Django system for YouTube lecture ingestion, knowledge extraction, semantic retrieval, and authenticated user interactions.

## Implemented Components

- Django project: `backend/config`
- Apps: `books`, `lectures`, `ingestion`, `knowledge`, `search`, `workers`, `accounts`
- Celery ingestion worker task: `process_lecture(lecture_id)`
- Ingestion UI dashboard: `GET /`
- Ingestion APIs for submit and status tracking
- Lecture knowledge APIs for chapters, topics, questions, and list/detail
- Global embedding-based semantic search API
- JWT-based authentication APIs (register/login/google)
- User interaction APIs (bookmarks, lecture reports)

## Ingestion Coverage

- Transcript fetch from YouTube with language fallback (`TRANSCRIPT_PREFERRED_LANGUAGES`, default: `en,hi`)
- Transcript segment persistence (`TranscriptSegment`)
- Chunking into 400-500 word retrieval units (`LectureChunk`)
- Chunk-level LLM extraction and lecture-level synthesis
- Canonical topic mapping (`CanonicalTopic`)
- Concept extraction and concept relationship graph
- Summary and Q&A generation
- Embedding generation (Gemini embeddings)
- pgvector HNSW indexes
- Book subheading semantic mapping
- Stage-level run tracking (`IngestionRun`, `ChunkExtractionResult`)
- Retryable Celery failure handling and logging

## Data Models

- Books: `Book`, `Chapter`, `Subheading`
- Lectures: `Lecture`, `LectureBookMapping`, `TranscriptSegment`, `LectureChunk`
- Knowledge: `LectureChapter`, `CanonicalTopic`, `LectureTopic`, `LectureQuestion`, `LectureSummary`, `Concept`, `ConceptRelationship`, `ConceptAnchor`, `ManualLectureTopic`, `ManualLectureQuestion`
- Ingestion state: `IngestionRun`, `ChunkExtractionResult`
- Accounts: `UserProfile`, `LectureBookmark`, `LectureReport`

## Provider Configuration

- LLM extraction/synthesis: Gemini (`GEMINI_API_KEY`, `GEMINI_MODEL`)
- Embeddings: Gemini (`GEMINI_EMBEDDING_MODEL`, `GEMINI_EMBEDDING_TASK_TYPE`)
- Google OAuth login: `GOOGLE_OAUTH_CLIENT_ID`
- JWT: configured via `djangorestframework-simplejwt`

## Environment Variables

Copy `.env.example` to `.env` and update values:

- Django: `DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`, `DJANGO_TIME_ZONE`
- Postgres: `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST`, `POSTGRES_PORT`
- Celery/Redis: `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND`
- Auth/JWT: `JWT_ACCESS_MINUTES`, `JWT_REFRESH_DAYS`, `GOOGLE_OAUTH_CLIENT_ID`
- AI providers: `GEMINI_API_KEY`, `GEMINI_BASE_URL`, `GEMINI_MODEL`, `GEMINI_EMBEDDING_MODEL`

Use a strong `DJANGO_SECRET_KEY` (at least 32 characters) to avoid JWT weak-key warnings.

## Run

1. Start PostgreSQL (with `pgvector`) and Redis.
2. Apply migrations:

```bash
venv\Scripts\python manage.py migrate
```

3. Start Django:

```bash
venv\Scripts\python manage.py runserver
```

4. Start Celery worker:

```bash
venv\Scripts\celery -A config worker -l info
```

## API Endpoints

### Ingestion

- `POST /api/ingest-youtube/`
- `GET /api/ingestion-status/<lecture_id>/`

Example request:

```json
{
  "youtube_url": "https://www.youtube.com/watch?v=VIDEO_ID",
  "title": "Optional custom lecture title"
}
```

Example response:

```json
{
  "lecture_id": 123,
  "status": "pending",
  "task_id": "celery-task-uuid"
}
```

### Lecture Knowledge

- `GET /api/lectures`
- `GET /api/lectures/<lecture_id>`
- `GET /api/lectures/<lecture_id>/topics`
- `GET /api/lectures/<lecture_id>/questions`
- `GET /api/lectures/<lecture_id>/chapters`
- `GET /api/search?q=<query>`

`GET /api/lectures` response:

```json
{
  "count": 2,
  "next": null,
  "previous": null,
  "results": [
    {
      "id": 12,
      "title": "Sri Aurobindo Education Lecture",
      "youtube_url": "https://www.youtube.com/watch?v=abc123xyz90",
      "status": "completed",
      "aws_s3_audio_link": "https://bucket.s3.amazonaws.com/audio/lecture-12.mp3"
    }
  ]
}
```

`GET /api/lectures/<lecture_id>` response:

```json
{
  "id": 12,
  "title": "Sri Aurobindo Education Lecture",
  "youtube_url": "https://www.youtube.com/watch?v=abc123xyz90",
  "status": "completed",
  "aws_s3_audio_link": "https://bucket.s3.amazonaws.com/audio/lecture-12.mp3",
  "chapters": [
    {
      "title": "Introduction",
      "timestamp": 0.0
    }
  ],
  "topics": [
    {
      "title": "Self Knowledge",
      "timestamp": 230.0
    }
  ],
  "questions": [
    {
      "question": "What is self attainment?",
      "answer": "Self attainment means...",
      "timestamp": 240.0
    }
  ]
}
```

`GET /api/lectures/<lecture_id>/topics` response:

```json
[
  {
    "title": "Self Knowledge",
    "timestamp": 230.0
  },
  {
    "title": "Role of Teacher",
    "timestamp": 720.0
  }
]
```

`GET /api/lectures/<lecture_id>/questions` response:

```json
{
  "count": 25,
  "next": "http://localhost:8000/api/lectures/12/questions?page=2",
  "previous": null,
  "results": [
    {
      "question": "What is self attainment?",
      "answer": "Self attainment means...",
      "timestamp": 240.0
    }
  ]
}
```

`GET /api/lectures/<lecture_id>/chapters` response:

```json
[
  {
    "title": "Introduction",
    "timestamp": 0.0
  },
  {
    "title": "Inner Knowledge",
    "timestamp": 220.0
  }
]
```

`GET /api/search?q=<query>` response:

```json
[
  {
    "type": "topic",
    "lecture_id": 12,
    "lecture_title": "Sri Aurobindo Education Lecture",
    "title": "Self Knowledge",
    "timestamp": 230.0,
    "score": 0.93
  },
  {
    "type": "question",
    "lecture_id": 12,
    "lecture_title": "Sri Aurobindo Education Lecture",
    "title": "What is self attainment?",
    "timestamp": 240.0,
    "score": 0.91
  },
  {
    "type": "chunk",
    "lecture_id": 10,
    "lecture_title": "Learning and Teacher",
    "snippet": "The teacher becomes an occasion to reveal knowledge...",
    "timestamp": 720.0,
    "score": 0.88
  }
]
```

### Auth (JWT)

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/google`

`POST /api/auth/register` response:

```json
{
  "access": "jwt-access-token",
  "refresh": "jwt-refresh-token",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "username": "user"
  }
}
```

`POST /api/auth/login` response:

```json
{
  "access": "jwt-access-token",
  "refresh": "jwt-refresh-token",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "username": "user"
  }
}
```

`POST /api/auth/google` response:

```json
{
  "access": "jwt-access-token",
  "refresh": "jwt-refresh-token",
  "user": {
    "id": 7,
    "email": "user@gmail.com",
    "username": "user"
  }
}
```

### User Interaction (Auth Required)

Send header: `Authorization: Bearer <access_token>`

- `GET /api/bookmarks`
- `POST /api/bookmarks`
- `DELETE /api/bookmarks/<bookmark_id>`
- `POST /api/lectures/<lecture_id>/report`

`GET /api/bookmarks` response:

```json
{
  "count": 1,
  "next": null,
  "previous": null,
  "results": [
    {
      "id": 3,
      "lecture_id": 12,
      "lecture_title": "Sri Aurobindo Education Lecture",
      "note": "Important lecture about self knowledge",
      "created_at": "2026-03-08T05:45:10.112Z"
    }
  ]
}
```

`POST /api/bookmarks` response:

```json
{
  "id": 3,
  "lecture_id": 12,
  "lecture_title": "Sri Aurobindo Education Lecture",
  "note": "Important lecture about self knowledge",
  "created_at": "2026-03-08T05:45:10.112Z"
}
```

`DELETE /api/bookmarks/<bookmark_id>` response:

```json
{}
```

`POST /api/lectures/<lecture_id>/report` response:

```json
{
  "message": "Report submitted successfully"
}
```

Error response format:

```json
{
  "error": "message"
}
```

## Testing Notes

`manage.py test` requires database create privileges because Django creates a test database.

If needed, grant once in PostgreSQL:

```sql
ALTER USER killer CREATEDB;
```
