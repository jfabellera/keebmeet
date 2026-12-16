import logoUrl from '@/assets/keebmeet-logo.svg';
import { cn } from '@/lib/utils';

/**
 * The KeebMeet "KM" mark. Rendered as a CSS mask over the SVG so it uses the
 * brand brown in light mode and the brand cream in dark mode.
 */
export const KeebMeetLogo = ({ className }: { className?: string }) => (
  <span
    aria-hidden
    className={cn(
      'inline-block aspect-[1472/1264] shrink-0 bg-[#72472F] dark:bg-[#F2E1C7]',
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
