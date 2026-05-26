import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-lg font-medium ring-offset-background transition-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 touch-target",
  {
    variants: {
      variant: {
        default: "gradient-primary text-primary-foreground shadow-primary-glow hover:opacity-90 active:scale-[0.97]",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90 active:scale-[0.97]",
        outline: "border-2 border-primary/20 bg-card text-foreground hover:bg-accent hover:text-accent-foreground active:scale-[0.97]",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80 active:scale-[0.97]",
        ghost: "hover:bg-accent hover:text-accent-foreground active:scale-[0.97]",
        link: "text-primary underline-offset-4 hover:underline",
        control: "bg-card text-foreground card-shadow hover:card-shadow-hover border border-border active:scale-[0.95]",
        success: "bg-success text-success-foreground hover:bg-success/90 active:scale-[0.97]",
        warning: "bg-warning text-warning-foreground hover:bg-warning/90 active:scale-[0.97]",
      },
      size: {
        default: "h-12 px-6 text-elder-base",
        sm: "h-10 rounded-md px-4 text-elder-sm",
        lg: "h-14 rounded-xl px-8 text-elder-lg",
        xl: "h-16 rounded-xl px-10 text-elder-xl",
        icon: "h-12 w-12 rounded-xl",
        "icon-lg": "h-16 w-16 rounded-2xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }