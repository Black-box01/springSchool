"use client";

import dynamic from "next/dynamic";

// Loaded client-side only: the page reads the live session and Supabase auth.
const AssignmentSubmissions = dynamic(() => import("../../src/pages_components/AssignmentSubmissions"), {
  ssr: false,
  loading: () => <div>Loading…</div>,
});

export default function AssignmentSubmissionsPage() {
  return <AssignmentSubmissions />;
}
