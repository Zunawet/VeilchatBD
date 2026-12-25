/**
 * Geometry measured from 🌷 Design frames (393 × 852). Values are Figma dp, 1:1.
 * Source of each block is the frame + layer name it was measured from (design/dump.py output).
 * Components must read sizes/offsets from here or from tokens — never inline numbers.
 */
export const metrics = {
  frame: { width: 393, height: 852, margin: 24 },
  /** "Button Md" — 42 round icon button */
  buttonMd: { size: 42, icon: 24 },
  /** "Button" large CTA (Get started) 345 × 60, r30 */
  buttonLg: { height: 60, radius: 30 },
  /** round 60 CTA (login arrow / intro Next) */
  buttonRound: { size: 60, icon: 36 },
  /** pill (Register) 112 × 53 */
  pill: { width: 112, height: 53, widthBack: 127, leadingGap: 10 },
  statusTop: 54,
  /** loading animations: spinner sizes, skeleton line sizes (row geometry comes from chats.row) */
  spinner: { sm: 18, md: 24, lg: 56, stroke: 2.5, arc: 0.72, labelGap: 10 },
  skeleton: {
    nameW: 132,
    previewW: 196,
    line: 12,
    lineRadius: 6,
    rows: 6,
    searchRows: 3,
    /** conversation placeholder: bubble widths (fraction of max bubble width), sides, heights */
    bubbles: [
      { w: 0.62, mine: false, h: 44 },
      { w: 0.4, mine: false, h: 44 },
      { w: 0.7, mine: true, h: 64 },
      { w: 0.5, mine: false, h: 44 },
      { w: 0.78, mine: false, h: 64 },
      { w: 0.46, mine: true, h: 44 },
      { w: 0.58, mine: true, h: 44 },
      { w: 0.66, mine: false, h: 44 },
    ],
    /** settings-list placeholder: 24 icon, label line, row 56 */
    settingRow: 56,
    settingIcon: 24,
    settingLabelW: 150,
    settingRows: 7,
    /** profile / info placeholder: name bar + info rows + buttons */
    titleW: 160,
    title: 20,
    infoRowW: 220,
    infoRows: 4,
    button: 56,
  },
  connection: { top: 12, height: 32, padX: 14, gap: 8 },
  loading: {
    /** Logo E-Chat 170 × 146.2 at y 251 */
    markTop: 251,
    markWidth: 170,
    markHeight: 146.2,
    /** start state opacity of mark (layer opacity 0.2) */
    ghostOpacity: 0.2,
    /** Loading_Done: full logo at y 65.2, chat-round 268.8 at y 291.6, version baseline block at y 789.8 */
    logoFullTop: 65.2,
    logoFullWidth: 235.2,
    logoFullHeight: 67.4,
    roundTop: 291.6,
    roundSize: 268.8,
    roundLeft: 62.6,
    versionBottom: 45,
    sloganTop: 390,
  },
  intro: {
    disc: { left: -123, top: -113, size: 640, stroke: 60 },
    imageTop: 120,
    imageHeight: 140,
    titleTop: 347.2 - 5.2,
    descGap: 12,
    ctaTop: 622,
    controlTop: 747,
    skipLeft: 38,
    /** active: 12 fill + 2 centred stroke → 14 outer; spacing 6 next to active, 8 between inactive */
    dot: { activeOuter: 14, inactive: 10, border: 2, activeMargin: 2, inactiveMargin: 4 },
    discCenter: { x: 197, y: 207 },
  },
  auth: {
    /** Login_Empty disc: 940 at (-329,-617), stroke 60; typing/filled y -688; OTP x -218 */
    disc: { size: 940, stroke: 60, left: -329, top: -617, topKeyboard: -688, leftOtp: -218, leftCenter: -273.5, topCenter: -614, flatFill: 221 },
    /** keyboard-up frames (Login _ Typing/Filled, Sign Up _ Mobile Phone Typing, User Information Typing): the header is a FLAT band — fill to y 221, stroke band to 281 */
    titleRowTop: 54,
    /** title glyphs start at x≈33 (frame margin 24 + 8 inset + side bearing) */
    titleInset: 8,
    /** extra left inset for the caption so long values (emails) stay inside the disc curve */
    captionInset: 40,
    /** line-box tops derived from glyph tops (design/boxpos.py) */
    subtitleTop: 131.3,
    captionGap: 8,
    /** hint line-box top: 409.4 (no keyboard) / 329.4 (keyboard up) */
    formTop: 409.4,
    formTopKeyboard: 329.4,
    hintToInput: 24,
    input: { height: 60, underline: 3, flagLeft: 4, flagWidth: 33, flagHeight: 24, chevronGap: 10, chevronStroke: 1, codeLeft: 82.6, numberLeft: 156.3, minCodeGap: 12 },
    rowGap: 24,
    checkbox: 24,
    checkboxLabelGap: 12,
    otp: { length: 6, cellGap: 12, cellHeight: 60, timerIcon: 20, timerGap: 9, resendGap: 18, errorTop: 13 },
    /**
     * Sign Up _ User Information "Your Name" field: 60 tall, 3px underline x 24–368, icon glyph at
     * x 34, text at x 77 (24 regular, placeholder @0.3). Email / password fields reuse it (not in Figma).
     */
    field: { iconLeft: 5, icon: 30, eyeIcon: 24, textLeft: 53, gap: 12, eye: 44, hintTop: 6 },
    /** placeholder avatar 140 at (127, 131); edit Button Md 42 centred (254.5, 143.5); glyph head 42 @ y159, body 64×38 @ y222 */
    avatar: { size: 140, left: 127, top: 131, ring: 2, edit: 42, editLeft: 233.5, editTop: 122.5, editIcon: 20, head: 42, headTop: 28, body: { width: 64, height: 38, top: 91 } },
    /** User Information: field top 410 (keyboard up: 332, disc flattens to the keyboard position), arrow 24 below the underline */
    infoFieldTop: 410,
    infoFieldTopKeyboard: 332,
    /** Login / Sign Up input row is y 457–517 (keyboard: 377); the email field sits one field + gap above, so the
     *  password field and the arrow row land exactly on the Figma input / button rows */
    emailTop: 385,
    emailTopKeyboard: 305,
    /** email/password forms (not in Figma): fields start where the Login hint line sits */
    divider: { gap: 24, line: 1, labelPad: 12 },
    social: { height: 56, icon: 22, labelGap: 12, border: 1 },
    linkTop: 16,
  },
  /** Add Function / Add Friend (+ Searching) */
  /** "new messages" jump pill (not in Figma): sits above the composer while scrolled up */
  newMessages: { bottom: 12, height: 36, padX: 14, gap: 6, icon: 16, threshold: 80 },
  /** typing indicator dots (not in Figma — Figma shows no typing state) */
  typingDots: { size: 5, gap: 3, textGap: 6 },
  /** Country picker sheet — no Figma frame; built from Add Friend field + row specs */
  countryPicker: { sheetTop: 120, grabber: { width: 40, height: 4, top: 8 }, titleTop: 24, searchTop: 16, rowHeight: 56, flagFont: 22, listBottom: 24 },
  addFriend: {
    /** Title_40: back button + title row 54–96 → centre 75 (chats logo row centre is 72.5) */
    titleCenter: 75,
    field: { top: 142, height: 56, radius: 8, border: 1, padX: 16, chevron: 12, chevronGap: 10, codeGap: 18, numberGap: 15 },
    listTop: 222,
    rowHeight: 42,
    rowGap: 24,
    addButton: 36,
    illustration: { left: 53.7, top: 309.3 },
  },
  chats: {
    /** empty list (no Figma frame): Card Search art @0.7 + CTA */
    /** empty list: a compact illustration ABOVE the copy (it used to sit behind it, clipped by the header) */
    empty: { art: 128, artGap: 20, top: 56, textGap: 8, ctaGap: 32, linkGap: 16, linkPad: 8 },
    /** BG band 393×110 (#135CAF) + overlay with 50 bottom-right radius */
    band: 110,
    bandCornerRadius: 50,
    /** white lip under the band: x 308–377, bottom y 122 (12 below band), r 24 */
    bandLip: { right: 16, width: 69, hidden: 20, peek: 12, radius: 24, shadowRoom: 16, opacity: 0.5 },
    /** header row vertical centre at y 72.5 */
    headerCenter: 72.5,
    logo: { width: 92.44, height: 26.48 },
    searchLeft: 293,
    plusLeft: 341,
    listTop: 142,
    /** open state: 36 round white@20% close button at (333, 54.5), Shadow-3 */
    closeSm: 36,
    plusBox: 20,
    closeSmLeft: 333,
    search: { top: 51, height: 43, padX: 24, closeSize: 42, gap: 12 },
    popup: { top: 102, left: 40, width: 329, pad: 16, item: 56, itemRadius: 6, iconGap: 16 },
    row: {
      height: 42,
      gap: 24,
      avatar: 42,
      textLeft: 58,
      /** preview line-box top relative to row top (glyph top 171 → line top 168.4) */
      previewTop: 26.4,
      /** stamp line-box top (glyph 144.4 → line 141.8) */
      stampTop: -0.2,
      stampDateGap: 8,
      badgeHeight: 18,
      badgeMinWidth: 16,
      badgeRadius: 4,
      badgePadX: 3.5,
      previewRight: 60,
    },
  },
  /** Navbar_18: 393×100 r12, active "Shape" 76×70 r12 centred in 4 equal columns; icon top +10, label gap 8 */
  navbar: { height: 100, radius: 12, padTop: 10, itemWidth: 76, itemHeight: 70, itemRadius: 12, icon: 24, iconTop: 8, labelGap: 11 },
  conversation: {
    headerTop: 54,
    /** 1.4.2: one compact header row (back · avatar · name/status · call buttons) instead of Title_112 + Header_3 */
    contactTop: 54,
    /** "Chat Container": y178–740, 1px top/bottom chatLine, wrapper ends 56 above container bottom */
    containerTop: 112,
    containerBottom: 740,
    listPadBottom: 56,
    lineWidth: 1,
    contactTextLeft: 83,
    contactGap: 12,
    /** group header: name at x 92 after the 55-wide avatar stack */
    groupTextGap: 13,
    nameGap: 8,
    bubble: { maxWidth: 305, radius: 16, padX: 16, padY: 12, metaGap: 8, gap: 8, groupGap: 16, tick: 14, tickDim: 0.55, tickGap: 8 },
    /** "Chat Box": y756 h56; plus 42 + 12 gap; input r8 padX16; 2-line padY 9.25; send 42 */
    /** Groups _ Conversation: incoming bubbles indent to x 56; first of a run gets a 22 avatar + 12/regular name row (21 tall) */
    group: { indent: 56, avatar: 22, nameGap: 11, row: 21 },
    composer: { top: 16, height: 56, radius: 8, padX: 16, padY2: 9.25, gap: 12, maxLines: 5, bottom: 40 },
    /** PopUp_4: 336×208 at (16, 540), r12, Shadow-Dark; 3×2 grid of 42 gradient icons, pitch 104 × 92 */
    attachment: { left: 16, top: 540, width: 336, height: 208, firstCenterX: 64, firstTop: 24, pitchX: 104, pitchY: 92, icon: 42, labelGap: 12 },
  },

  /* ---------------- Profile / More / Security / Groups / Help (frames measured with design/rows.py) ---------------- */
  /** Title_112 page header (Invite Friends, Security, Help Center, Term of Service…): 42 buttons at y 54, title centred */
  /** titleNudge: Roboto 22 line box renders 1px above the Figma glyph (measured on 7 page frames) */
  page: { headerTop: 54, contentGap: 32, bottomPad: 40, footerBottom: 41, titleNudge: 1 },
  /** More_9 / Security_9 rows: 30 tall, 16 apart, icon 20 at x 24, label 16/semiBold at x 60, divider 1 with 16 above/below */
  settings: {
    tabTop: 40,
    row: 30,
    gap: 16,
    icon: 24,
    labelGap: 12,
    chevron: 24,
    /** row with switch + chevron (Hide Chat History): switch ends 25 before the chevron box */
    switchChevronGap: 25,
    /** Language dropdown 98 × 30 (x 270–368), 1px neutral-100 border, r6 */
    dropdown: { width: 98, height: 30, padX: 12, gap: 6, icon: 16 },
    divider: 1,
  },
  /** Term of Service_2 / Privacy Policy: 16/regular body from 14 under the header, blank line between paragraphs */
  /** Figma: first glyph y 115, 16px between paragraphs; headings (not in Figma) sit 4 above their body */
  textPage: { top: 17, paraGap: 16, headingGap: 4 },
  /** toggle 50 × 22 (x 319–369), knob 14, inset 4; on = Gradient Light Blue */
  switch: { width: 50, height: 22, knob: 14, pad: 4 },
  /** initials on large avatars scale with the circle (16/42 on the 42 avatar) */
  avatarInitials: 0.38,
  avatarInitialsLh: 1.2,
  /** Profile_8: avatar 160 at y 142 (32 under the band) + edit 36 at its top-right; name 24/semiBold; rows pitch 37 */
  profile: {
    avatarTop: 32,
    avatar: 160,
    edit: 36,
    editIcon: 20,
    nameGap: 33,
    rowsGap: 31,
    row: 21,
    rowGap: 16,
    copy: 20,
    keyGap: 8,
    buttonsGap: 16,
    button: { height: 56, gap: 16, icon: 24, iconGap: 16 },
    labelGap: 10,
  },
  /** Profile _ Edit / Add members sheets: r22 top, grabber 61×4 at +10, title centre +43 */
  sheet: {
    grabber: { width: 61, height: 4, top: 10 },
    /** sheet top → title line top (title glyph 41 below the sheet edge) */
    titleTop: 33,
    /** title line (Poppins 16 / 24) → first field label (Profile _ Edit) */
    titleToFirst: 14,
    /** title line → search field (Add members to group) */
    titleToSearch: 15,
    /** field label line box: Figma pitch 96 = 17 + 8 + 56 box + 15 */
    labelLine: 17,
    labelToField: 8,
    sectionGap: 15,
    buttonsTop: 38,
    /** gender dropdown menu offset under its field */
    menuGap: 4,
    buttons: { height: 60, gap: 25 },
    bottom: 40,
    /** Add members: search field 56 at +72, rows from +144 */
    listGap: 16,
    check: 24,
    /** member rows: name glyph top → phone glyph top = 26 (Add members, Added Members) */
    /** member name ink starts at x 83 → Roboto side-bearing ≈1, so the text box starts at 82 */
    memberTextLeft: 82,
    memberTextGap: 7,
    /** text block sits 1 below the row centre (paddingTop 2 in a centred column) */
    memberTextNudge: 2,
    /** search icon → placeholder (placeholder glyph at x 76) */
    searchGap: 19,
    /** Add members buttons sit 2 higher than Profile _ Edit's */
    membersBottomExtra: 2,
  },
  /** Invite Friends_2: 4 × 2 tiles 40 at x 46 + 53·n, rows y 282 / 336 (r8) */
  invite: { top: 282, tile: 60, gapX: 20, gapY: 24, left: 46 },
  /** Groups_7 rows: stack of three 42 avatars (2px ring, 6 apart) → text at x 103 */
  groups: { stack: 42, ring: 2, step: 6.5, textLeft: 79, rowGap: 24 },
  /** Add Function _ Create Group / Added Members */
  /** Add Function _ Create Group: label 31 under the band, field 56, Members label 22 below, add row 56 (+10), members from 24 below (42 rows, 24 apart), CTA 46 from the bottom */
  createGroup: { labelTop: 31, membersGap: 22, addTop: 10, addRow: 56, addIcon: 24, addGap: 12, listGap: 24, remove: 24, ctaBottom: 46 },
  /** About App_2: logo mark 152 at y 112, "E-Chat" 40/semiBold, version */
  /** About App_2: mark 169×147 at y 139, title glyph y 387 (40/semiBold), version y 446 (18/medium), CTA 60 at y 679, footer 12/regular lines */
  about: { markTop: 139, mark: { width: 169, height: 147 }, titleGap: 95, versionGap: 15.5, ctaBottom: 113, footerTop: 27, footerBottom: 23 },
  /** Help Center_4: search 56 at y 96, chips 30 high at y 166, FAQ rows */
  /** Help Center_4: search 56 (16 under the header), chips 36 (r6, 9 apart, 17 below), FAQ 16/semiBold rows 58 apart, FABs 42 */
  /** Help Center_4: chips 36 tall (16/regular, ✓ 16 + 8), questions 16/semiBold on a 24 line, 58 pitch */
  help: { searchGap: 16, chipsGap: 16, chip: 36, chipPadX: 13, chipGap: 9, checkIcon: 16, checkGap: 10, qLine: 24, listGap: 32, rowGap: 34, chevron: 24, chevronGap: 16, fab: 42, fabGap: 13, fabBottom: 46, sheetTop: 56 },
  /** Setting PIN Security _ Done card: 328 wide at y 205, title 13 in, art 152×126, spinner 56 */
  success: { width: 328, padTop: 13, padX: 24, padBottom: 24, close: 24, art: { width: 152, height: 126 }, artGap: 24, textGap: 12, spinnerGap: 24, spinner: 56, autoCloseMs: 2200 },
  /** PIN Security: 4 cells (underline), Skip / Continue pills at the bottom */
  /** Setting PIN Security: subtitle 32 under the header, 4 cells 68 wide / 24 apart (bottom y 239), pills 46 from the bottom */
  pin: { length: 4, cellsTop: 29, cellGap: 24, footerBottom: 46, maxAttempts: 5, lockoutMs: 30000 },
  /** Chats _ User / Group Information: back + call buttons, avatar 105 at y 112 */
  /** Chats _ User / Group Information: avatar 160 32 under the header, name 24/semiBold, meta 18/regular, See all members 58 (gradient, r12), divider 32 below, rows 22 below the divider */
  info: { avatarTop: 32, avatar: 160, nameGap: 23, metaGap: 13, buttonTop: 32, button: 58, buttonPadX: 16, dividerGap: 32, rowsGap: 20, swatch: 24, pen: 20, penGap: 8 },

  /* ---------------- modern chat features (not in Figma — Figma radii / type scale / 8-pt spacing) ---------------- */
  /** date separator: 12/medium pill, 24 tall, padX 12, 16 above, 8 below (the first bubble's own gap follows) */
  datePill: { height: 24, padX: 12, top: 16, bottom: 0 },
  /** reply quote in a bubble / above the composer: 3-wide bar, r8, pad 8 / 12 */
  quote: { bar: 3, radius: 8, padX: 10, padY: 6, gap: 8, lines: 2 },
  /** swipe-to-reply: drag past `trigger` (px) to reply; the hint disc fades in from `hintFrom`; drag is capped at `max` */
  swipeReply: { trigger: 56, hintFrom: 16, max: 80, activate: 12, failY: 14, hint: 28, hintIcon: 16 },
  /** long-press menu: PopUp-style card (r12, Shadow-Dark), 48 rows, icon 24 */
  messageMenu: { width: 220, row: 48, padX: 16, icon: 24, gap: 12, padY: 8, margin: 16, longPress: 350 },
  /** chat-row swipe actions: 56 × row-height rounded tiles (r12), icon 24, 8 apart, 16 from the frame edge */
  rowActions: { width: 56, gap: 8, edge: 16, icon: 24, activate: 12, tapGuardMs: 350 },
  /** composer reply bar: sits 8 above the Chat Box */
  replyBar: { gap: 8, close: 24 },
} as const;
