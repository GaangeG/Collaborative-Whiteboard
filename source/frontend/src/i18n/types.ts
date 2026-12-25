export type Locale = 'tr' | 'en';

export interface LocaleOption {
  code: Locale;
  shortLabel: string;
  nativeName: string;
  dateLocale: string;
}

export const SUPPORTED_LOCALES: LocaleOption[] = [
  {
    code: 'tr',
    shortLabel: 'TR',
    nativeName: 'Türkçe',
    dateLocale: 'tr-TR',
  },
  {
    code: 'en',
    shortLabel: 'EN',
    nativeName: 'English',
    dateLocale: 'en-US',
  },
];

export interface TranslationDictionary {
  meta: {
    title: string;
    description: string;
  };
  common: {
    guest: string;
    user: string;
    yes: string;
    cancel: string;
    close: string;
    transparent: string;
    noFillTransparent: string;
    customColor: string;
    languageLabel: string;
    selectLanguage: string;
  };
  header: {
    boardsButton: string;
    boardsTooltip: string;
    newBoardTooltip: string;
    newBoardDefaultTitle: string;
    boardTitleTooltip: string;
    save: string;
    saving: string;
    saved: string;
    saveTooltip: string;
    activeUsersTooltip: string;
    activeUserStatus: string;
    inviteButton: string;
    inviteTooltip: string;
    logoutTooltip: string;
    loginButton: string;
    inviteToastPrefix: string;
    inviteToastAction: string;
    viewOnlyBadge: string;
    viewOnlyTooltip: string;
    chatTooltip: string;
    followUserTooltip: (username: string) => string;
    stopFollowingTooltip: (username: string) => string;
    youLabel: string;
    followingBanner: (username: string) => string;
    stopFollowingButton: string;
  };
  auth: {
    continueAsGuestTooltip: string;
    loginTitle: string;
    registerTitle: string;
    loginSubtitle: string;
    registerSubtitle: string;
    loginTab: string;
    registerTab: string;
    forceLoginButton: string;
    usernameLabel: string;
    usernamePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    identifierLabel: string;
    identifierPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    submitting: string;
    loginSubmit: string;
    registerSubmit: string;
    continueAsGuestButton: string;
    loginFailed: string;
    registerFailed: string;
  };
  boards: {
    title: string;
    subtitleSuffix: string;
    savedBoardsCount: (count: number) => string;
    saveActiveBoard: string;
    saving: string;
    saveActiveBoardTooltip: (boardTitle: string) => string;
    newBoardPlaceholder: string;
    newBoardButton: string;
    opening: string;
    newBoardNumberedTitle: (num: number) => string;
    tabAll: (count: number) => string;
    tabMine: (count: number) => string;
    tabShared: (count: number) => string;
    searchPlaceholder: string;
    sortUpdated: string;
    sortTitle: string;
    sortElements: string;
    duplicateTooltip: string;
    duplicating: string;
    loading: string;
    emptySearch: string;
    emptyList: string;
    emptyHint: string;
    badgeOpen: string;
    elementCount: (count: number) => string;
    confirmLeave: string;
    confirmDelete: string;
    statusActive: string;
    actionOpen: string;
    leaveTooltip: string;
    deleteTooltip: string;
    untitledBoard: string;
    sharedBoardFallback: string;
    defaultProjectBoard: string;
    userBoardTitle: (username: string) => string;
  };
  share: {
    modalTitle: (boardTitle: string) => string;
    subtitle: string;
    inviteSectionLabel: string;
    invitePlaceholder: string;
    inviteButton: string;
    sending: string;
    suggestedLabel: string;
    inviteEmailTooltip: (email: string) => string;
    copyLink: string;
    copied: string;
    inviteCodeLabel: string;
    copyCode: string;
    accessSectionLabel: string;
    onlineCount: (count: number) => string;
    boardOwnerFallback: string;
    boardManager: string;
    roleOwner: string;
    roleEditor: string;
    roleViewer: string;
    roleUpdated: string;
    roleUpdateFailed: string;
    viewOnlyNotice: string;
    removeAccessTooltip: string;
    joinSectionLabel: string;
    joinPlaceholder: string;
    joinButton: string;
    joining: string;
    joinFailed: string;
  };
  background: {
    buttonLabel: string;
    buttonTooltip: string;
    studioThemes: string;
    guidePattern: string;
    bgColor: string;
    patternColor: string;
    themes: {
      studioLight: string;
      pureWhite: string;
      warmPaper: string;
      sage: string;
      architecturalDark: string;
      midnightNavy: string;
    };
    patterns: {
      plain: string;
      grid: string;
      dots: string;
      lines: string;
    };
  };
  toolbar: {
    selectTooltip: string;
    stickyTooltip: string;
    textTooltip: string;
    imageTooltip: string;
    commentTooltip: string;
    laserTooltip: string;
    templatesTooltip: string;
    drawingToolsTooltip: string;
    shapesTooltip: string;
    penTools: {
      pen: string;
      marker: string;
      highlighter: string;
      eraser: string;
    };
    eraserSize: string;
    strokeWidth: string;
    inkColor: string;
    pickCustomColor: string;
    basicShapesTitle: string;
    specialShapesTitle: string;
    connectorsTitle: string;
    lineWidthTitle: string;
    strokeColorTitle: string;
    pickCustomStrokeColor: string;
    fillColorTitle: string;
    pickCustomFillColor: string;
    shapes: {
      rectangle: string;
      rounded_rectangle: string;
      circle: string;
      triangle: string;
      right_triangle: string;
      rhombus: string;
      parallelogram: string;
      trapezoid: string;
      pentagon: string;
      hexagon: string;
      octagon: string;
      star: string;
      heart: string;
      cross: string;
      speech_bubble: string;
      arrow_block: string;
      line: string;
      lineShort: string;
      arrow: string;
      arrowShort: string;
      arrow_double: string;
      arrowDoubleShort: string;
    };
    undoTooltip: string;
    redoTooltip: string;
    confirmClearQuestion: string;
    clearBoardTooltip: string;
    syncActiveTooltip: string;
    syncWaitingTooltip: string;
    itemUnit: string;
  };
  contextMenu: {
    stroke: string;
    strokeColor: string;
    fill: string;
    fillColor: string;
    customFill: string;
    label: string;
    labelColor: string;
    labelSize: string;
    style: string;
    strokeStyleLabel: string;
    strokeSolid: string;
    strokeDashed: string;
    strokeDotted: string;
    opacityLabel: string;
    align: string;
    alignSectionLabel: string;
    alignLeft: string;
    alignCenterX: string;
    alignRight: string;
    alignTop: string;
    alignCenterY: string;
    alignBottom: string;
    distributeSectionLabel: string;
    distributeHorizontal: string;
    distributeHorizontalShort: string;
    distributeVertical: string;
    distributeVerticalShort: string;
    thicknessTooltip: (px: number) => string;
    selectionCount: (count: number) => string;
    rotate90Tooltip: string;
    layersTooltip: string;
    layersTitle: string;
    bringToFront: string;
    bringForward: string;
    sendBackward: string;
    sendToBack: string;
    groupTooltip: string;
    ungroupTooltip: string;
    lockTooltip: string;
    unlockTooltip: string;
    lockedBadge: string;
    duplicateTooltip: string;
    deleteTooltip: string;
  };
  textToolbar: {
    note: string;
    noteColor: string;
    fontFamily: string;
    fontSize: string;
    bold: string;
    italic: string;
    underline: string;
    strikethrough: string;
    textColor: string;
    highlightColor: string;
    customHighlight: string;
    alignLeft: string;
    alignCenter: string;
    alignRight: string;
    bulletList: string;
    orderedList: string;
    addLink: string;
    addLinkButton: string;
    bringToFront: string;
    sendToBack: string;
    lockTooltip: string;
    deleteTooltip: string;
  };
  canvas: {
    stickyPlaceholder: string;
    textPlaceholder: string;
    textPlaceholderShort: string;
    shapeLabelPlaceholder: string;
    dropImageTitle: string;
    dropImageSubtitle: string;
    imageUploadError: string;
    exportFilenamePrefix: string;
    exportPngTooltip: string;
    exportButton: string;
    exportMenuTooltip: string;
    exportPngFullTitle: string;
    exportPngFullDesc: string;
    exportPngSelectionTitle: string;
    exportPngSelectionDesc: (count: number) => string;
    exportSvgTitle: string;
    exportSvgDesc: string;
    exportSvgSuccess: string;
    exportJsonTitle: string;
    exportJsonDesc: string;
    importJsonTitle: string;
    importJsonDesc: string;
    exportJsonSuccess: string;
    importJsonSuccess: (count: number) => string;
    importJsonError: string;
    zoomOutTooltip: string;
    resetZoomTooltip: string;
    zoomInTooltip: string;
    zoomPresetsTitle: string;
    zoomFitAll: string;
    zoomFitSelection: string;
    fitToScreenTooltip: string;
    minimapTitle: string;
    minimapTooltip: string;
    snapToGridOnTooltip: string;
    snapToGridOffTooltip: string;
    shortcutsTitle: string;
    shortcutsTooltip: string;
    formatZoomPercent: (percent: number) => string;
    shortcuts: {
      selectTool: string;
      stickyNote: string;
      textBox: string;
      insertImage: string;
      commentPin: string;
      laserPointer: string;
      panCanvas: string;
      panCanvasKey: string;
      undoRedo: string;
      saveBoard: string;
      copyPaste: string;
      selectAll: string;
      nudgeElements: string;
      nudgeElementsKey: string;
      groupUngroup: string;
      deleteSelected: string;
      zoom: string;
      zoomKey: string;
      resetZoom: string;
      constrainDraw: string;
      constrainDrawKey: string;
      fitView: string;
      fitViewKey: string;
      layerOrder: string;
    };
  };
  comments: {
    newCommentPlaceholder: string;
    replyPlaceholder: string;
    postButton: string;
    replyButton: string;
    resolveTooltip: string;
    reopenTooltip: string;
    deleteTooltip: string;
    resolvedBadge: string;
    repliesCount: (count: number) => string;
  };
  chat: {
    title: string;
    emptyTitle: string;
    emptyHint: string;
    placeholder: string;
    sendTooltip: string;
    onlineBadge: (count: number) => string;
  };
  templates: {
    modalTitle: string;
    modalSubtitle: string;
    insertedNotice: (name: string) => string;
    items: {
      kanban: { title: string; description: string };
      swot: { title: string; description: string };
      flowchart: { title: string; description: string };
      mindmap: { title: string; description: string };
      retrospective: { title: string; description: string };
    };
  };
  errors: {
    serverConnectionFailed: string;
    serverConnectionShort: string;
    sessionKicked: string;
    inviteFailed: string;
    inviteSuccessFallback: string;
    joinBoardFailed: string;
    boardNotFound: string;
    alreadyLoggedIn: string;
  };
}
