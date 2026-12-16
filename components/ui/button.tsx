import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 text-sm font-semibold tracking-tight transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-45 cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-[#0A0A0A] text-white hover:bg-[#222222]',
        accent: 'bg-[#E10600] text-white hover:bg-[#C20500]',
        blue: 'bg-[#1F4FD8] text-white hover:bg-[#193FB3]',
        outline: 'border border-[#0A0A0A] bg-white text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white',
        subtle: 'bg-[#F5F5F5] text-[#0A0A0A] hover:bg-[#EAEAEA]',
        ghost: 'text-[#0A0A0A] hover:bg-[#F5F5F5]',
        link: 'text-[#0A0A0A] underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-11 px-6 py-2.5 rounded-xs',
        sm: 'h-9 px-4 text-xs rounded-xs',
        lg: 'h-13 px-8 text-sm uppercase tracking-wider rounded-xs',
        icon: 'h-10 w-10 rounded-xs',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
