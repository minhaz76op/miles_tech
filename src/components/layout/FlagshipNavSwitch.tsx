import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';
import { ShieldCheck } from 'lucide-react';
import { formatNumberLocalized } from '../../utils/priceFormatter';
import {
  MT_SPRING_HOVER,
  MT_SPRING_SWITCH,
} from '../motion/MotionPrimitives';
import { Badge } from '../ui/badge';

export interface NavSwitchItem {
  path: string;
  label: string;
  icon: LucideIcon;
  badge: number;
}

interface FlagshipNavSwitchProps {
  items: NavSwitchItem[];
  activePath: string;
  isAdminRoute: boolean;
  showAdminNav: boolean;
  isBangla: boolean;
  cartBadgeText: string;
  cartBadgeBounce: boolean;
}

/**
 * Precision Hardware-Style Navigation Switch Pill Bar with Live Cursor Hover Tracking.
 * - Gliding hover backdrop (`layoutId="mt-nav-hover-plate"`) tracks cursor/pointer movement
 *   across nav pills with snappy damped spring physics (`stiffness: 450, damping: 34, mass: 0.7`).
 * - Active route pill (`layoutId="mt-nav-active-pill"`) stays crisp crimson (`#DC2626` / `#E8262B`)
 *   and is never overridden by hover state.
 * - Subtle micro-lift (`y: -1, scale: 1.02`) on hover and tactile press (`scale: 0.96`) on tap,
 *   with full `prefers-reduced-motion` support.
 */
export const FlagshipNavSwitch: React.FC<FlagshipNavSwitchProps> = ({
  items,
  activePath,
  isAdminRoute,
  showAdminNav,
  isBangla,
  cartBadgeText,
  cartBadgeBounce,
}) => {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const switchTransition = prefersReducedMotion
    ? { duration: 0.12 }
    : MT_SPRING_SWITCH;

  const hoverTransition = prefersReducedMotion
    ? { duration: 0.1 }
    : MT_SPRING_HOVER;

  return (
    <LayoutGroup id="mt-primary-nav-switch">
      <nav
        aria-label="Primary Desktop Navigation"
        onMouseLeave={() => setHoveredKey(null)}
        onPointerLeave={() => setHoveredKey(null)}
        className="relative flex items-center gap-0.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] p-1 shadow-[inset_0_1px_2px_rgba(15,23,42,0.05)] dark:border-white/12 dark:bg-[#08080A] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
      >
        {items.map((tab) => {
          const active = activePath === tab.path;
          const hovered = hoveredKey === tab.path && !active;
          const Icon = tab.icon;
          const isCart = tab.path === '/cart';

          return (
            <Link
              key={tab.path}
              to={tab.path}
              aria-current={active ? 'page' : undefined}
              onMouseEnter={() => setHoveredKey(tab.path)}
              onPointerEnter={() => setHoveredKey(tab.path)}
              onFocus={() => setHoveredKey(tab.path)}
              onBlur={() => setHoveredKey((prev) => (prev === tab.path ? null : prev))}
              className="group relative flex h-9 items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]/45"
            >
              {/* Live Cursor-Tracking Monochrome Hover Pill (Never overrides active crimson pill) */}
              <AnimatePresence>
                {hovered && (
                  <motion.span
                    key="hover-plate"
                    layoutId="mt-nav-hover-plate"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={hoverTransition}
                    className="pointer-events-none absolute inset-0 rounded-full border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06)] dark:border-white/12 dark:bg-[#141419]"
                  />
                )}
              </AnimatePresence>

              {/* Precision Gliding Crimson Active Switch Capsule */}
              {active && (
                <motion.span
                  layoutId="mt-nav-active-pill"
                  transition={switchTransition}
                  className="pointer-events-none absolute inset-0 rounded-full border border-[#B91C1C] bg-[#DC2626] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_1px_2px_rgba(9,9,11,0.12)] dark:border-[#E8262B] dark:bg-[#E8262B]"
                />
              )}

              {/* Tactile Micro-Lift & Press Content */}
              <motion.span
                whileHover={
                  prefersReducedMotion ? undefined : { y: -1, scale: 1.02 }
                }
                whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                transition={hoverTransition}
                className={`relative z-10 flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold tracking-[-0.01em] transition-colors duration-150 lg:px-3.5 ${
                  active
                    ? 'text-white'
                    : 'text-[#475569] group-hover:text-[#09090B] dark:text-zinc-400 dark:group-hover:text-white'
                }`}
              >
                <Icon
                  className="h-[15px] w-[15px] shrink-0 transition-transform duration-150 group-hover:scale-[1.06]"
                  strokeWidth={active ? 2.3 : 1.9}
                />
                <span className="hidden lg:inline">{tab.label}</span>
                {tab.badge > 0 ? (
                  <Badge
                    className={`font-mono-tech ml-0.5 h-4 min-w-[17px] rounded-full px-1 text-xs font-extrabold leading-none ${
                      active
                        ? 'bg-white text-[#DC2626]'
                        : isCart
                          ? 'bg-[#DC2626] text-white'
                          : 'border border-[#E2E8F0] bg-white text-[#09090B] dark:border-white/15 dark:bg-[#141419] dark:text-white'
                    } ${isCart && cartBadgeBounce ? 'animate-badge-bounce' : ''}`}
                  >
                    {isCart
                      ? cartBadgeText
                      : formatNumberLocalized(tab.badge, isBangla)}
                  </Badge>
                ) : null}
              </motion.span>
            </Link>
          );
        })}

        {/* Strict Admin-Only Switch Item (`milestechofficial@gmail.com`) */}
        {showAdminNav && (
          <Link
            to="/admin"
            aria-current={isAdminRoute ? 'page' : undefined}
            onMouseEnter={() => setHoveredKey('/admin')}
            onPointerEnter={() => setHoveredKey('/admin')}
            onFocus={() => setHoveredKey('/admin')}
            onBlur={() => setHoveredKey((prev) => (prev === '/admin' ? null : prev))}
            className="group relative flex h-9 items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]/45"
          >
            <AnimatePresence>
              {hoveredKey === '/admin' && !isAdminRoute && (
                <motion.span
                  key="hover-plate-admin"
                  layoutId="mt-nav-hover-plate"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={hoverTransition}
                  className="pointer-events-none absolute inset-0 rounded-full border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06)] dark:border-white/12 dark:bg-[#141419]"
                />
              )}
            </AnimatePresence>

            {isAdminRoute && (
              <motion.span
                layoutId="mt-nav-active-pill"
                transition={switchTransition}
                className="pointer-events-none absolute inset-0 rounded-full border border-[#B91C1C] bg-[#DC2626] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_1px_2px_rgba(9,9,11,0.12)] dark:border-[#E8262B] dark:bg-[#E8262B]"
              />
            )}

            <motion.span
              whileHover={
                prefersReducedMotion ? undefined : { y: -1, scale: 1.02 }
              }
              whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
              transition={hoverTransition}
              className={`relative z-10 flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold tracking-[-0.01em] transition-colors duration-150 lg:px-3.5 ${
                isAdminRoute
                  ? 'text-white'
                  : 'text-[#B91C1C] group-hover:text-[#DC2626] dark:text-zinc-200 dark:group-hover:text-white'
              }`}
            >
              <ShieldCheck
                className="h-[15px] w-[15px] shrink-0 transition-transform duration-150 group-hover:scale-[1.06]"
                strokeWidth={isAdminRoute ? 2.3 : 2}
              />
              <span className="hidden xl:inline">
                {isBangla ? 'অ্যাডমিন' : 'Admin'}
              </span>
            </motion.span>
          </Link>
        )}
      </nav>
    </LayoutGroup>
  );
};
