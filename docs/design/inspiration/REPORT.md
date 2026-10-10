# PageKit editor design research (Oct 10, 2026)

Sources browsed: Dribbble "page-builder-editor" and "website-builder-ui" searches, Behance "page builder ui" search.
Pinterest search returned "Pinterest - Forbidden" in the browser; skipped per instructions (no sign-in attempted).
Images are the original full-size uploads from each shot (converted to PNG, pixels unchanged). Hex values marked (read) are visible in the UI; (est.) are sampled from pixels and approximate.
Frame widths are % of the screenshot width, measured on the image.

## Shots

01-website-builder-editor-experience.png (2400x1800)
- "Website Builder — Editor Experience", by D&D Associates (Dribbble)
- https://dribbble.com/shots/27594889-Website-Builder-Editor-Experience
- Dark editor in a browser frame. Three columns of roughly 25% / 50% / 25%. Left: page tree (Header / Template / Footer) with collapsible rows, blue "Add Section" links and hover trash/eye icons. Center: live page preview. Right: "Custom your theme" with the hint "Select a section or block in the side bar".
- Top bar about 48px with a dark-grey body. Icon-only device switch (desktop/tablet/mobile) plus Undo / Redo / Preview. Publish is a blue primary button.
- Fields: W/H device inputs; font select (Helvetica Neue); weight select; size input with letter-spacing % pair; B/I/U/strike toggle row; colour swatches with hex fields (#D2A678 text, #24170F text) (read); padding box diagram with top/bottom/left/right values.
- Pure black/near-black surfaces (#0A0A0A to #1B1A17 (est.)), warm tan accent. Corners about 4-6px. Icons are thin line icons.

02-page-editor-input-field-properties.png (2880x1976)
- "Page Editor — Input Field Properties", by Salomon Onyegbulem (Dribbble)
- https://dribbble.com/shots/27768596-Page-Editor-Input-Field-Properties
- Light properties panel about 18% of frame width. Header with breadcrumb and "You have unsaved changes" message. Insert | Properties underline tabs (black 2px underline on the active tab). Section header row with an icon, a bold label and grey helper text.
- Field controls: stacked label above input; input height about 32px, grey 1px border, about 4px corners. Checkbox row (Required checked in filled black, Read Only empty) side by side. Helper text in grey with an underlined "what's this?" link.
- Palette: canvas #F7F9FA, panel #FFFFFF, dividers #CCD1D6 to #E4E8ED (est.), placeholder grey #74787C (est.). Primary button is black (Save Draft).

03-page-editor-component-properties-variants.png (2880x1760)
- "Page Editor — Component Properties Variants", by Salomon Onyegbulem (Dribbble)
- https://dribbble.com/shots/27771052-Page-Editor-Component-Properties-Variants
- Three panel variants side by side (Checkboxes, Input Field, Image), each about 20% of frame width. Shows how one panel model changes per component type.
- Controls: checkbox group, a Required/Read Only pair, a native-style dropdown with a chevron (Field Type), a file Upload button, a URL input, an "Open in new window" checkbox, and CSS Classes input with helper text "Separate multiples with spaces".
- Same neutral palette as 02.

04-page-editor-image-container-controls.png (2880x1760)
- "Page Editor — Image and Container Controls", by Salomon Onyegbulem (Dribbble)
- https://dribbble.com/shots/27771051-Page-Editor-Image-and-Container-Controls
- Image panel (thumbnail preview, Replace Image button, filename and size meta line, Alt text, CSS Classes) beside a Container panel. Container panel is about 20% of frame width.
- Best position control in the set: Position as two numeric inputs (icon ↔ 960, icon ↕ 700) joined by a link/lock toggle with a tooltip "Lock aspect ratio". Then a checkbox ("Hide content outside container") and a Background Color swatch + hex input (placeholder "#dsdsdsd").

05-page-editor-drag-and-drop-placement.png (2880x1976)
- "Page Editor — Drag and Drop Placement", by Salomon Onyegbulem (Dribbble)
- https://dribbble.com/shots/27771053-Page-Editor-Drag-and-Drop-Placement
- Left Insert panel about 20% of frame width, with a vertical list of element types. Each row is a full-width grey button (about 32px tall, 4px corners) with a thin line icon and label: Container, Form, Image, Static text, Grid, Input Field, Dropdown, Radio Button, Checkboxes, Number, Email Address, Date Picker, Hyperlink.
- Canvas uses a dashed-outline drop zone "Drag and Drop something here to start". A drag ghost shows the item, and a drop indicator highlights valid targets with a callout.

06-page-editor-theme-settings.png (2880x1976)
- "Page Editor — Theme Settings", by Salomon Onyegbulem (Dribbble)
- https://dribbble.com/shots/27771055-Page-Editor-Theme-Settings
- Modal over the editor (dimmed backdrop). Title plus X close. General | Advanced tabs with an underline. Sections: Stylesheet (Upload css button plus "No file selected", sample CSS download link), External css (URL) input with a focus ring, Google Font select with chevron. Footer: outline "Reset Defaults" on the left, outline "Cancel" and black primary "Save Changes" on the right.
- Good template for an advanced theme/design-token escape hatch.

07-page-editor-save-publish-controls.png (2880x1976)
- "Page Editor — Save and Publish Controls", by Salomon Onyegbulem (Dribbble)
- https://dribbble.com/shots/27768598-Page-Editor-Save-and-Publish-Controls
- Top bar: breadcrumb "Payments / … / Payment Status", amber "You have unsaved changes" status text, a ⋯ overflow, outline Preview, black primary "Save Draft" with a gear icon. A popover anchored to the Save button offers radio options ("Save Draft" / "Publish") plus a share preview link field with a Copy button.
- Left Insert panel about 20% of frame width. Canvas is light grey with a dashed drop zone.

08-page-editor-properties-panel-guidance.png (2880x1760)
- "Page Editor — Properties Panel Guidance", by Salomon Onyegbulem (Dribbble)
- https://dribbble.com/shots/27768600-Page-Editor-Properties-Panel-Guidance
- Annotated spec-style shot: a context switcher (Insert / Properties), quick info under the panel title, a "Quick info" callout explaining the Required / Read Only pair, and a "Helpful microcopy" callout by the helper text.
- Use it as a checklist for the panel: heading, description, field, helper text, microcopy. Two panels at about 20% of frame width each.

09-content-blocks-panel-drag-drop.png (2400x1800)
- "Content Blocks Panel — Drag & Drop Builder UI, Saas Web App", by Diana Larussa (Dribbble)
- https://dribbble.com/shots/27314472-Content-Blocks-Panel-Drag-Drop-Builder-UI-Saas-Web-App
- Light grey (#F5F6F5 (est.)) panel with white rounded cards (about 12px radius, 1px #E5E5E5-ish border (est.)). Each block row: six-dot drag grip, monospace label (Headline, Image, Video, Social links, Form), and a filled orange icon on the right. Active/drag state is an orange outline with a slight rotation (#F05000 (est.)).
- Monospace labels plus orange filled icons give a distinctive block-library feel.

10-siteliyo-no-code-editor-sidebar.png (3200x2400)
- "Siteliyo | No-Code Website Editor UI - Sidebar Design", by Chatto (Cagatayhan) for Beew Studio (Dribbble)
- https://dribbble.com/shots/25944493-Siteliyo-No-Code-Website-Editor-UI-Sidebar-Design
- Isometric view of sidebar cards (Border, Buttons, Components, Media, Visibility, Opacity). Clean white cards with generous padding and about 12-14px corners.
- Best control set in the batch: a colour row with a rounded swatch and hex (646BF0 as shown) plus a "Solid" style select and "100 %" value; a 4-way Border width grid with a centre link toggle and "PX" suffix inputs; an opacity slider with a thin track and filled indigo progress and a round thumb.
- Accent #646BF0 (read) on white and light lavender-grey tints.

11-spark-ai-visual-website-builder.png (4800x3600)
- "Spark ⎻ AI Visual Website Builder", by Panggih for Callour Studio (Dribbble)
- https://dribbble.com/shots/27258025-Spark-AI-Visual-Website-Builder
- Dark Framer-like right inspector on a monitor mockup. Collapsible sections with ▲ chevrons and a "+" at the right: States, Size, Layout, Visibility, Typography.
- Controls: a Default dropdown plus an orange toggle (Animate State Transitions); Width Wrap / Fill selects; Direction Horizontal / Vertical segmented control (active filled); Spacing Packed / Spaced segmented control; Gap value with a 3x3 alignment grid; Mobile/Tablet Yes dropdowns; Typography Alexandria select with a white colour swatch and #FFFFFF hex.
- Floating AI popover with an orange Generate button and quick chips (Minimal / Warm / Bold, Translate, Shorten). Floating bottom toolbar with an orange AI button.
- Palette: near-black #111211 / #040504, panels #252321 / #363733, warm greys #5A5850 (est.), orange accent (est.).

12-behance-buildora-no-code-website-builder.png (1400x1050)
- "No-Code Website Builder UI/UX & Web Design", by DIGIMARIX TechnoLabs (Behance)
- https://www.behance.net/gallery/254170951/No-Code-Website-Builder-UIUX-Web-Design
- Same project is also on Dribbble as "Buildora: No-Code Website Builder UI/UX & Web Design" (https://dribbble.com/shots/27641421-Buildora-No-Code-Website-Builder-UI-UX-Web-Design).
- Mostly a landing-page hero on a laptop, but the editor preview is useful: a dark workspace with a left icon rail, and a right inspector with ELEMENT / LAYOUT / TYPOGRAPHY / SPACING sections.
- Segmented controls: Flex / Grid and Block / Auto (active tile filled light steel blue). Typography: font select (Manrope), size 64px, weight 800, colour hex #111318 (read). Spacing: Pad and Gap pairs. Dark surfaces #08121A / #101820 / #232C31 (est.), accent #85A4B8 (est.).

## Recommendation for the PageKit editor

Palette (light default, dark mode from the same tokens)
- Surfaces: app canvas surround #F4F6F8; panels #FFFFFF; subtle/hover #F2F5F7; sunken/disabled #E9EDF1.
- Borders: dividers #D8DDE3; input borders #B9C1CA; focus ring = accent 2px.
- Text: primary #161B22; secondary (labels) #4A5563; tertiary (helper/placeholder) #8A94A1.
- Accent (selection, focus, active drop zone, toggles): #646BF0 (from Siteliyo), soft tint #EEF0FE for the drop highlight.
- Primary action: near-black #111318 (Save Draft / Save Changes; matches the black buttons in 02, 06, 07 and the #111318 text swatch in 12). Use the accent for selection, not for primary buttons.
- Warning (unsaved changes): amber, about #C2661F. Use red and green only for validation.
- Dark mode: canvas #0A0A0A, panel #141414, raised #1B1A17, border #2A2A28, text #F1E2D4 (warm cream, from 01), accent lifted to about #8B92FF.

Type scale (Inter-like grotesk for UI; JetBrains Mono for numeric and hex fields, like the mono labels in 09 and the hex fields in 10)
- 11 / 16 regular: helper text, meta
- 12 / 16 medium: field labels; section headers in uppercase with 0.04em tracking (as in 12)
- 13 / 18 regular: input text, block labels
- 13 / 18 medium: tabs and segmented labels
- 14 / 20 semibold: panel titles
- 16 / 24 semibold: modal titles
- 20 / 28 semibold: screen titles

Spacing (4px base): 4, 8, 12, 16, 20, 24, 32.
- Panel padding 16px; section gap 16px; label to input 6px; field row gap 12px.
- Input height 32px (dense default), 36px for touch/settings.
- Top toolbar 48px; panel tab bar 40px; segmented control 28px.

Radius
- xs 4px: chips, dense inputs, Insert rows (as in 02, 05)
- sm 6px: buttons, inputs
- md 8px: segmented control, popovers
- lg 12px: block cards, theme cards (as in 09, 10)
- xl 16px: modals (as in 06)
- full: toggles and pills

Layout (desktop, 1440 px reference)
- Top toolbar 48px: left breadcrumb and save status ("unsaved changes"); centre viewport segmented control (desktop / tablet / mobile icons) with a W x H readout (as in 01); right: Undo / Redo, Preview (outline), Save Draft (black primary), Publish (accent).
- Left panel about 260px (collapsible to a 56px icon rail). Tabs: Insert | Layers. Insert rows are single-column, 36px tall, with a line icon, label and grip on hover. Layers is a collapsible tree with eye and trash on hover (from 01).
- Canvas flexible, min about 640px. Neutral surround with a device frame, dashed drop zones, and a size label. Target 55-60% of frame width.
- Right panel about 296px (about 20% of frame in 02, 03, 04, 07). Tabs: Properties | Theme. Empty state: "Select a section or block" (from 01). Collapsible sections with 1px dividers: Layout, Typography, Colour, Spacing, Visibility.
- Theme / design-token editor: a Theme tab in the right panel with colour tokens as swatch + hex, font select + weight select, size + letter-spacing pair (01, 12). Use the modal from 06 for CSS upload and Google Fonts.

Field controls to standardize
- Text input: 32px, 1px #B9C1CA border, 6px radius, 13px text.
- Checkbox: 16px, filled black when on, white check.
- Segmented control: active = filled, inactive = ghost (Flex/Grid, Packed/Spaced, Horizontal/Vertical).
- Select: full width with chevron (03, 12).
- Number with unit suffix (PX, %, px) and a link toggle for paired values (04, 10).
- Spacing box: four corner inputs around a centre preview, with a link toggle (08, 10, 01, 12).
- Colour: 16-20px rounded swatch + mono hex field (10, 01, 04, 12).
- Slider: 4px track, accent fill, round thumb (10).
- Toggle: pill; accent when on (11).
- Tabs: 2px underline on the active tab (02, 06, 07).
- Icons: 16px outline, 1.5px stroke (05, 07); filled accent icons only for block-type identity (09); 6-dot grip for drag handles.
- Diversity note: 7 of the 12 shots come from one designer's series (02-08), so cross-check the palette against 01, 09, 10, 11 and 12.
