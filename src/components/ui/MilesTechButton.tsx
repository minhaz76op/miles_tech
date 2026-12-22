import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from 'cn';
import { Button } from './button';

interface MilesTechButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outlined' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  fullWidth?: boolean;
  pill?: boolean;
}

/**
 * Miles TECH Button built directly on shadcn/ui <Button> with strict
 * White Light / Black Dark / Precision Crimson polarity.
 */
export const MilesTechButton: React.FC<MilesTechButtonProps> = ({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  fullWidth = false,
  pill = false,
  disabled,
  className = '',
  children,
  ...props
}) => {
  const shadcnVariant =
    variant === 'primary'
      ? 'default'
      : variant === 'secondary'
        ? 'secondary'
        : variant === 'outlined'
          ? 'outline'
          : 'ghost';

  const sizeClass =
    size === 'sm'
      ? 'h-auto min-h-[38px] px-3.5 text-xs'
      : size === 'lg'
        ? 'h-auto min-h-[52px] px-6 text-base'
        : 'h-auto min-h-[46px] px-5 text-sm';

  const variantOverride =
    variant === 'primary'
      ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white border border-[#DC2626]'
      : variant === 'secondary'
        ? 'bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#09090B] border border-[#E2E8F0] dark:bg-[#141419] dark:hover:bg-[#1E1E26] dark:text-white dark:border-white/10'
        : variant === 'outlined'
          ? 'bg-white hover:bg-[#F8FAFC] text-[#09090B] border border-[#E2E8F0] dark:bg-transparent dark:hover:bg-[#141419] dark:text-zinc-100 dark:border-white/12'
          : 'bg-transparent hover:bg-[#F1F5F9] text-[#DC2626] border border-transparent dark:hover:bg-white/[0.06] dark:text-[#E8262B]';

  return (
    <Button
      type={props.type ?? 'button'}
      variant={shadcnVariant}
      disabled={disabled || isLoading}
      className={cn(
        'cursor-pointer gap-2 font-bold active:scale-[0.98]',
        pill ? 'rounded-full' : 'rounded-xl',
        sizeClass,
        variantOverride,
        fullWidth && 'w-full min-w-0 shrink',
        className
      )}
      {...props}
    >
      {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </Button>
  );
};
