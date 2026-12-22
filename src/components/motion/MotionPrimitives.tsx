import React from 'react';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  type Transition,
  type Variants,
} from 'framer-motion';

/**
 * Miles TECH Motion Physics System (Framer Motion + shadcn/ui).
 * Damped springs & crisp quintic ease-out curves — tactile, responsive, never sluggish or bouncy.
 */
export const MT_EASE_OUT = [0.22, 1, 0.36, 1] as const;

export const MT_SPRING_SWITCH: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 32,
  mass: 0.75,
};

export const MT_SPRING_HOVER: Transition = {
  type: 'spring',
  stiffness: 450,
  damping: 34,
  mass: 0.7,
};

export const MT_SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 35,
  mass: 0.78,
};

export const MT_SPRING_SMOOTH: Transition = {
  type: 'spring',
  stiffness: 320,
  damping: 32,
  mass: 0.88,
};

export const MT_STAGGER_CONTAINER: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.02,
    },
  },
};

export const MT_STAGGER_ITEM: Variants = {
  hidden: { opacity: 0, y: 12, scale: 0.985 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.28,
      ease: MT_EASE_OUT,
    },
  },
};

/**
 * Global Framer Motion root respecting `prefers-reduced-motion: reduce`.
 */
export const MotionRoot: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <MotionConfig
    reducedMotion="user"
    transition={{ duration: 0.24, ease: MT_EASE_OUT }}
  >
    {children}
  </MotionConfig>
);

/**
 * Smooth height + opacity disclosure for collapsible sections (Bangla fields, variant SKU/photo,
 * search keywords, spec preset packs) without abrupt layout snapping.
 */
export const AnimatedCollapse: React.FC<{
  open: boolean;
  children: React.ReactNode;
  className?: string;
}> = ({ open, children, className = '' }) => (
  <AnimatePresence initial={false}>
    {open && (
      <motion.div
        key="collapse-body"
        initial={{ height: 0, opacity: 0 }}
        animate={{
          height: 'auto',
          opacity: 1,
          transition: {
            height: { duration: 0.24, ease: MT_EASE_OUT },
            opacity: { duration: 0.18, delay: 0.04 },
          },
        }}
        exit={{
          height: 0,
          opacity: 0,
          transition: {
            height: { duration: 0.2, ease: MT_EASE_OUT },
            opacity: { duration: 0.14 },
          },
        }}
        className={`overflow-hidden ${className}`}
      >
        {children}
      </motion.div>
    )}
  </AnimatePresence>
);

/**
 * Subtle route stage entrance so navigating between Storefront, Cart, Wishlist,
 * Profile, Product Details, and Admin feels fluid and native.
 */
export const RouteStage: React.FC<{
  routeKey: string;
  children: React.ReactNode;
}> = ({ routeKey, children }) => (
  <motion.div
    key={routeKey}
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.22, ease: MT_EASE_OUT }}
    className="w-full"
  >
    {children}
  </motion.div>
);
