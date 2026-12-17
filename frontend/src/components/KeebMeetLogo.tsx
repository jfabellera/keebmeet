import logoUrl from '@/assets/keebmeet-logo.png';
import { cn } from '@/lib/utils';

/**
 * The KeebMeet "KM" mark. Rendered as a CSS mask over the PNG so it takes the
 * theme's primary color, which matches the logo in light and dark mode.
 */
export const KeebMeetLogo = ({ className }: { className?: string }) => (
  <span
    aria-hidden
    className={cn(
      'bg-primary inline-block aspect-[366/314] shrink-0',
      className
    )}
    style={{
      maskImage: `url("${logoUrl}")`,
      maskSize: 'contain',
      maskRepeat: 'no-repeat',
      maskPosition: 'center',
    }}
  />
);
