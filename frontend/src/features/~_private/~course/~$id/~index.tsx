import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';

import {
  courseStore,
  type Course,
  type DataCourses,
  withCoursePresentation,
} from '@/components/data/~mock-courses';
import StudyLayout from '@/components/study-layout';
import { ApiError, api } from '@/services/api-client';
import { getCurrentViewerContext } from '@/services/viewer-context';
import type { CourseContent } from '@/types/course-content';

import { CoordinatorCourseView } from './components/coordinator-course-view';
import { CourseContentRenderer } from './components/course-content-renderer';
import { CourseDetailView } from './components/course-detail-view';
import { DsaLabManagement } from './components/dsa-lab-management';

export const Route = createFileRoute('/_private/course/$id/')({
  validateSearch: (search: Record<string, unknown>): {
    classroomId?: string;
    issueCaseId?: string;
    issueGroupId?: string;
    notificationOpen?: string;
  } => ({
    classroomId: typeof search.classroomId === 'string' ? search.classroomId : undefined,
    issueCaseId: typeof search.issueCaseId === 'string' ? search.issueCaseId : undefined,
    issueGroupId: typeof search.issueGroupId === 'string' ? search.issueGroupId : undefined,
    notificationOpen: typeof search.notificationOpen === 'string' ? search.notificationOpen : undefined,
  }),
  beforeLoad: async () => {
    document.title = 'Chi tiết khóa học - Code Pulse';
  },
  component: CourseDetailsComponent,
});

function CourseDetailsComponent() {
  const { id } = Route.useParams();
  const { classroomId, issueCaseId, issueGroupId, notificationOpen } = Route.useSearch();
  const issueTarget = classroomId && (issueCaseId || issueGroupId)
    ? { classroomId, type: issueCaseId ? 'case' as const : 'group' as const, id: issueCaseId ?? issueGroupId ?? '', requestId: notificationOpen }
    : undefined;
  const navigate = useNavigate();
  const [course, setCourse] = useState<Course | undefined>(() => courseStore.getById(id));
  const [courseDetail, setCourseDetail] = useState<DataCourses | undefined>();
  const [isCourseLoading, setIsCourseLoading] = useState(true);
  const [courseError, setCourseError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [changedFile, setchangedFile] = useState<File | null>(null);
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    let disposed = false;

    setIsCourseLoading(true);
    setCourseError(null);
    api
      .getCourseDetail(id, getCurrentViewerContext())
      .then(({ data }) => {
        if (disposed) return;
        setCourse(withCoursePresentation({
          ...data.course,
          permissions: data.detail.permissions,
        }));
        setCourseDetail(data.detail);
      })
      .catch((error: unknown) => {
        if (disposed) return;
        setCourseDetail(undefined);
        setCourseError(
          error instanceof ApiError
            ? error.message
            : 'Không thể tải dữ liệu khóa học.',
        );
      })
      .finally(() => {
        if (!disposed) setIsCourseLoading(false);
      });

    return () => {
      disposed = true;
    };
  }, [id]);

  const previewUrl = useMemo(
    () => (file ? URL.createObjectURL(file) : ''),
    [file],
  );
  const changedPreviewUrl = useMemo(
    () => (changedFile ? URL.createObjectURL(changedFile) : ''),
    [changedFile],
  );

  const rawUserStore = localStorage.getItem('userStore');
  const userStore = rawUserStore ? JSON.parse(rawUserStore) : null;
  const userLocalStore = userStore?.state?.user ?? null;

  const toEmbed = (url?: string) => {
    if (!url) return '';
    try {
      const parsedUrl = new URL(url);
      if (parsedUrl.hostname.includes('youtube.com')) {
        const videoId = parsedUrl.searchParams.get('v');
        return videoId ? `https://www.youtube.com/embed/${videoId}` : url;
      }
      if (parsedUrl.hostname === 'youtu.be') {
        return `https://www.youtube.com/embed/${parsedUrl.pathname.slice(1)}`;
      }
      return url;
    } catch {
      return url;
    }
  };

  const pdfModules = import.meta.glob('../../../data/*', {
    query: '?url',
    import: 'default',
    eager: true,
  }) as Record<string, string>;

  const getAssetUrl = (filename?: string) => {
    if (!filename) return '';
    const found = Object.entries(pdfModules).find(([key]) => key.endsWith(filename));
    const value: unknown = found ? found[1] : `@/src/data/${filename}`;
    if (value == null) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'object') {
      if ('default' in value && typeof value.default === 'string') return value.default;
      if (typeof (value as Response).url === 'string') return (value as Response).url;
      if ('url' in value && typeof value.url === 'string') return value.url;
    }
    return String(value);
  };

  const renderSectionContent = (item: CourseContent, index: number) => (
    <CourseContentRenderer
      id={id}
      item={item}
      index={index}
      changing={changing}
      courseDetail={courseDetail}
      setCourseDetail={setCourseDetail}
      userLocalStore={userLocalStore}
      file={file}
      setFile={setFile}
      changedFile={changedFile}
      setchangedFile={setchangedFile}
      previewUrl={previewUrl}
      changedPreviewUrl={changedPreviewUrl}
      toEmbed={toEmbed}
      getAssetUrl={getAssetUrl}
    />
  );

  if (isCourseLoading && !courseDetail) {
    return (
      <StudyLayout>
        <div className="flex min-h-64 items-center justify-center text-gray-600">
          Đang tải dữ liệu khóa học...
        </div>
      </StudyLayout>
    );
  }

  if (courseError || !course) {
    return (
      <StudyLayout>
        <div className="flex flex-col items-center justify-center py-20">
          <h1 className="mb-4 text-3xl font-bold text-gray-800">
            {courseError ?? 'Không tìm thấy khóa học'}
          </h1>
          <p className="mb-8 text-gray-600">Khóa học với ID "{id}" không tồn tại.</p>
          <button
            onClick={() => navigate({ to: '/dashboard' })}
            className="rounded-lg bg-[#0329E9] px-6 py-3 text-white transition hover:bg-blue-700"
          >
            Quay lại Dashboard
          </button>
        </div>
      </StudyLayout>
    );
  }

  if (getCurrentViewerContext().viewerRole === 'coordinator') {
    return (
      <StudyLayout>
        <CoordinatorCourseView
          course={course}
          onBack={() => navigate({ to: '/statistical' })}
          onRate={() => navigate({ to: `/course/${id}/rating` })}
        />
      </StudyLayout>
    );
  }

  if (courseDetail) {
    const currentRole = userLocalStore?.role ?? getCurrentViewerContext().viewerRole;
    const canViewTerms = id === '13'
      && ['admin', 'lecturer', 'student'].includes(currentRole);
    const showManagerTabs = currentRole !== 'student';

    return (
      <StudyLayout>
        <CourseDetailView
          course={course}
          courseDetail={courseDetail}
          setCourseDetail={setCourseDetail}
          id={id}
          changing={changing}
          setChanging={setChanging}
          isManager={Boolean(course.permissions?.canEdit || userLocalStore?.isManager)}
          showManagerTabs={showManagerTabs}
          showTermsTab={canViewTerms}
          termsNavigationKey={issueTarget ? `${issueTarget.classroomId}:${issueTarget.type}:${issueTarget.id}:${issueTarget.requestId ?? ''}` : undefined}
          termsContent={canViewTerms ? <DsaLabManagement courseId={id} editMode={changing && showManagerTabs} issueTarget={issueTarget} /> : undefined}
          onBack={() => navigate({ to: '/dashboard' })}
          onRate={() => navigate({ to: `/course/${id}/rating` })}
          renderSectionContent={renderSectionContent}
        />
      </StudyLayout>
    );
  }

  return (
    <StudyLayout>
      <Link to="/dashboard" className="hover:font-bold">
        NOTHING FOUND COMBACK LATER
      </Link>
    </StudyLayout>
  );
}
