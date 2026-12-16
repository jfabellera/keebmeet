import { KeebMeetLogo } from '@/components/KeebMeetLogo';
import { AttendeeSearchInput } from '@/components/shared/AttendeeSearchInput';
import QrScanner from '@/components/shared/QrScanner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { useDisclosure } from '@/hooks/useDisclosure';
import { type TicketInfo } from '@keebmeet/shared';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FiAlertCircle, FiCheckCircle } from 'react-icons/fi';
import { MdQrCodeScanner } from 'react-icons/md';
import { Navigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useMeetupLiveUpdates } from '../hooks/useMeetupLiveUpdates';
import { useGetMeetupQuery } from '../store/meetupSlice';
import {
  useCheckInAttendeeMutation,
  useGetMeetupAttendeesQuery,
} from '../store/organizerSlice';
import { exitKioskMode, useKioskConfig } from '../util/kioskMode';

const EXIT_COMBO = ['BracketLeft', 'BracketRight', 'Backslash'];
const STATUS_RESET_MS = 6000;
// Barcode scanners type the whole code in a quick burst; anything that lingers
// longer is a partial/garbage read that would block future scans.
const DEVICE_INPUT_IDLE_RESET_MS = 2000;

type KioskStatus =
  | { kind: 'success' | 'already'; name: string }
  | { kind: 'unrecognized' | 'error' };

const KioskCheckInPage = (): ReactNode => {
  const kioskConfig = useKioskConfig();
  const { meetupId } = useParams();
  const { data: meetup } = useGetMeetupQuery(kioskConfig?.meetup ?? '', {
    skip: kioskConfig == null,
  });
  const { data: attendees } = useGetMeetupAttendeesQuery(
    { meetup_id: meetup?.id ?? '' },
    { skip: meetup == null }
  );
  const [checkInAttendee, { isLoading: isCheckingIn }] =
    useCheckInAttendeeMutation();

  useMeetupLiveUpdates(meetup);

  const [status, setStatus] = useState<KioskStatus | null>(null);
  const [deviceBuffer, setDeviceBuffer] = useState<string>('');
  const [manualSearch, setManualSearch] = useState<string>('');
  const deviceInputRef = useRef<HTMLInputElement>(null);
  const {
    isOpen: isManualOpen,
    onOpen: onManualOpen,
    onClose: onManualClose,
  } = useDisclosure();

  useEffect(() => {
    const held = new Set<string>();

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (!EXIT_COMBO.includes(event.code)) return;
      held.add(event.code);
      if (EXIT_COMBO.every((code) => held.has(code))) {
        held.clear();
        exitKioskMode();
        toast.info('Kiosk mode exited');
      }
    };
    const handleKeyUp = (event: KeyboardEvent): void => {
      held.delete(event.code);
    };
    // Keyups can be missed while the window is unfocused.
    const handleBlur = (): void => {
      held.clear();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  // Barcode scanners emit keystrokes, so keep the hidden input focused to
  // receive them.
  useEffect(() => {
    if (kioskConfig?.scanner !== 'device' || isManualOpen) return;

    const focusInput = (): void => {
      deviceInputRef.current?.focus();
    };

    focusInput();
    document.addEventListener('keydown', focusInput);
    return () => {
      document.removeEventListener('keydown', focusInput);
    };
  }, [kioskConfig?.scanner, isManualOpen]);

  useEffect(() => {
    if (status == null) return;
    const timer = setTimeout(() => {
      setStatus(null);
    }, STATUS_RESET_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [status]);

  useEffect(() => {
    if (deviceBuffer === '') return;
    const timer = setTimeout(() => {
      setDeviceBuffer('');
    }, DEVICE_INPUT_IDLE_RESET_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [deviceBuffer]);

  const findAttendee = (value: string): TicketInfo | undefined =>
    attendees?.find((attendee) => attendee.qr_code_value === value);

  const isEligible = (attendee: TicketInfo): boolean =>
    attendee.payment_status !== 'refunded' &&
    attendee.payment_status !== 'pending';

  const processAttendee = (attendee: TicketInfo): void => {
    if (attendee.is_checked_in) {
      setStatus({
        kind: 'already',
        name: attendee.ticket_holder_display_name,
      });
      return;
    }

    void (async () => {
      const result = await checkInAttendee(attendee.id);
      setStatus(
        'error' in result
          ? { kind: 'error' }
          : { kind: 'success', name: attendee.ticket_holder_display_name }
      );
    })();
  };

  const handleScan = (raw: string): void => {
    const value = raw.trim();
    if (value === '' || isCheckingIn) return;

    const attendee = findAttendee(value);
    if (attendee == null || !isEligible(attendee)) {
      setStatus({ kind: 'unrecognized' });
      return;
    }

    processAttendee(attendee);
  };

  const handleDeviceInput = (value: string): void => {
    if (findAttendee(value.trim()) != null) {
      handleScan(value);
      setDeviceBuffer('');
    } else {
      setDeviceBuffer(value);
    }
  };

  const closeManualDialog = (): void => {
    onManualClose();
    setManualSearch('');
  };

  const eligibleAttendees = (attendees ?? []).filter(isEligible);

  if (kioskConfig != null && meetupId !== kioskConfig.meetup) {
    return (
      <Navigate to={`/meetup/${kioskConfig.meetup}/manage/checkin`} replace />
    );
  }

  const renderStatus = (): ReactNode => {
    if (isCheckingIn) {
      return <Spinner className="size-12" />;
    }

    switch (status?.kind) {
      case 'success':
        return (
          <>
            <FiCheckCircle className="size-16 text-green-600" />
            <p className="text-3xl font-semibold">Welcome, {status.name}!</p>
            <p className="text-muted-foreground">You&apos;re checked in.</p>
          </>
        );
      case 'already':
        return (
          <>
            <FiAlertCircle className="size-16 text-amber-500" />
            <p className="text-3xl font-semibold">
              {status.name}, you&apos;re already checked in
            </p>
            <p className="text-muted-foreground">
              Please see an organizer if this doesn&apos;t look right.
            </p>
          </>
        );
      case 'unrecognized':
        return (
          <>
            <FiAlertCircle className="text-destructive size-16" />
            <p className="text-3xl font-semibold">Ticket not recognized</p>
            <p className="text-muted-foreground">Please see an organizer.</p>
          </>
        );
      case 'error':
        return (
          <>
            <FiAlertCircle className="text-destructive size-16" />
            <p className="text-3xl font-semibold">Something went wrong</p>
            <p className="text-muted-foreground">
              Please try again or see an organizer.
            </p>
          </>
        );
      default:
        return (
          <p className="text-muted-foreground text-xl">
            {kioskConfig?.scanner === 'device'
              ? 'Scan your ticket to check in.'
              : 'Hold your ticket up to the camera to check in.'}
          </p>
        );
    }
  };

  return (
    <div className="bg-muted flex h-svh flex-col overflow-hidden">
      <div className="mx-auto flex min-h-0 w-full max-w-2xl grow flex-col items-center justify-center gap-6 p-6 text-center">
        <div className="flex shrink-0 flex-col gap-1">
          <h1 className="line-clamp-2 text-7xl font-bold">{meetup?.name}</h1>
          <h2 className="text-muted-foreground text-4xl">Self check-in</h2>
        </div>

        <div className="flex h-48 shrink-0 flex-col items-center justify-center gap-3">
          {renderStatus()}
        </div>

        {kioskConfig?.scanner === 'device' ? (
          <>
            <MdQrCodeScanner className="text-muted-foreground size-24 animate-pulse" />
            <input
              ref={deviceInputRef}
              className="sr-only"
              value={deviceBuffer}
              aria-label="Ticket code"
              onChange={(e) => {
                handleDeviceInput(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleScan(deviceBuffer);
                  setDeviceBuffer('');
                }
              }}
            />
          </>
        ) : (
          // The scanner is square, so capping its width by the viewport height
          // keeps the whole page from ever scrolling.
          <div className="w-full max-w-[min(26rem,40svh)]">
            <QrScanner onScan={handleScan} />
          </div>
        )}

        {kioskConfig?.allowNameEntry ? (
          <Button
            variant="link"
            className="text-muted-foreground"
            onClick={onManualOpen}
          >
            Not working? Check in manually
          </Button>
        ) : null}
      </div>
      <footer className="text-primary flex shrink-0 items-center justify-center gap-1.5 pb-6 text-xl font-bold tracking-tight">
        <KeebMeetLogo className="h-[0.7em]" />
        KeebMeet
      </footer>

      <Dialog
        open={isManualOpen}
        onOpenChange={(open) => {
          if (!open) closeManualDialog();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manual check-in</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <AttendeeSearchInput
              autoFocus
              attendees={eligibleAttendees}
              value={manualSearch}
              placeholder="Start typing your display name…"
              disabled={isCheckingIn}
              onChange={setManualSearch}
              onSelect={(attendee) => {
                closeManualDialog();
                processAttendee(attendee);
              }}
            />
            <p className="text-muted-foreground text-sm">
              Can&apos;t find your name? Please see an organizer.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default KioskCheckInPage;
