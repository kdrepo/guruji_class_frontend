import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import YouTube from 'react-youtube';
import {
  ArrowLeft,
  ChevronRight,
  ExternalLink,
  ListTree,
  MessageSquareQuote,
  ScrollText,
} from 'lucide-react';
import {
  getLectureDetails,
  getLectureQuestions,
  getLectureTopics,
  getLectures,
} from '../../services/lectureService';

const toList = (value) => (Array.isArray(value) ? value : []);
const toQuestions = (value) => (Array.isArray(value) ? value : toList(value?.results));

const extractVideoId = (url) => {
  if (!url) {
    return null;
  }
  const match = url.match(
    /(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?/ ]{11})/,
  );
  return match ? match[1] : null;
};

const toTimestamp = (item) => {
  const raw = item?.timestamp ?? item?.start_time;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};

const formatTimestamp = (seconds) => {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '--:--';
  }

  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

const formatRange = (item) => {
  const start = toTimestamp(item);
  const end = Number(item?.end_time);

  if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
    return `${formatTimestamp(start)} - ${formatTimestamp(end)}`;
  }
  if (Number.isFinite(start)) {
    return formatTimestamp(start);
  }
  return 'No timestamp';
};

const getChapterTitle = (chapter, index) => {
  if (typeof chapter === 'string') {
    return chapter;
  }
  return chapter?.title || chapter?.name || `Chapter ${index + 1}`;
};

const getConceptTitle = (concept, index) => {
  if (typeof concept === 'string') {
    return concept;
  }
  return concept?.concept || concept?.title || concept?.name || `Concept ${index + 1}`;
};

const buildNextLectures = (lectures, currentId) => {
  const all = toList(lectures);
  const currentIndex = all.findIndex((item) => String(item?.id) === String(currentId));
  const rotated =
    currentIndex >= 0 ? [...all.slice(currentIndex + 1), ...all.slice(0, currentIndex)] : all;

  return rotated.filter((item) => String(item?.id) !== String(currentId)).slice(0, 5);
};

const collectSummary = (lecture, topics, questions) => {
  const lines = [];

  if (typeof lecture?.summary === 'string') {
    lines.push(lecture.summary);
  }

  if (Array.isArray(lecture?.summary)) {
    lecture.summary.forEach((entry) => {
      if (typeof entry === 'string') {
        lines.push(entry);
      } else if (typeof entry?.summary_text === 'string') {
        lines.push(entry.summary_text);
      }
    });
  }

  if (typeof lecture?.summery_video === 'string') {
    lines.push(lecture.summery_video);
  }

  if (typeof lecture?.story === 'string') {
    lines.push(lecture.story);
  }

  if (lines.length === 0) {
    lines.push(...toList(topics).map((topic) => topic?.description).filter(Boolean).slice(0, 3));
  }

  if (lines.length === 0) {
    lines.push(...toList(questions).map((question) => question?.answer).filter(Boolean).slice(0, 2));
  }

  if (lines.length === 0) {
    lines.push('Summary is not available yet for this lecture.');
  }

  return lines;
};

const LecturePage = () => {
  const { id: lectureId } = useParams();
  const playerRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lecture, setLecture] = useState(null);
  const [breadcrumbs, setBreadcrumbs] = useState(null);
  const [topics, setTopics] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [concepts, setConcepts] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [nextLectures, setNextLectures] = useState([]);
  const [summaryLines, setSummaryLines] = useState([]);
  const [activeTab, setActiveTab] = useState('topics');
  const [activeTopicIndex, setActiveTopicIndex] = useState(0);
  const [activeQuestionIndex, setActiveQuestionIndex] = useState(0);

  useEffect(() => {
    if (!lectureId) {
      setLoading(false);
      setError('Lecture id is missing.');
      return undefined;
    }

    let isMounted = true;

    const fetchData = async () => {
      try {
        setLoading(true);
        setError('');

        const [lectureData, topicsData, questionsData, lecturesData] = await Promise.all([
          getLectureDetails(lectureId),
          getLectureTopics(lectureId),
          getLectureQuestions(lectureId),
          getLectures({ limit: 60 }),
        ]);

        if (!isMounted) {
          return;
        }

        const topicItems = toList(topicsData).length ? toList(topicsData) : toList(lectureData?.topics);
        const questionItems =
          toQuestions(questionsData).length ? toQuestions(questionsData) : toQuestions(lectureData?.questions);
        const conceptItems = toList(lectureData?.concepts);
        const chapterItems = toList(lectureData?.chapters);
        const lectureItems = Array.isArray(lecturesData) ? lecturesData : toList(lecturesData?.results);

        const breadcrumbData = lectureData?.breadcrumbs || null;
        const summary = collectSummary(lectureData, topicItems, questionItems);

        setLecture(lectureData);
        setTopics(topicItems);
        setQuestions(questionItems);
        setConcepts(conceptItems);
        setChapters(chapterItems);
        setNextLectures(buildNextLectures(lectureItems, lectureId));
        setBreadcrumbs(breadcrumbData);
        setSummaryLines(summary);
      } catch (fetchError) {
        if (isMounted) {
          setError('Failed to load lecture details. Please check backend connection.');
        }
        console.error(fetchError);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchData();
    return () => {
      isMounted = false;
    };
  }, [lectureId]);

  useEffect(() => {
    if (activeTopicIndex >= topics.length) {
      setActiveTopicIndex(0);
    }
  }, [activeTopicIndex, topics.length]);

  useEffect(() => {
    if (activeQuestionIndex >= questions.length) {
      setActiveQuestionIndex(0);
    }
  }, [activeQuestionIndex, questions.length]);

  const chapterNavigation = useMemo(() => {
    if (concepts.length > 0) {
      return concepts.map((concept, index) => ({
        id: `concept-${index}`,
        title: getConceptTitle(concept, index),
        timestamp: toTimestamp(concept),
        range: formatRange(concept),
      }));
    }

    return chapters.map((chapter, index) => ({
      id: `chapter-${index}`,
      title: getChapterTitle(chapter, index),
      timestamp: toTimestamp(chapter),
      range: formatRange(chapter),
    }));
  }, [chapters, concepts]);

  const videoId = extractVideoId(lecture?.youtube_url);

  const breadcrumbParts = useMemo(
    () => [breadcrumbs?.book, breadcrumbs?.chapter, breadcrumbs?.subheading].filter(Boolean),
    [breadcrumbs],
  );

  const onPlayerReady = (event) => {
    playerRef.current = event.target;
  };

  const seekTo = (seconds) => {
    if (!playerRef.current || !Number.isFinite(seconds)) {
      return;
    }
    playerRef.current.seekTo(seconds, true);
    playerRef.current.playVideo();
  };

  const selectedTopic = topics[activeTopicIndex] || null;
  const selectedQuestion = questions[activeQuestionIndex] || null;

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-8 w-32" />
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(220px,1fr)_minmax(0,4fr)_minmax(220px,1fr)]">
          <div className="surface-card order-3 p-4 xl:order-1">
            <div className="skeleton h-4 w-28" />
            <div className="skeleton mt-3 h-16 w-full" />
            <div className="skeleton mt-2 h-16 w-full" />
          </div>
          <div className="surface-card order-1 p-0 xl:order-2">
            <div className="skeleton h-[320px] w-full" />
            <div className="skeleton m-4 h-8 w-4/5" />
          </div>
          <div className="surface-card order-2 p-4 xl:order-3">
            <div className="skeleton h-4 w-28" />
            <div className="skeleton mt-3 h-16 w-full" />
            <div className="skeleton mt-2 h-16 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <section
        className="surface-soft p-4 text-sm"
        style={{
          borderColor: 'var(--color-error)',
          color: 'var(--color-error)',
          background: 'color-mix(in srgb, var(--color-error) 10%, transparent)',
        }}
      >
        {error}
      </section>
    );
  }

  if (!lecture) {
    return (
      <section className="surface-card p-6">
        <h1 className="text-display text-2xl font-semibold">Lecture not found</h1>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <Link to="/" className="ui-button-ghost">
          <ArrowLeft size={15} />
          Back
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(220px,1fr)_minmax(0,4fr)_minmax(220px,1fr)]">
        <aside className="order-3 xl:order-1">
          <div className="surface-card h-fit p-4 xl:sticky xl:top-24 xl:max-h-[calc(100vh-7rem)] xl:overflow-y-auto">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-[var(--color-textFaint)]">
              Next 5 Lectures
            </h2>
            <div className="mt-3 space-y-2">
              {nextLectures.length === 0 ? (
                <p className="text-sm text-[var(--color-textMuted)]">No additional lectures available.</p>
              ) : (
                nextLectures.map((item) => (
                  <Link
                    key={item.id}
                    to={`/lecture/${item.id}`}
                    className="surface-soft flex items-start justify-between gap-2 p-3 transition-colors hover:border-[var(--color-brand)]"
                  >
                    <div>
                      <p className="text-sm font-medium leading-snug">{item.title || `Lecture ${item.id}`}</p>
                      <p className="mt-1 text-xs text-[var(--color-textFaint)]">{item.status || 'pending'}</p>
                    </div>
                    <ChevronRight size={14} className="mt-0.5 shrink-0 text-[var(--color-textFaint)]" />
                  </Link>
                ))
              )}
            </div>
          </div>
        </aside>

        <section className="order-1 space-y-4 xl:order-2">
          <div className="surface-card overflow-hidden">
            <div
              className="relative w-full overflow-hidden"
              style={{
                background: 'var(--color-surfaceSoft)',
                aspectRatio: '16 / 9',
              }}
            >
              {videoId ? (
                <YouTube
                  videoId={videoId}
                  opts={{
                    width: '100%',
                    height: '100%',
                    playerVars: { autoplay: 0, rel: 0, modestbranding: 1 },
                  }}
                  onReady={onPlayerReady}
                  className="absolute inset-0 h-full w-full"
                />
              ) : (
                <div className="flex h-full items-center justify-center px-6 text-center text-sm text-[var(--color-textMuted)]">
                  No valid YouTube URL for this lecture.
                </div>
              )}
            </div>

            <div className="p-4 md:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="text-display text-3xl font-semibold leading-tight">
                    {lecture.title || `Lecture ${lecture.id}`}
                  </h1>
                  <p className="mt-1 text-sm text-[var(--color-textMuted)]">
                    {`Lecture ID ${lecture.id}`}
                  </p>
                </div>
                {lecture.youtube_url ? (
                  <a href={lecture.youtube_url} target="_blank" rel="noreferrer" className="ui-button-ghost">
                    <ExternalLink size={14} />
                    Source
                  </a>
                ) : null}
              </div>
            </div>
          </div>

          <div className="surface-card px-3 py-2.5 md:px-4 md:py-3">
            {breadcrumbParts.length > 0 ? (
              <nav aria-label="Lecture hierarchy" className="flex flex-wrap items-center gap-1.5 text-sm">
                {breadcrumbParts.map((part, index) => (
                  <span key={`${part}-${index}`} className="inline-flex items-center gap-1.5">
                    {index > 0 ? <ChevronRight size={13} className="text-[var(--color-textFaint)]" /> : null}
                    <span
                      className={
                        breadcrumbs?.subheading && index === breadcrumbParts.length - 1
                          ? 'font-medium text-[var(--color-textMuted)]'
                          : 'font-semibold text-[var(--color-text)]'
                      }
                    >
                      {part}
                    </span>
                  </span>
                ))}
              </nav>
            ) : (
              <p className="text-sm text-[var(--color-textMuted)]">Unlinked lecture</p>
            )}
          </div>

          <div className="surface-card overflow-hidden">
            <div className="flex flex-wrap border-b border-[var(--color-border)] bg-[var(--color-surfaceSoft)] px-2 pt-2">
              <button
                className={`mb-2 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ${
                  activeTab === 'topics'
                    ? 'bg-[var(--color-brand)] text-[var(--color-brandContrast)]'
                    : 'text-[var(--color-textMuted)]'
                }`}
                onClick={() => setActiveTab('topics')}
              >
                <ListTree size={15} />
                Topics
              </button>
              <button
                className={`mb-2 ml-2 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ${
                  activeTab === 'questions'
                    ? 'bg-[var(--color-brand)] text-[var(--color-brandContrast)]'
                    : 'text-[var(--color-textMuted)]'
                }`}
                onClick={() => setActiveTab('questions')}
              >
                <MessageSquareQuote size={15} />
                Questions
              </button>
              <button
                className={`mb-2 ml-2 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ${
                  activeTab === 'summary'
                    ? 'bg-[var(--color-brand)] text-[var(--color-brandContrast)]'
                    : 'text-[var(--color-textMuted)]'
                }`}
                onClick={() => setActiveTab('summary')}
              >
                <ScrollText size={15} />
                Summary
              </button>
            </div>

            <div className="space-y-3 p-4 md:p-5">
              {activeTab === 'topics' &&
                (topics.length === 0 ? (
                  <p className="text-sm text-[var(--color-textMuted)]">No topics found.</p>
                ) : (
                  <>
                    <div className="surface-soft p-3">
                      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                        {topics.map((topic, index) => {
                          const timestamp = toTimestamp(topic);
                          const isActive = index === activeTopicIndex;
                          return (
                            <div key={`topic-pill-${index}`} className="flex items-center gap-2">
                              {Number.isFinite(timestamp) ? (
                                <button
                                  type="button"
                                  className="rounded-full border px-2.5 py-1 text-xs font-semibold"
                                  style={{
                                    borderColor: 'var(--color-border)',
                                    background: 'var(--color-surface)',
                                    color: 'var(--color-brandStrong)',
                                  }}
                                  onClick={() => seekTo(timestamp)}
                                >
                                  {formatTimestamp(timestamp)}
                                </button>
                              ) : (
                                <span
                                  className="rounded-full border px-2.5 py-1 text-xs font-semibold opacity-70"
                                  style={{
                                    borderColor: 'var(--color-border)',
                                    background: 'var(--color-surface)',
                                    color: 'var(--color-textFaint)',
                                  }}
                                >
                                  --:--
                                </span>
                              )}
                              <button
                                type="button"
                                className="min-w-0 flex-1 rounded-full border px-3 py-1.5 text-left text-xs font-semibold transition-colors"
                                style={{
                                  borderColor: isActive ? 'transparent' : 'var(--color-border)',
                                  background: isActive ? 'var(--color-brand)' : 'var(--color-surface)',
                                  color: isActive ? 'var(--color-brandContrast)' : 'var(--color-textMuted)',
                                }}
                                onClick={() => setActiveTopicIndex(index)}
                                title={topic.title || `Topic ${index + 1}`}
                              >
                                <span className="block truncate">{topic.title || `Topic ${index + 1}`}</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="surface-soft p-4">
                      <p className="text-sm font-semibold">
                        {selectedTopic?.title || `Topic ${activeTopicIndex + 1}`}
                      </p>
                      <p className="mt-2 text-sm text-[var(--color-textMuted)]">
                        {selectedTopic?.description || 'No additional description available.'}
                      </p>
                    </div>
                  </>
                ))}

              {activeTab === 'questions' &&
                (questions.length === 0 ? (
                  <p className="text-sm text-[var(--color-textMuted)]">No questions found.</p>
                ) : (
                  <>
                    <div className="surface-soft p-3">
                      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                        {questions.map((question, index) => {
                          const timestamp = toTimestamp(question);
                          const isActive = index === activeQuestionIndex;
                          return (
                            <div key={`question-pill-${index}`} className="flex items-center gap-2">
                              {Number.isFinite(timestamp) ? (
                                <button
                                  type="button"
                                  className="rounded-full border px-2.5 py-1 text-xs font-semibold"
                                  style={{
                                    borderColor: 'var(--color-border)',
                                    background: 'var(--color-surface)',
                                    color: 'var(--color-brandStrong)',
                                  }}
                                  onClick={() => seekTo(timestamp)}
                                >
                                  {formatTimestamp(timestamp)}
                                </button>
                              ) : (
                                <span
                                  className="rounded-full border px-2.5 py-1 text-xs font-semibold opacity-70"
                                  style={{
                                    borderColor: 'var(--color-border)',
                                    background: 'var(--color-surface)',
                                    color: 'var(--color-textFaint)',
                                  }}
                                >
                                  --:--
                                </span>
                              )}
                              <button
                                type="button"
                                className="min-w-0 flex-1 rounded-full border px-3 py-1.5 text-left text-xs font-semibold transition-colors"
                                style={{
                                  borderColor: isActive ? 'transparent' : 'var(--color-border)',
                                  background: isActive ? 'var(--color-brand)' : 'var(--color-surface)',
                                  color: isActive ? 'var(--color-brandContrast)' : 'var(--color-textMuted)',
                                }}
                                onClick={() => setActiveQuestionIndex(index)}
                                title={question.question || `Question ${index + 1}`}
                              >
                                <span className="block truncate">
                                  {question.question || `Question ${index + 1}`}
                                </span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="surface-soft p-4">
                      <p className="text-sm font-semibold">
                        {selectedQuestion?.question || `Question ${activeQuestionIndex + 1}`}
                      </p>
                      <p className="mt-2 text-sm text-[var(--color-textMuted)]">
                        {selectedQuestion?.answer ||
                          selectedQuestion?.description ||
                          'No additional explanation available.'}
                      </p>
                    </div>
                  </>
                ))}

              {activeTab === 'summary' && (
                <div className="surface-soft p-4">
                  <p className="text-sm leading-6">
                    {summaryLines.filter(Boolean).join(' ')}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        <aside className="order-2 xl:order-3">
          <div className="surface-card h-fit p-4 xl:sticky xl:top-24 xl:max-h-[calc(100vh-7rem)] xl:overflow-y-auto">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-[var(--color-textFaint)]">
              Chapter Navigation
            </h2>
            <div className="mt-3 space-y-2">
              {chapterNavigation.length === 0 ? (
                <p className="text-sm text-[var(--color-textMuted)]">
                  Concepts are not available for this lecture yet.
                </p>
              ) : (
                chapterNavigation.map((chapter) => (
                  <button
                    key={chapter.id}
                    className="surface-soft w-full p-3 text-left transition-colors hover:border-[var(--color-brand)] disabled:cursor-not-allowed disabled:opacity-65"
                    onClick={() => seekTo(chapter.timestamp)}
                    disabled={!Number.isFinite(chapter.timestamp)}
                  >
                    <p className="text-sm font-medium leading-snug">{chapter.title}</p>
                    <p className="mt-1 text-xs text-[var(--color-textFaint)]">{chapter.range}</p>
                  </button>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default LecturePage;
