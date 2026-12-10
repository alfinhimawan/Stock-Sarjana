import { useCallback, useEffect, useRef } from 'react';
import { SidebarContent } from './SidebarContent';

/**
 * Navigation drawer berbasis <dialog> top-layer + CSS scroll-snap swipe gesture
 * dengan IntersectionObserver dan fallback untuk scroll-driven backdrop fade.
 */
export function MobileNavDrawer({
  drawerRef,
  openButtonRef,
  hasBeenVisibleRef,
  user,
  onLogout,
  onOpenChange,
}) {
  const scrollerRef = useRef(null);
  const sheetRef = useRef(null);
  const closeTimerRef = useRef(null);

  const finalizeClose = useCallback(() => {
    const dialog = drawerRef.current;
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (hasBeenVisibleRef) {
      hasBeenVisibleRef.current = false;
    }
    if (dialog && dialog.open) {
      dialog.close();
    }
    onOpenChange?.(false);
  }, [drawerRef, hasBeenVisibleRef, onOpenChange]);

  const closeDrawer = useCallback(() => {
    const scroller = scrollerRef.current;
    const dialog = drawerRef.current;
    if (!dialog || !dialog.open) return;

    if (hasBeenVisibleRef) {
      hasBeenVisibleRef.current = true;
    }

    if (!scroller) {
      finalizeClose();
      return;
    }

    scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });

    // Pengaman bila scroll snap / reduced motion menyelesaikan animasi secara instan
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      finalizeClose();
    }, 380);
  }, [drawerRef, finalizeClose, hasBeenVisibleRef]);

  useEffect(() => {
    const dialog = drawerRef.current;
    const scroller = scrollerRef.current;
    const sheet = sheetRef.current;
    if (!dialog || !scroller || !sheet) return undefined;

    const visibleThreshold = Math.min(0.05, 1 / Math.max(window.innerWidth, 320));

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (!entry || !dialog.open) return;

        if (entry.intersectionRatio >= 0.9) {
          if (hasBeenVisibleRef) {
            hasBeenVisibleRef.current = true;
          }
          onOpenChange?.(true);
        } else if (
          entry.intersectionRatio < visibleThreshold &&
          (!hasBeenVisibleRef || hasBeenVisibleRef.current)
        ) {
          finalizeClose();
        }
      },
      { root: dialog, threshold: [visibleThreshold, 0.9] }
    );
    observer.observe(sheet);

    let onScrollFallback;
    if (typeof CSS === 'undefined' || !CSS.supports('animation-timeline: scroll()')) {
      onScrollFallback = () => {
        const width = sheet.offsetWidth || 1;
        const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / width));
        dialog.style.setProperty('--drawer-backdrop', String(ratio));
      };
      scroller.addEventListener('scroll', onScrollFallback, { passive: true });
    }

    const handleCancel = (event) => {
      if (event.cancelable) {
        event.preventDefault();
        closeDrawer();
      } else {
        finalizeClose();
      }
    };

    const handleBackdropClick = (event) => {
      if (!sheet.contains(event.target)) {
        closeDrawer();
      }
    };

    const handleClose = () => {
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      if (hasBeenVisibleRef) {
        hasBeenVisibleRef.current = false;
      }
      onOpenChange?.(false);
      openButtonRef?.current?.focus?.();
    };

    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('click', handleBackdropClick);
    dialog.addEventListener('close', handleClose);

    return () => {
      observer.disconnect();
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
      }
      if (onScrollFallback) {
        scroller.removeEventListener('scroll', onScrollFallback);
      }
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('click', handleBackdropClick);
      dialog.removeEventListener('close', handleClose);
    };
  }, [closeDrawer, drawerRef, finalizeClose, hasBeenVisibleRef, onOpenChange, openButtonRef]);

  return (
    <dialog
      ref={drawerRef}
      id="mobile-nav-drawer"
      aria-label="Menu navigasi StokSarjana"
      className="nav-drawer lg:hidden"
    >
      <div ref={scrollerRef} className="nav-drawer-scroller">
        <nav ref={sheetRef} aria-label="Navigasi utama" className="nav-drawer-sheet">
          <SidebarContent
            user={user}
            showCloseButton
            onClose={closeDrawer}
            onNavigate={closeDrawer}
            onLogout={() => {
              closeDrawer();
              onLogout();
            }}
          />
        </nav>
      </div>
    </dialog>
  );
}
