import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { ARTICLES, findArticle } from "../articles";
import { Start } from "../Start";

// 글은 정해져 있어 빌드할 때 모두 그려 둔다 (없는 주소는 404)
export const dynamicParams = false;
export const generateStaticParams = () => ARTICLES.map((a) => ({ slug: a.slug }));

export async function generateMetadata({ params }: PageProps<"/diary-guide/[slug]">): Promise<Metadata> {
  const a = findArticle((await params).slug);
  if (!a) return {};
  return { title: a.metaTitle, description: a.description, alternates: { canonical: `/diary-guide/${a.slug}` } };
}

export default async function DiaryGuideArticle({ params }: PageProps<"/diary-guide/[slug]">) {
  const a = findArticle((await params).slug);
  if (!a) notFound();
  const others = ARTICLES.filter((x) => x.slug !== a.slug);
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <Link href="/diary-guide" className="hit-44 inline-flex items-center gap-0.5 text-sm text-muted hover:text-foreground">
        <ChevronLeft className="h-4 w-4" aria-hidden />
        관극 일지·관람 기록 안내
      </Link>
      <article className="mt-3">
        <h1 className="text-2xl font-bold tracking-tight [text-wrap:balance] sm:text-3xl">{a.title}</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted [text-wrap:pretty]">{a.lead}</p>
        {a.sections.map((s) => (
          <section key={s.h} className="mt-8">
            <h2 className="text-lg font-bold">{s.h}</h2>
            {s.p?.map((t) => (
              <p key={t} className="mt-2 leading-relaxed [text-wrap:pretty]">
                {t}
              </p>
            ))}
            {s.list && (
              <ul className="mt-2 list-disc space-y-1.5 pl-5 leading-relaxed marker:text-[#e0b75a]">
                {s.list.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            )}
            {s.steps && (
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 leading-relaxed marker:font-semibold marker:text-[#e0b75a]">
                {s.steps.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ol>
            )}
          </section>
        ))}
      </article>

      <Start />

      <nav aria-label="다른 안내 글" className="mt-10">
        <h2 className="text-sm font-semibold text-muted">다른 안내 글</h2>
        <ul className="mt-2 flex flex-col divide-y divide-foreground/10">
          {others.map((o) => (
            <li key={o.slug}>
              <Link href={`/diary-guide/${o.slug}`} className="flex min-h-11 items-center py-2 hover:underline">
                {o.title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  );
}
