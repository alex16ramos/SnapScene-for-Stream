export type Locale = "es" | "en" | "pt" | "de" | "fr";

export interface LocaleOption {
  code: Locale;
  nativeName: string;
  short: string;
}

export const LOCALE_OPTIONS: LocaleOption[] = [
  { code: "es", nativeName: "Español", short: "ES" },
  { code: "en", nativeName: "English", short: "EN" },
  { code: "pt", nativeName: "Português", short: "PT" },
  { code: "de", nativeName: "Deutsch", short: "DE" },
  { code: "fr", nativeName: "Français", short: "FR" },
];

export interface TranslationDictionary {
  common: {
    switchToLight: string;
    switchToDark: string;
    lightMode: string;
    darkMode: string;
    languageLabel: string;
    visible: string;
    hidden: string;
    lock: string;
    locked: string;
    lockLayerTooltip: string;
    unlockLayerTooltip: string;
    show: string;
    hide: string;
    hideInObs: string;
    showInObs: string;
    hiddenInObs: string;
    reset: string;
    apply: string;
    add: string;
    delete: string;
    fixed: string;
    sourceFallback: string;
    imagePrefix: string;
    textPrefix: string;
    soundPrefix: string;
  };
  home: {
    nav: {
      capabilities: string;
      workflow: string;
      faq: string;
      liveDemo: string;
    };
    hero: {
      line1: string;
      line2Prefix: string;
      cyclingWords: [string, string, string];
      subtitle: string;
    };
    launcher: {
      label: string;
      placeholder: string;
      randomButton: string;
      randomTitle: string;
      checking: string;
      available: string;
      taken: string;
      reserved: string;
      invalid: string;
      error: string;
      retry: string;
      btnChecking: string;
      btnCreateOpen: string;
      btnEnterExisting: string;
      btnOpenPanel: string;
      btnCopyObs: string;
      btnCopiedObs: string;
    };
    marquee: [string, string, string, string, string, string];
    capabilities: {
      titleMuted: string;
      titleBright: string;
      cards: [
        { title: string; desc: string },
        { title: string; desc: string },
        { title: string; desc: string }
      ];
    };
    stats: {
      titleMuted: string;
      titleBright: string;
      desc: string;
      items: [
        { suffix: string; desc: string },
        { suffix: string; desc: string },
        { suffix: string; desc: string },
        { suffix: string; desc: string }
      ];
    };
    workflow: {
      titleMuted: string;
      titleBright: string;
      cards: [
        { title: string; desc: string },
        { title: string; desc: string },
        { title: string; desc: string },
        { title: string; desc: string }
      ];
    };
    faq: {
      titleMuted: string;
      titleBright: string;
      items: [
        { q: string; a: string },
        { q: string; a: string },
        { q: string; a: string },
        { q: string; a: string }
      ];
    };
    cta: {
      titleMuted: string;
      titleBright: string;
      desc: string;
      tryDemo: string;
      goToRoom: (room: string) => string;
      createRoom: string;
    };
  };
  passwordGate: {
    createTitle: string;
    accessTitle: string;
    createDesc: string;
    accessDesc: string;
    choosePassword: string;
    accessPassword: string;
    createPlaceholder: string;
    accessPlaceholder: string;
    showPassword: string;
    hidePassword: string;
    creating: string;
    verifying: string;
    createBtn: string;
    unlockBtn: string;
    invalidPassword: string;
    authError: string;
  };
  roomHeader: {
    backHomeTitle: string;
    online: string;
    connecting: string;
    oneModerator: string;
    liveCount: (n: number) => string;
    oneModeratorTooltip: string;
    liveCountTooltip: (n: number) => string;
    copyObsLink: string;
    urlCopied: string;
    copyObsTitle: string;
    viewOverlay: string;
    viewOverlayTitle: string;
    obsGuide: string;
    obsGuideTitle: string;
    clearAll: string;
    clearAllTitle: string;
    modal: {
      title: string;
      step1Prefix: string;
      step1Sources: string;
      step1Mid: string;
      step2Prefix: string;
      step2Source: string;
      step2Suffix: string;
      step3Prefix: string;
      step3Url: string;
      step3Suffix: string;
      step4Prefix: string;
      step4Width: string;
      step4And: string;
      step4Height: string;
      step5Title: string;
      step5Mid: string;
      step5Checkbox: string;
      step5Suffix: string;
      understood: string;
    };
  };
  controlPanel: {
    loadingRoom: string;
    tabs: {
      images: string;
      text: string;
      widgets: string;
      drawing: string;
      audio: string;
    };
    defaultTextContent: string;
  };
  canvas: {
    title: string;
    drawingModeActive: string;
    audioActive: string;
    onScreenCount: (n: number) => string;
    handleProportional: string;
    handleHeight: string;
    handleWidth: string;
    selectedLayer: string;
    fontLabel: string;
    zoomLabel: string;
    widthLabel: string;
    heightLabel: string;
    center: string;
    removeLayerTooltip: string;
  };
  images: {
    title: string;
    limitReached: (max: number) => string;
    fileTooLarge: (sizeMB: string) => string;
    uploadError: string;
    layersOnScreen: (n: number) => string;
    moveUpTooltip: string;
    moveDownTooltip: string;
    removeFromScreenTooltip: string;
    opacity: string;
    widthHorizontal: string;
    heightVertical: string;
    generalScale: string;
    autoHide: string;
    noLayerSelected: string;
    savedGallery: (count: number, max: number) => string;
    clickToAddTooltip: string;
    renameImageTooltip: string;
    deleteFromGalleryTooltip: string;
    noSavedImages: string;
    uploading: string;
    uploadPrompt: string;
    giphyDesc: string;
    searchGifs: string;
    urlPlaceholder: string;
  };
  text: {
    title: string;
    insertBtn: string;
    limitReached: (max: number) => string;
    listTitle: (n: number) => string;
    moveUpTooltip: string;
    moveDownTooltip: string;
    deleteTooltip: string;
    editTitle: string;
    reset: string;
    contentLabel: string;
    updatingIn2s: string;
    synced: string;
    contentPlaceholder: string;
    fontFamily: string;
    fonts: {
      impact: string;
      inter: string;
      arialBlack: string;
      roboto: string;
      montserrat: string;
      bebasNeue: string;
      georgia: string;
      comicSans: string;
      courierNew: string;
      pacifico: string;
    };
    bold: string;
    boldOn: string;
    normal: string;
    alignment: string;
    alignLeft: string;
    alignCenter: string;
    alignRight: string;
    fontSize: string;
    color: string;
    shadow: string;
    shadowBlur: string;
    lineHeight: string;
    boxBackground: string;
    bgOptions: {
      transparent: string;
      darkGlass: string;
      solidBlack: string;
      streamIndigo: string;
      alertRed: string;
    };
    autoHideText: string;
    noBoxSelected: string;
  };
  widgets: {
    title: string;
    limitReached: (max: number) => string;
    invalidUrl: string;
    invalidSourceUrl: string;
    urlLabel: string;
    urlPlaceholder: string;
    nameOptionalPlaceholder: string;
    addBtn: string;
    sourcesOnCanvas: (n: number) => string;
    moveUpTooltip: string;
    moveDownTooltip: string;
    deleteTooltip: string;
    reload: string;
    reloadTooltip: string;
    resetTooltip: string;
    quickPosition: string;
    presetGame: string;
    presetChatting: string;
    presetBanner: string;
    width: string;
    height: string;
    zoom: string;
    opacity: string;
    boxBackground: string;
    borderLabel: string;
    bgOptions: {
      none: string;
      dark: string;
      glass: string;
      solid: string;
    };
    editUrlAndName: string;
    openLink: string;
    sourceNamePlaceholder: string;
    emptyHint: string;
    noteLabel: string;
    noteBefore: string;
    noteHighlight: string;
    noteAfter: string;
  };
  drawing: {
    title: string;
    eraserModeActive: string;
    pencilModeActive: string;
    selectionMode: string;
    eraserModeDesc: string;
    pencilModeDesc: string;
    selectionModeDesc: string;
    erasingBtn: string;
    drawingBtn: string;
    activateBtn: string;
    pencil: string;
    eraser: string;
    customColor: string;
    customColorTitle: string;
    strokeWidth: string;
    widths: {
      thin: string;
      medium: string;
      thick: string;
      marker: string;
    };
    strokeOpacity: string;
    undo: (n: number) => string;
    undoTitle: string;
    clearAll: string;
    clearAllTitle: string;
    colors: Record<string, string>;
  };
  audio: {
    title: string;
    stop: string;
    stopTitle: string;
    limitReached: (max: number) => string;
    limitShort: (max: number) => string;
    fileTooLarge: (sizeKB: number) => string;
    tooLong: (duration: string) => string;
    uploadError: string;
    unsupportedFormat: string;
    obsVolume: string;
    soundboardTitle: (count: number, max: number) => string;
    renameSoundTooltip: string;
    deleteSoundTooltip: string;
    noSavedSounds: string;
    quickPresets: string;
    uploading: string;
    uploadBtn: string;
    myInstantsDesc: string;
    searchSounds: string;
    urlPlaceholder: string;
    loadBtn: string;
  };
}
