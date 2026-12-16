import { Star } from 'lucide-react';

export function StarRating({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${value} de 3 estrellas`}>
      {[1, 2, 3].map((i) => (
        <Star
          key={i}
          style={{ width: size, height: size }}
          className={i <= value ? 'fill-[var(--ambar)] text-[var(--ambar)]' : 'text-muted-foreground/35'}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}
