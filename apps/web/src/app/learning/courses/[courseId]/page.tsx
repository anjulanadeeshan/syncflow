import { Suspense } from "react";
import { CoursePage } from "@/components/learning/course-page";
import { RouteLoading } from "@/components/ui/feedback";

type CoursePageProps = {
  params: Promise<{ courseId: string }>;
};

async function CourseContent({ params }: CoursePageProps) {
  const { courseId } = await params;
  return <CoursePage courseId={courseId} />;
}

export default function Page(props: CoursePageProps) {
  return (
    <Suspense fallback={<RouteLoading label="Loading course…" />}>
      <CourseContent {...props} />
    </Suspense>
  );
}
