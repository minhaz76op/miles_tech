import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-xl border border-transparent bg-clip-padding text-sm font-bold whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "border-[#DC2626] bg-[#DC2626] text-white hover:border-[#B91C1C] hover:bg-[#B91C1C] dark:border-[#E8262B] dark:bg-[#E8262B] dark:hover:bg-[#DC2626]",
        outline:
          "border-[#E2E8F0] bg-white text-[#09090B] hover:border-[#CBD5E1] hover:bg-[#F8FAFC] dark:border-white/12 dark:bg-[#0E0E12] dark:text-white dark:hover:border-white/25 dark:hover:bg-[#141419]",
        secondary:
          "border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] hover:border-[#CBD5E1] hover:bg-[#F1F5F9] dark:border-white/10 dark:bg-[#141419] dark:text-white dark:hover:border-white/20 dark:hover:bg-[#1E1E26]",
        ghost:
          "border-transparent bg-transparent text-[#475569] hover:bg-[#F1F5F9] hover:text-[#09090B] dark:text-zinc-300 dark:hover:bg-white/[0.06] dark:hover:text-white",
        pill:
          "rounded-full border-[#E2E8F0] bg-[#F8FAFC] text-[#09090B] hover:border-[#CBD5E1] hover:bg-[#F1F5F9] dark:border-white/10 dark:bg-[#0E0E12] dark:text-zinc-200 dark:hover:border-white/25 dark:hover:bg-[#141419]",
        destructive:
          "border-[#DC2626]/40 bg-[#FEF2F2] text-[#DC2626] hover:bg-[#DC2626] hover:text-white dark:border-[#DC2626]/50 dark:bg-[#DC2626]/14 dark:text-[#FCA5A5] dark:hover:bg-[#DC2626] dark:hover:text-white",
        link: "text-[#DC2626] underline-offset-4 hover:underline dark:text-[#E8262B]",
      },
      size: {
        default:
          "h-9 gap-1.5 px-3.5 text-sm has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5",
        xs: "h-7 gap-1 rounded-lg px-2.5 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-8 gap-1.5 rounded-xl px-3 text-xs in-data-[slot=button-group]:rounded-xl has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-11 gap-2 rounded-xl px-5 text-sm has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        icon: "size-9",
        "icon-xs":
          "size-7 rounded-lg in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm":
          "size-8 rounded-xl in-data-[slot=button-group]:rounded-xl",
        "icon-lg": "size-10 rounded-xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
