import { Star } from "lucide-react";
import { formatDate, type Messages } from "@/lib/editorial/messages";
import type { Review } from "@/lib/editorial/types";

interface ReviewCardProps {
  review: Review;
  messages: Messages;
  locale: string;
}

/**
 * Reseña de una plataforma externa: fuente, puntaje en su escala, texto tal cual vino y enlace al
 * original. Cada dato opcional (autor, cargo, empresa, fecha, título) solo se muestra si existe.
 * No se marca como `Review` ni `AggregateRating`: se presenta como contenido común.
 */
export function ReviewCard({ review, messages, locale }: ReviewCardProps) {
  const rating = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(review.rating);
  const filled = Math.round((review.rating / review.rating_scale) * 5);
  const who = [review.author_display_name, [review.author_role, review.author_company].filter(Boolean).join(" · ")]
    .filter(Boolean)
    .join(" — ");

  return (
    <figure className="flex h-full flex-col rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="flex" aria-hidden="true">
          {Array.from({ length: 5 }, (_, i) => (
            <Star key={i} className={`h-4 w-4 ${i < filled ? "fill-[#ee7d16] text-[#ee7d16]" : "text-gray-300"}`} />
          ))}
        </span>
        <span className="text-sm font-semibold text-gray-900">{messages.reviews.ratingOf(rating, review.rating_scale)}</span>
        <span className="text-sm text-gray-500">
          {messages.reviews.source}: {review.source_label}
        </span>
      </div>
      {review.title && <p className="mb-2 font-bold text-gray-900">{review.title}</p>}
      {review.body && <blockquote className="text-gray-700">{review.body}</blockquote>}
      <figcaption className="mt-auto pt-5 text-sm text-gray-600">
        {who && <p className="font-medium text-gray-800">{who}</p>}
        {review.reviewed_at && <time dateTime={review.reviewed_at}>{formatDate(review.reviewed_at, locale)}</time>}
        <p className="mt-2">
          <a
            href={review.source_url}
            rel="noopener noreferrer nofollow"
            className="font-semibold text-violet-700 underline-offset-2 hover:underline"
          >
            {messages.reviews.viewOriginal} ({review.source_label})
          </a>
        </p>
      </figcaption>
    </figure>
  );
}
