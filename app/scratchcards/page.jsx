"use client";

import dynamic from "next/dynamic";

const ScratchCards = dynamic(() => import("../../src/pages_components/ScratchCards"), {
  ssr: false,
  loading: () => <div>Loading...</div>,
});

export default function ScratchCardsPage() {
  return <ScratchCards />;
}
