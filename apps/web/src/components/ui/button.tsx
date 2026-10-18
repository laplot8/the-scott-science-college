'use client';
import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { useClientReady } from './use-client-ready';
const variants = cva('button', {
  variants: {
    variant: {
      default: '',
      primary: '',
      secondary: 'button-secondary',
      outline: 'button-outline',
      text: 'button-text',
    },
    size: { sm: 'button-sm', md: '', lg: 'button-lg' },
  },
  defaultVariants: { variant: 'default' },
});
export function Button({
  className,
  variant,
  size,
  loading = false,
  nativeSubmit = false,
  asChild = false,
  disabled,
  onClick,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof variants> & {
    asChild?: boolean;
    loading?: boolean;
    nativeSubmit?: boolean;
  }) {
  const Component = asChild ? Slot : 'button';
  const ready = useClientReady();
  // Native submit defaults must never race the handler during hydration.
  // Anchors retain their server-rendered navigation without JavaScript.
  const blocked = disabled || loading || (!asChild && !nativeSubmit && !ready);
  return (
    <Component
      className={cn(variants({ variant, size, className }))}
      {...props}
      aria-busy={loading || undefined}
      aria-disabled={(asChild && blocked) || undefined}
      disabled={asChild ? undefined : blocked}
      onClick={(event) => {
        if (blocked) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
    />
  );
}
