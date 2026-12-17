import logoUrl from '@/assets/keebmeet-logo.png';
import { cn } from '@/lib/utils';

/**
 * The KeebMeet "KM" mark. Rendered as a CSS mask over the PNG so it uses the
 * darker red-orange in light mode and the brighter one in dark mode.
 */
export const KeebMeetLogo = ({ className }: { className?: string }) => (
  <span
    aria-hidden
    className={cn(
      'inline-block aspect-[366/314] shrink-0 bg-[#C0361B] dark:bg-[#E35336]',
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
