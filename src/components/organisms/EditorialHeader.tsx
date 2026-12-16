import type { ReactNode } from "react";
import { Breadcrumbs } from "@/components/molecules/Breadcrumbs";
import type { Crumb } from "@/lib/editorial/seo";

interface EditorialHeaderProps {
  crumbs: Crumb[];
  crumbsLabel: string;
  title: string;
  intro?: string;
  children?: ReactNode;
}

/** Cabecera de los índices: migas, único `h1` y una introducción opcional. */
export function EditorialHeader({ crumbs, crumbsLabel, title, intro, children }: EditorialHeaderProps) {
  return (
    <header className="relative isolate overflow-hidden bg-[#fffaf5] pb-12 pt-28 lg:pt-32">
      <div className="absolute inset-0 gradient-bg opacity-70" aria-hidden="true" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Breadcrumbs crumbs={crumbs} label={crumbsLabel} />
        <h1 className="max-w-3xl text-4xl font-black leading-tight text-gray-900 text-balance sm:text-5xl">{title}</h1>
        {intro && <p className="mt-4 max-w-2xl text-lg text-gray-600">{intro}</p>}
        {children}
      </div>
    </header>
  );
}
