import { ArrowUp } from 'lucide-react';

interface ScrollToTopButtonProps {
  label?: string;
  prominent?: boolean;
  className?: string;
}

export function ScrollToTopButton({
  label = 'Subir',
  prominent = false,
  className = 'mt-10',
}: ScrollToTopButtonProps) {
  const handleScrollTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className={`flex justify-center ${className}`}>
      <button
        type="button"
        onClick={handleScrollTop}
        aria-label="Subir al inicio de la página"
        className={
          prominent
            ? 'inline-flex min-h-[42px] items-center gap-2 rounded-md border border-obsidian/20 bg-alabaster px-5 py-2 text-xs font-semibold text-obsidian transition-colors hover:border-bronze hover:bg-bronze hover:text-white'
            : 'inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-marble-line bg-white px-4 py-1.5 text-xs font-medium text-stone-ink transition-colors hover:border-bronze hover:bg-bronze-soft hover:text-obsidian'
        }
      >
        <ArrowUp className="h-3.5 w-3.5 shrink-0" />
        <span>{label}</span>
      </button>
    </div>
  );
}
