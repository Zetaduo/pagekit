// Stub for @astryxdesign/core/*: the design system is app coupling to be removed (roadmap §2);
// typed loosely so the spike measures compatibility with Puck, not with Astryx.
/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyComponent = (props: any) => any;
const C: AnyComponent = () => null;
// Components with typed callbacks (otherwise callers' params become implicit any).
export const DropdownMenuCheckboxItem = (_p: { value: boolean; onChange: (v: boolean) => void } & Record<string, any>): null => null;
export const SegmentedControl = (_p: { value: string; onChange: (v: string) => void } & Record<string, any>): null => null;
export const useResizable = (..._args: any[]): any => ({});
export {
  C as Button, C as Card, C as Center, C as Divider, C as HStack, C as VStack, C as Layout, C as LayoutHeader,
  C as LayoutContent, C as LayoutFooter, C as LayoutPanel, C as Icon, C as IconButton, C as ResizeHandle,
  C as Section, C as Text, C as TextInput, C as Toolbar, C as SegmentedControlItem,
  C as DropdownMenu, C as DropdownMenuDivider, C as DropdownMenuItem, C as DropdownMenuSubMenu,
};
