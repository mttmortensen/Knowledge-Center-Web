/**
 * Workbench: the design system's components in one import.
 *
 *   import { Window, Button, Pill, useKeys } from '$lib/wb';
 *
 * These pieces know nothing about Logs, Seasons or the API; feature components in
 * $lib/components are built from them. Tokens live in $lib/styles/tokens.css.
 */
export { default as Window } from './Window.svelte';
export { default as Titlebar } from './Titlebar.svelte';
export { default as StatusBar } from './StatusBar.svelte';
export { default as FKeyFooter } from './FKeyFooter.svelte';
export { default as Button } from './Button.svelte';
export { default as Pill } from './Pill.svelte';
export { default as Row } from './Row.svelte';
export { default as Table } from './Table.svelte';
export { default as Select } from './Select.svelte';
export { default as Dropdown, type MenuItem } from './Dropdown.svelte';
export { default as Dialog } from './Dialog.svelte';
export { default as Toaster } from './Toaster.svelte';
export { default as Dot } from './Dot.svelte';
export { default as HeatCell } from './HeatCell.svelte';
export { default as SegmentedBar } from './SegmentedBar.svelte';
export { default as Dither } from './Dither.svelte';
export { default as KeyScope } from './KeyScope.svelte';
export { default as Desk } from './Desk.svelte';
export { default as Segmented } from './Segmented.svelte';
export { default as Asker } from './Asker.svelte';
export { default as Loading } from './Loading.svelte';
export { default as Digits } from './Digits.svelte';
export { default as Dissolve } from './Dissolve.svelte';
export { default as Boot } from './Boot.svelte';

export { toast } from './toast.svelte';
export { keys, useKeys, type KeyBinding } from './keys.svelte';
export { ask, type AskOptions } from './ask.svelte';
export { RowCursor } from './rowCursor.svelte';
export { reducedMotion, frames } from './motion';
