"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { TeacherPath, TeacherLessonCard } from "@/lib/teacher/types";
import { TeacherHome } from "./TeacherHome";
import { Classroom } from "./Classroom";

/**
 * The /learn hub shows the same 600+ lesson cards in two places (your teacher, and the classroom). Passing the list to each as a prop sent it
 * to the browser twice (about 500 KB of page data); the provider sends it once and both read it from here.
 */
const Cards = createContext<TeacherLessonCard[]>([]);

export function LessonCardsProvider({ cards, children }: { cards: TeacherLessonCard[]; children: ReactNode }) {
  return <Cards.Provider value={cards}>{children}</Cards.Provider>;
}

export function TeacherHomeFromCards({ paths }: { paths: TeacherPath[] }) {
  return <TeacherHome lessons={useContext(Cards)} paths={paths} />;
}

export function ClassroomFromCards() {
  return <Classroom lessons={useContext(Cards)} />;
}
