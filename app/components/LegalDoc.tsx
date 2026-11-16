import type { ReactNode } from "react";
import { EFFECTIVE_DATE } from "@/app/lib/legal";

// 이용약관·개인정보처리방침 페이지 공통 틀: 제목 · 시행일 · 머리말 · 조항
export function LegalDoc({
  title,
  intro,
  sections,
  effective = EFFECTIVE_DATE,
}: {
  title: string;
  intro: ReactNode;
  sections: { title: string; body: ReactNode }[];
  effective?: string; // 시행일 (문서마다 다를 수 있다)
}) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-muted">시행일: {effective}</p>
      <div className="mt-4 text-sm leading-relaxed text-muted">{intro}</div>
      {sections.map((s, i) => (
        <section key={s.title} className="mt-8">
          <h2 className="text-lg font-semibold">
            {i + 1}. {s.title}
          </h2>
          <div className="mt-2 space-y-2 text-sm leading-relaxed text-foreground/85 [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">{s.body}</div>
        </section>
      ))}
    </main>
  );
}
