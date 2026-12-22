import React from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from 'cn';
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { MT_SPRING_SMOOTH } from '../motion/MotionPrimitives';
import { Button } from './button';

interface GlassModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  variant?: 'sheet' | 'dialog';
  wide?: boolean;
  extraWide?: boolean;
  darkSurface?: boolean;
  headerAction?: React.ReactNode;
  subHeader?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Accessible Modal & Bottom Sheet built on shadcn/ui Dialog (@base-ui/react/dialog)
 * + Framer Motion spring choreography with strict White (Light) / Black (Dark) polarity.
 */
export const GlassModal: React.FC<GlassModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  variant = 'sheet',
  wide = false,
  extraWide = false,
  darkSurface = false,
  headerAction,
  subHeader,
  footer,
  children,
}) => {
  const widthClass =
    variant === 'sheet'
      ? extraWide
        ? 'w-full sm:max-w-[940px]'
        : wide
          ? 'w-full sm:max-w-[780px]'
          : 'w-full sm:max-w-[540px]'
      : 'w-[min(92vw,420px)]';

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop
          data-slot="dialog-overlay"
          className="fixed inset-0 z-50 bg-[#09090B]/40 backdrop-blur-sm transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 dark:bg-black/72"
        />
        <DialogPrimitive.Popup
          data-slot="dialog-content"
          className={cn(
            'fixed z-50 flex outline-none',
            variant === 'sheet'
              ? 'inset-x-0 bottom-0 justify-center md:inset-0 md:items-center md:p-4'
              : 'inset-0 items-center justify-center p-4'
          )}
        >
          <motion.div
            initial={
              variant === 'sheet'
                ? { opacity: 0, y: 24, scale: 0.985 }
                : { opacity: 0, scale: 0.94, y: 8 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={MT_SPRING_SMOOTH}
            className={cn(
              'relative overflow-hidden border',
              widthClass,
              darkSurface
                ? 'border-white/10 bg-[#08080A] text-white shadow-[0_28px_72px_rgba(0,0,0,0.82)]'
                : 'border-[#E2E8F0] bg-white text-[#09090B] shadow-[0_24px_60px_rgba(15,23,42,0.14)] dark:border-white/10 dark:bg-[#08080A] dark:text-white dark:shadow-[0_28px_72px_rgba(0,0,0,0.82)]',
              variant === 'sheet'
                ? 'rounded-t-[28px] md:rounded-3xl'
                : 'rounded-3xl'
            )}
          >
            <div className="relative flex max-h-[90dvh] flex-col">
              {variant === 'sheet' && (
                <div className="flex justify-center pt-3 pb-1 md:hidden">
                  <div
                    className={cn(
                      'h-1 w-11 rounded-full',
                      darkSurface
                        ? 'bg-white/25'
                        : 'bg-[#CBD5E1] dark:bg-white/25'
                    )}
                  />
                </div>
              )}

              {(title || headerAction) && (
                <div
                  className={cn(
                    'flex items-start justify-between gap-3 border-b px-5 pt-4 pb-3.5 sm:px-6',
                    darkSurface
                      ? 'border-white/10 bg-[#08080A]'
                      : 'border-[#E2E8F0] bg-white dark:border-white/10 dark:bg-[#08080A]'
                  )}
                >
                  <div className="min-w-0">
                    {title && (
                      <DialogPrimitive.Title
                        className={cn(
                          'text-lg font-extrabold tracking-tight',
                          darkSurface
                            ? 'text-white'
                            : 'text-[#09090B] dark:text-white'
                        )}
                      >
                        {title}
                      </DialogPrimitive.Title>
                    )}
                    {subtitle && (
                      <DialogPrimitive.Description
                        className={cn(
                          'mt-0.5 text-xs',
                          darkSurface
                            ? 'text-zinc-400'
                            : 'text-[#475569] dark:text-zinc-400'
                        )}
                      >
                        {subtitle}
                      </DialogPrimitive.Description>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {headerAction}
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={onClose}
                      aria-label="Close"
                      className={cn(
                        'h-9 w-9 cursor-pointer rounded-full',
                        darkSurface
                          ? 'border-white/10 bg-[#141419] text-zinc-400 hover:border-white/25 hover:bg-[#1E1E26] hover:text-white'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1] hover:bg-[#F1F5F9] hover:text-[#09090B] dark:border-white/10 dark:bg-[#141419] dark:text-zinc-400 dark:hover:border-white/25 dark:hover:text-white'
                      )}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}

              {subHeader && (
                <div
                  className={cn(
                    'border-b px-5 py-2.5 sm:px-6',
                    darkSurface
                      ? 'border-white/10 bg-[#08080A]'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] dark:border-white/10 dark:bg-[#08080A]'
                  )}
                >
                  {subHeader}
                </div>
              )}

              <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
                {children}
              </div>

              {footer && (
                <div
                  className={cn(
                    'border-t px-5 py-3.5 backdrop-blur-xl safe-bottom sm:px-6',
                    darkSurface
                      ? 'border-white/10 bg-[#08080A]/95'
                      : 'border-[#E2E8F0] bg-white/95 dark:border-white/10 dark:bg-[#08080A]/95'
                  )}
                >
                  {footer}
                </div>
              )}
            </div>
          </motion.div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

/**
 * Custom Vibrant Crimson Radio Indicator mirroring LiquidGlassRadioButton.
 */
export const LiquidGlassRadio: React.FC<{ selected: boolean }> = ({
  selected,
}) => (
  <span
    aria-hidden="true"
    className={`relative flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
      selected ? 'border-[#DC2626]' : 'border-[var(--on-surface-variant)]/40'
    }`}
  >
    <span
      className={`h-2.5 w-2.5 rounded-full bg-[#DC2626] transition-transform duration-200 ${
        selected ? 'scale-100' : 'scale-0'
      }`}
    />
  </span>
);
