'use client'

import * as PopoverPrimitive from '@radix-ui/react-popover'
import * as MenuPrimitive from '@radix-ui/react-dropdown-menu'
import type { ComponentProps } from 'react'

export const Popover = PopoverPrimitive.Root
export const PopoverTrigger = PopoverPrimitive.Trigger
export const DropdownMenu = MenuPrimitive.Root
export const DropdownMenuTrigger = MenuPrimitive.Trigger
export const DropdownMenuItem = MenuPrimitive.Item

export function PopoverContent(props: ComponentProps<typeof PopoverPrimitive.Content>) {
  return <PopoverPrimitive.Portal>
    <PopoverPrimitive.Content align="start" sideOffset={8} collisionPadding={12} {...props} />
  </PopoverPrimitive.Portal>
}

export function DropdownMenuContent(props: ComponentProps<typeof MenuPrimitive.Content>) {
  return <MenuPrimitive.Portal>
    <MenuPrimitive.Content align="end" sideOffset={4} collisionPadding={12} {...props} />
  </MenuPrimitive.Portal>
}
