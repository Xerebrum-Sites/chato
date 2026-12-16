import { ReviewCard } from "@/components/molecules/ReviewCard";
import { getMessages } from "@/lib/editorial/messages";
import type { Review } from "@/lib/editorial/types";

interface ReviewsBandProps {
  reviews: Review[];
  locale: string;
  /** Título de la banda; por defecto el general de reseñas. */
  heading?: string;
  tone?: "light" | "plain";
}

/** Banda de reseñas. Sin reseñas visibles no existe: ni título ni contenedor vacío. */
export function ReviewsBand({ reviews, locale, heading, tone = "light" }: ReviewsBandProps) {
  if (!reviews.length) return null;
  const messages = getMessages(locale);
  return (
    <section
      aria-labelledby="reseñas"
      className={`py-16 ${tone === "light" ? "bg-[#fffaf8]" : ""}`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 id="reseñas" className="mb-8 text-3xl font-black text-gray-900 text-balance">
          {heading ?? messages.reviews.heading}
        </h2>
        <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {reviews.map((review) => (
            <li key={review.id}>
              <ReviewCard review={review} messages={messages} locale={locale} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
