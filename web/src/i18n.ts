import { BlockId } from './blocks';
import { GameModeType } from './config';
import { ItemCategory, ItemId } from './items';

export type LanguageCode = 'ar' | 'en';

export interface UiStrings {
  gameTitleTop: string;
  gameTitleBottom: string;
  titleBadge: string;
  titleSub: string;
  btnContinue: string;
  btnNewWorld: string;
  btnLoadWorld: string;
  btnMultiplayer: string;
  btnSettings: string;

  // Create World
  createTitle: string;
  lblGameMode: string;
  modeEasy: string;
  modeEasySub: string;
  modeNormal: string;
  modeNormalSub: string;
  modeHard: string;
  modeHardSub: string;
  modeCreative: string;
  modeCreativeSub: string;
  lblWorldName: string;
  phWorldName: string;
  defaultWorldName: string;
  lblWorldSeed: string;
  phWorldSeed: string;
  btnRng: string;
  lblWorldSize: string;
  sizeSmall: string;
  sizeMedium: string;
  sizeLarge: string;
  lblWeather: string;
  weatherAuto: string;
  weatherClear: string;
  weatherRain: string;
  weatherSnow: string;
  toggleDayNight: string;
  toggleEnemies: string;
  toggleAnimals: string;
  btnPlayWorld: string;

  // Saved Worlds
  worldsTitle: string;
  worldsEmpty: string;
  btnPlay: string;
  btnDel: string;
  editsLabel: string;
  seedLabel: string;

  // Multiplayer Modal
  multiplayerTitle: string;
  multiplayerBody: string;
  multiplayerNote: string;
  btnClose: string;

  // HUD & Action Labels + Long-press tooltips
  hudCraft: string;
  hudBag: string;
  hudSfxOn: string;
  hudSfxOff: string;
  hudSettings: string;
  hudPause: string;
  hudFly: string;
  hudBreak: string;
  hudPlace: string;
  hudUse: string;
  hudAttack: string;
  hudJump: string;
  hudSneak: string;
  hudEat: string;
  hudUseTag: string;
  tipJump: string;
  tipAttack: string;
  tipBreak: string;
  tipPlace: string;
  tipUse: string;
  tipBag: string;
  tipSneak: string;
  tipPause: string;
  tipCraft: string;
  tipSettings: string;

  // Inventory & Crafting & Utility Modals
  tabBag: string;
  tabCraft: string;
  tabCreative: string;
  invHint: string;
  invBackpack: string;
  invHotbar: string;
  invTooltipDefault: string;
  emptySlot: string;
  craftTitle: string;
  craftTooltipDefault: string;
  furnaceTitle: string;
  furnaceIn: string;
  furnaceFuel: string;
  furnaceOut: string;
  furnaceSmelt: string;
  furnaceHint: string;
  chestTitle: string;
  chestLabel: string;
  chestInvLabel: string;

  // Categories
  catAll: string;
  catNatural: string;
  catBuilding: string;
  catOres: string;
  catWool: string;
  catTools: string;
  catFood: string;
  catUtility: string;

  // Settings
  settingsTitle: string;
  lblLanguage: string;
  lblSfxVol: string;
  lblMusicVol: string;
  lblSens: string;
  lblFov: string;
  lblRenderDist: string;
  lblQuality: string;
  qualLow: string;
  qualBal: string;
  qualHigh: string;
  toggleInvertCam: string;
  togglePerfMode: string;
  toggleControlTest: string;
  chunksUnit: string;

  // Pause
  pauseTitle: string;
  btnResume: string;
  btnSaveWorld: string;
  btnTestControls: string;
  btnExitTitle: string;

  // QA overlay
  qaTitle: string;
  qaRun: string;
  qaReset: string;

  // Loading & Save / Error Toasts
  loadingTerrain: string;
  toastCreated: string;
  toastLoadFailed: string;
  toastLoaded: string;
  toastDeleted: string;
  toastSaved: string;
  toastSaveFailed: string;
  toastMissingIngredients: string;
  toastCannotSmelt: string;
  toastNotFuel: string;
  toastFlightOn: string;
  toastFlightOff: string;
  toastSneakOn: string;
  toastSneakOff: string;
  toastAte: string;
  toastOutOf: string;
  toastBlockedPlayer: string;
  toastRespawn: string;
  toastNothingToUse: string;
  toastErrorPrefix: string;
}

export const UI_STRINGS: Record<LanguageCode, UiStrings> = {
  ar: {
    gameTitleTop: 'عالم',
    gameTitleBottom: 'المكعبات',
    titleBadge: 'لعبة فوكسل ثلاثية الأبعاد',
    titleSub: 'استخرج المعادن. ابنِ عالمك. اصنع الأدوات.',
    btnContinue: 'متابعة اللعب',
    btnNewWorld: 'عالم جديد',
    btnLoadWorld: 'تحميل عالم',
    btnMultiplayer: 'لعب جماعي',
    btnSettings: 'الإعدادات',

    createTitle: 'إنشاء عالم جديد',
    lblGameMode: 'نمط اللعب',
    modeEasy: 'سهل',
    modeEasySub: 'أعداء أقل',
    modeNormal: 'عادي',
    modeNormalSub: 'توازن مثالي',
    modeHard: 'صعب',
    modeHardSub: 'أعداء أقوى',
    modeCreative: 'إبداعي',
    modeCreativeSub: 'طيران + بلا حدود',
    lblWorldName: 'اسم العالم',
    phWorldName: 'عالمي الجديد',
    defaultWorldName: 'الوادي الأخضر',
    lblWorldSeed: 'بذرة العالم (Seed)',
    phWorldSeed: 'بذرة عشوائية',
    btnRng: 'عشوائي',
    lblWorldSize: 'حجم العالم',
    sizeSmall: 'صغير',
    sizeMedium: 'متوسط',
    sizeLarge: 'كبير',
    lblWeather: 'الطقس',
    weatherAuto: 'تلقائي',
    weatherClear: 'صحو',
    weatherRain: 'ممطر',
    weatherSnow: 'مثلج',
    toggleDayNight: 'دورة الليل والنهار',
    toggleEnemies: 'ظهور الأعداء',
    toggleAnimals: 'ظهور الحيوانات',
    btnPlayWorld: 'ابدأ العالم',

    worldsTitle: 'العوالم المحفوظة',
    worldsEmpty: 'لا توجد عوالم محفوظة بعد. أنشئ عالماً جديداً للبدء!',
    btnPlay: 'لعب',
    btnDel: 'حذف',
    editsLabel: 'تعديل',
    seedLabel: 'بذرة',

    multiplayerTitle: 'اللعب الجماعي',
    multiplayerBody: 'وضع اللعب الجماعي عبر الشبكة غير مفعّل في هذا الإصدار المحلي بدون خادم سحابي.',
    multiplayerNote: 'يمكنك حفظ عوالمك ومتابعة البناء والمغامرة محلياً في أي وقت.',
    btnClose: 'إغلاق',

    hudCraft: 'صنع',
    hudBag: 'الحقيبة',
    hudSfxOn: 'صوت',
    hudSfxOff: 'صامت',
    hudSettings: 'ضبط',
    hudPause: 'إيقاف',
    hudFly: 'طيران',
    hudBreak: 'تكسير',
    hudPlace: 'بناء',
    hudUse: 'استخدام',
    hudAttack: 'هجوم',
    hudJump: 'قفز',
    hudSneak: 'انحناء',
    hudEat: 'أكل',
    hudUseTag: 'استخدام',
    tipJump: 'قفز',
    tipAttack: 'هجوم',
    tipBreak: 'تكسير',
    tipPlace: 'بناء',
    tipUse: 'استخدام',
    tipBag: 'الحقيبة',
    tipSneak: 'انحناء',
    tipPause: 'إيقاف مؤقت',
    tipCraft: 'صناعة',
    tipSettings: 'الإعدادات',

    tabBag: 'الحقيبة',
    tabCraft: 'الصناعة',
    tabCreative: 'العناصر',
    invHint: 'اسحب بإصبعك أو اضغط على خانتين للتبديل والتكديس.',
    invBackpack: 'حقيبة الظهر',
    invHotbar: 'الشريط السريع',
    invTooltipDefault: 'اضغط أو اسحب عنصراً لعرض تفاصيله',
    emptySlot: 'خانة فارغة',
    craftTitle: 'طاولة الصناعة',
    craftTooltipDefault: 'اضغط على وصفة مميزة للصناعة',
    furnaceTitle: 'الفرن',
    furnaceIn: 'خام',
    furnaceFuel: 'وقود',
    furnaceOut: 'ناتج',
    furnaceSmelt: 'صهر',
    furnaceHint: 'اضغط على خام/طعام للصهر أو خشب/فحم كوقود',
    chestTitle: 'صندوق التخزين',
    chestLabel: 'الصندوق (اضغط للأخذ)',
    chestInvLabel: 'الحقيبة (اضغط للحفظ)',

    catAll: 'الكل',
    catNatural: 'طبيعة',
    catBuilding: 'بناء',
    catOres: 'معادن',
    catWool: 'صوف',
    catTools: 'أدوات',
    catFood: 'طعام',
    catUtility: 'مرافق',

    settingsTitle: 'الإعدادات',
    lblLanguage: 'اللغة',
    lblSfxVol: 'مستوى المؤثرات الصوتية',
    lblMusicVol: 'مستوى الموسيقى',
    lblSens: 'حساسية الكاميرا',
    lblFov: 'مجال الرؤية',
    lblRenderDist: 'مسافة الرؤية',
    lblQuality: 'جودة الرسومات',
    qualLow: 'منخفضة',
    qualBal: 'متوازنة',
    qualHigh: 'عالية',
    toggleInvertCam: 'عكس محور الكاميرا العمودي',
    togglePerfMode: 'وضع الأداء السريع',
    toggleControlTest: 'لوحة اختبار التحكم والـ QA',
    chunksUnit: 'قطع',

    pauseTitle: 'إيقاف مؤقت',
    btnResume: 'استئناف اللعب',
    btnSaveWorld: 'حفظ العالم',
    btnTestControls: 'اختبار التحكم',
    btnExitTitle: 'العودة للقائمة الرئيسية',

    qaTitle: 'فحص اللمس / QA',
    qaRun: 'فحص',
    qaReset: 'تصفير',

    loadingTerrain: 'جارٍ توليد التضاريس…',
    toastCreated: 'تم إنشاء العالم "{name}" ({mode})',
    toastLoadFailed: 'تعذّر تحميل العالم',
    toastLoaded: 'تم تحميل "{name}"',
    toastDeleted: 'تم حذف العالم',
    toastSaved: 'تم حفظ "{name}"',
    toastSaveFailed: 'فشل حفظ العالم',
    toastMissingIngredients: 'المكونات غير كافية',
    toastCannotSmelt: 'لا يمكن صهر هذا العنصر',
    toastNotFuel: 'هذا العنصر لا يصلح كوقود',
    toastFlightOn: 'تم تفعيل الطيران',
    toastFlightOff: 'تم إيقاف الطيران',
    toastSneakOn: 'وضع الانحناء: مفعّل',
    toastSneakOff: 'وضع الانحناء: متوقف',
    toastAte: 'تم تناول {item}',
    toastOutOf: 'نفد عنصر {item}',
    toastBlockedPlayer: 'اللاعب يسد مكان البناء',
    toastRespawn: 'سقطت! تمت إعادة إحيائك عند المخيم',
    toastNothingToUse: 'لا يوجد شيء لاستخدامه هنا',
    toastErrorPrefix: 'خطأ',
  },
  en: {
    gameTitleTop: 'BLOCK',
    gameTitleBottom: 'WORLD',
    titleBadge: 'PIXEL VOXEL SANDBOX',
    titleSub: 'Mine ores. Build worlds. Craft gear.',
    btnContinue: 'CONTINUE',
    btnNewWorld: 'NEW WORLD',
    btnLoadWorld: 'LOAD WORLD',
    btnMultiplayer: 'MULTIPLAYER',
    btnSettings: 'SETTINGS',

    createTitle: 'CREATE WORLD',
    lblGameMode: 'GAME MODE',
    modeEasy: 'EASY',
    modeEasySub: 'Fewer enemies',
    modeNormal: 'NORMAL',
    modeNormalSub: 'Balanced survival',
    modeHard: 'HARD',
    modeHardSub: 'Stronger enemies',
    modeCreative: 'CREATIVE',
    modeCreativeSub: 'Fly + infinite',
    lblWorldName: 'WORLD NAME',
    phWorldName: 'My World',
    defaultWorldName: 'Green Valley',
    lblWorldSeed: 'WORLD SEED',
    phWorldSeed: 'Random seed',
    btnRng: 'RNG',
    lblWorldSize: 'WORLD SIZE',
    sizeSmall: 'SMALL',
    sizeMedium: 'MEDIUM',
    sizeLarge: 'LARGE',
    lblWeather: 'WEATHER',
    weatherAuto: 'AUTO',
    weatherClear: 'CLEAR',
    weatherRain: 'RAIN',
    weatherSnow: 'SNOW',
    toggleDayNight: 'Day / Night Cycle',
    toggleEnemies: 'Enemy Spawning',
    toggleAnimals: 'Animals Spawning',
    btnPlayWorld: 'PLAY WORLD',

    worldsTitle: 'SAVED WORLDS',
    worldsEmpty: 'No saved worlds yet. Create one to start playing!',
    btnPlay: 'PLAY',
    btnDel: 'DEL',
    editsLabel: 'edits',
    seedLabel: 'Seed',

    multiplayerTitle: 'MULTIPLAYER',
    multiplayerBody: 'Network multiplayer is not enabled in this offline local build without a cloud server.',
    multiplayerNote: 'You can save your worlds and continue building locally anytime.',
    btnClose: 'CLOSE',

    hudCraft: 'CRFT',
    hudBag: 'BAG',
    hudSfxOn: 'SFX',
    hudSfxOff: 'OFF',
    hudSettings: 'OPT',
    hudPause: '||',
    hudFly: 'FLY',
    hudBreak: 'BREAK',
    hudPlace: 'PLACE',
    hudUse: 'USE',
    hudAttack: 'HIT',
    hudJump: 'JUMP',
    hudSneak: 'SNEAK',
    hudEat: 'EAT',
    hudUseTag: 'USE',
    tipJump: 'Jump',
    tipAttack: 'Attack',
    tipBreak: 'Break',
    tipPlace: 'Place',
    tipUse: 'Use',
    tipBag: 'Inventory',
    tipSneak: 'Sneak',
    tipPause: 'Pause',
    tipCraft: 'Crafting',
    tipSettings: 'Settings',

    tabBag: 'BAG',
    tabCraft: 'CRAFT',
    tabCreative: 'ITEMS',
    invHint: 'Drag with finger OR tap two slots to swap & stack.',
    invBackpack: 'BACKPACK',
    invHotbar: 'HOTBAR',
    invTooltipDefault: 'Tap or drag an item to inspect',
    emptySlot: 'Empty slot',
    craftTitle: 'CRAFTING TABLE',
    craftTooltipDefault: 'Tap a highlighted recipe to craft',
    furnaceTitle: 'FURNACE',
    furnaceIn: 'IN',
    furnaceFuel: 'FUEL',
    furnaceOut: 'OUT',
    furnaceSmelt: 'SMELT',
    furnaceHint: 'Tap ore/food to smelt or wood/coal for fuel',
    chestTitle: 'CHEST STORAGE',
    chestLabel: 'CHEST (TAP TO TAKE)',
    chestInvLabel: 'INVENTORY (TAP TO STORE)',

    catAll: 'ALL',
    catNatural: 'NAT',
    catBuilding: 'BLD',
    catOres: 'ORE',
    catWool: 'WOL',
    catTools: 'TOOL',
    catFood: 'FOOD',
    catUtility: 'UTIL',

    settingsTitle: 'SETTINGS',
    lblLanguage: 'Language',
    lblSfxVol: 'Sound Volume',
    lblMusicVol: 'Music Volume',
    lblSens: 'Camera Sensitivity',
    lblFov: 'Field of View',
    lblRenderDist: 'Render Distance',
    lblQuality: 'Graphics Quality',
    qualLow: 'LOW',
    qualBal: 'BAL',
    qualHigh: 'HIGH',
    toggleInvertCam: 'Invert Camera Y',
    togglePerfMode: 'Performance Mode',
    toggleControlTest: 'Control Test & QA Overlay',
    chunksUnit: 'ch',

    pauseTitle: 'PAUSED',
    btnResume: 'RESUME',
    btnSaveWorld: 'SAVE WORLD',
    btnTestControls: 'TEST CONTROLS',
    btnExitTitle: 'EXIT TO TITLE',

    qaTitle: 'QA / TOUCH TEST',
    qaRun: 'QA',
    qaReset: 'RST',

    loadingTerrain: 'Generating terrain…',
    toastCreated: 'Created "{name}" ({mode})',
    toastLoadFailed: 'Could not load world',
    toastLoaded: 'Loaded "{name}"',
    toastDeleted: 'World deleted',
    toastSaved: 'Saved "{name}"',
    toastSaveFailed: 'Save failed',
    toastMissingIngredients: 'Missing ingredients',
    toastCannotSmelt: 'Cannot smelt this item',
    toastNotFuel: 'Not a furnace fuel',
    toastFlightOn: 'Flight ON',
    toastFlightOff: 'Flight OFF',
    toastSneakOn: 'Sneak ON',
    toastSneakOff: 'Sneak OFF',
    toastAte: 'Ate {item}',
    toastOutOf: 'Out of {item}',
    toastBlockedPlayer: 'Blocked by player',
    toastRespawn: 'You fell! Respawned at camp',
    toastNothingToUse: 'Nothing to use here',
    toastErrorPrefix: 'Error',
  },
};

const MODE_LABELS_AR: Record<GameModeType, { label: string; short: string }> = {
  survival_easy: { label: 'نجاة - سهل', short: 'سهل' },
  survival_normal: { label: 'نجاة - عادي', short: 'عادي' },
  survival_hard: { label: 'نجاة - صعب', short: 'صعب' },
  creative: { label: 'إبداعي', short: 'إبداعي' },
};

const MODE_LABELS_EN: Record<GameModeType, { label: string; short: string }> = {
  survival_easy: { label: 'Survival Easy', short: 'Easy' },
  survival_normal: { label: 'Survival Normal', short: 'Normal' },
  survival_hard: { label: 'Survival Hard', short: 'Hard' },
  creative: { label: 'Creative', short: 'Creative' },
};

const AR_BLOCKS: Record<number, { name: string; desc: string }> = {
  [BlockId.Air]: { name: 'هواء', desc: '' },
  [BlockId.Grass]: { name: 'كتلة عشب', desc: 'تربة سطحية خضراء' },
  [BlockId.Dirt]: { name: 'تراب', desc: 'تربة أرضية أساسية' },
  [BlockId.Stone]: { name: 'حجر', desc: 'صخر صلب يُكسر بالمعول' },
  [BlockId.Wood]: { name: 'خشب بلوط', desc: 'جذع شجرة بلوط متين' },
  [BlockId.Sand]: { name: 'رمل', desc: 'رمل شاطئ يُصهر إلى زجاج' },
  [BlockId.Water]: { name: 'ماء', desc: 'مياه جارية باردة' },
  [BlockId.Leaves]: { name: 'أوراق بلوط', desc: 'أوراق شجرة البلوط' },
  [BlockId.Planks]: { name: 'ألواح بلوط', desc: 'ألواح خشبية مصنّعة' },
  [BlockId.Cobblestone]: { name: 'حصى حجري', desc: 'حجر بناء خشن' },
  [BlockId.Glass]: { name: 'زجاج', desc: 'لوح زجاجي شفاف مصهور' },
  [BlockId.Brick]: { name: 'طوب أحمر', desc: 'طوب طيني مخبوز للبناء' },
  [BlockId.Glowstone]: { name: 'حجر مضيء', desc: 'كتلة بلورية ساطعة الإضاءة' },
  [BlockId.Gravel]: { name: 'بحص', desc: 'حصى نهرية مفككة' },
  [BlockId.Bedrock]: { name: 'صخر الأساس', desc: 'قاع عالم غير قابل للكسر' },
  [BlockId.BirchWood]: { name: 'خشب بتولا', desc: 'جذع خشب فاتح اللون' },
  [BlockId.SpruceWood]: { name: 'خشب تنوب', desc: 'جذع صنوبر داكن' },
  [BlockId.BirchLeaves]: { name: 'أوراق بتولا', desc: 'أوراق ذهبية خضراء' },
  [BlockId.SpruceLeaves]: { name: 'أوراق تنوب', desc: 'إبر صنوبر كثيفة' },
  [BlockId.Sandstone]: { name: 'حجر رملي', desc: 'صخر صحراوي ذهبي مضغوط' },
  [BlockId.Obsidian]: { name: 'سبج (أوبسيديان)', desc: 'صخر بركاني فائق الصلابة' },
  [BlockId.DiamondOre]: { name: 'خام الألماس', desc: 'بلورات ألماس نادرة ومتلألئة' },
  [BlockId.GoldOre]: { name: 'خام الذهب', desc: 'يُصهر لصنع سبائك الذهب' },
  [BlockId.IronOre]: { name: 'خام الحديد', desc: 'يُصهر لصنع سبائك الحديد' },
  [BlockId.CoalOre]: { name: 'خام الفحم', desc: 'يعطي فحماً للمشاعل والفرن' },
  [BlockId.Snow]: { name: 'ثلج', desc: 'ثلج جبال ناصع' },
  [BlockId.Ice]: { name: 'جليد', desc: 'كتلة متجمدة شفافة' },
  [BlockId.Clay]: { name: 'طين', desc: 'يُصهر لصنع الطوب' },
  [BlockId.WoolWhite]: { name: 'صوف أبيض', desc: 'كتلة صوف ناعمة بيضاء' },
  [BlockId.WoolRed]: { name: 'صوف أحمر', desc: 'صوف مصبوغ باللون الأحمر' },
  [BlockId.WoolBlue]: { name: 'صوف أزرق', desc: 'صوف مصبوغ باللون الأزرق' },
  [BlockId.WoolGreen]: { name: 'صوف أخضر', desc: 'صوف مصبوغ باللون الأخضر' },
  [BlockId.WoolYellow]: { name: 'صوف أصفر', desc: 'صوف مصبوغ باللون الأصفر' },
  [BlockId.WoolPurple]: { name: 'صوف بنفسجي', desc: 'صوف مصبوغ باللون البنفسجي' },
  [BlockId.RedFlower]: { name: 'زهرة شقائق النعمان', desc: 'زهرة برية حمراء' },
  [BlockId.YellowFlower]: { name: 'زهرة الهندباء', desc: 'زهرة برية صفراء' },
  [BlockId.Torch]: { name: 'مشعل', desc: 'ينشر إضاءة دافئة متوهجة' },
  [BlockId.CraftingTable]: { name: 'طاولة صناعة', desc: 'استخدمها لصنع الأدوات المتقدمة' },
  [BlockId.Furnace]: { name: 'فرن', desc: 'صهر الخامات وطهي الطعام' },
  [BlockId.Chest]: { name: 'صندوق', desc: 'تخزين العناصر الإضافية بأمان' },
};

const AR_ITEMS: Record<number, { name: string; desc: string }> = {
  [ItemId.Stick]: { name: 'عصا خشبية', desc: 'مقبض أساسي للأدوات والمشاعل' },
  [ItemId.Coal]: { name: 'فحم', desc: 'وقود طويل الاشتعال ومكوّن للمشاعل' },
  [ItemId.IronIngot]: { name: 'سبيكة حديد', desc: 'حديد مصفى لصنع معدات متينة' },
  [ItemId.GoldIngot]: { name: 'سبيكة ذهب', desc: 'معدن ثمين لامع' },
  [ItemId.Diamond]: { name: 'ألماس', desc: 'جوهرة شديدة الصلابة لأقوى الأدوات' },
  [ItemId.Apple]: { name: 'تفاحة', desc: 'وجبة خفيفة (+4 جوع، +2 صحة)' },
  [ItemId.Bread]: { name: 'خبز', desc: 'رغيف مشبع (+6 جوع، +4 صحة)' },
  [ItemId.RawMeat]: { name: 'لحم نيء', desc: 'اطهِه في الفرن لشفاء أفضل (+3 جوع)' },
  [ItemId.CookedMeat]: { name: 'لحم مطبوخ', desc: 'وجبة لذيذة (+8 جوع، +6 صحة)' },
  [ItemId.Bucket]: { name: 'دلو فارغ', desc: 'اجمع الماء بزر الاستخدام' },
  [ItemId.WaterBucket]: { name: 'دلو ماء', desc: 'يضع كتلة ماء في العالم' },

  [ItemId.WoodSword]: { name: 'سيف خشبي', desc: 'يُلحق 4 ضرر هجومي' },
  [ItemId.StoneSword]: { name: 'سيف حجري', desc: 'يُلحق 5 ضرر هجومي' },
  [ItemId.IronSword]: { name: 'سيف حديدي', desc: 'يُلحق 6 ضرر هجومي' },
  [ItemId.GoldSword]: { name: 'سيف ذهبي', desc: 'يُلحق 5 ضرر هجومي' },
  [ItemId.DiamondSword]: { name: 'سيف ألماسي', desc: 'يُلحق 8 ضرر هجومي مع هالة سحرية' },

  [ItemId.WoodPickaxe]: { name: 'معول خشبي', desc: 'تكسير الحجر والخامات بسرعة 1.9×' },
  [ItemId.StonePickaxe]: { name: 'معول حجري', desc: 'تكسير الحجر والخامات بسرعة 2.9×' },
  [ItemId.IronPickaxe]: { name: 'معول حديدي', desc: 'تكسير الحجر والخامات بسرعة 4.2×' },
  [ItemId.GoldPickaxe]: { name: 'معول ذهبي', desc: 'تكسير الحجر والخامات بسرعة 5.5×' },
  [ItemId.DiamondPickaxe]: { name: 'معول ألماسي', desc: 'تكسير الحجر والخامات بسرعة 6.4×' },

  [ItemId.WoodAxe]: { name: 'فأس خشبي', desc: 'تقطيع الخشب والألواح بسرعة 1.9×' },
  [ItemId.StoneAxe]: { name: 'فأس حجري', desc: 'تقطيع الخشب والألواح بسرعة 2.9×' },
  [ItemId.IronAxe]: { name: 'فأس حديدي', desc: 'تقطيع الخشب والألواح بسرعة 4.2×' },
  [ItemId.GoldAxe]: { name: 'فأس ذهبي', desc: 'تقطيع الخشب والألواح بسرعة 5.5×' },
  [ItemId.DiamondAxe]: { name: 'فأس ألماسي', desc: 'تقطيع الخشب والألواح بسرعة 6.4×' },

  [ItemId.WoodShovel]: { name: 'مجرفة خشبية', desc: 'حفر التراب والرمل والثلج بسرعة 1.9×' },
  [ItemId.StoneShovel]: { name: 'مجرفة حجرية', desc: 'حفر التراب والرمل والثلج بسرعة 2.9×' },
  [ItemId.IronShovel]: { name: 'مجرفة حديدية', desc: 'حفر التراب والرمل والثلج بسرعة 4.2×' },
  [ItemId.GoldShovel]: { name: 'مجرفة ذهبية', desc: 'حفر التراب والرمل والثلج بسرعة 5.5×' },
  [ItemId.DiamondShovel]: { name: 'مجرفة ألماسية', desc: 'حفر التراب والرمل والثلج بسرعة 6.4×' },
};

let currentLang: LanguageCode = 'ar';

export function setActiveLanguage(lang: LanguageCode): void {
  currentLang = lang;
}

export function getActiveLanguage(): LanguageCode {
  return currentLang;
}

export function t(): UiStrings {
  return UI_STRINGS[currentLang];
}

export function formatStr(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replace(`{${k}}`, String(v));
  }
  return out;
}

export function getModeLabel(mode: GameModeType, lang: LanguageCode = currentLang): { label: string; short: string } {
  return lang === 'ar' ? MODE_LABELS_AR[mode] : MODE_LABELS_EN[mode];
}

export function getBlockName(blockId: number, fallback: string, lang: LanguageCode = currentLang): string {
  if (lang === 'ar') return AR_BLOCKS[blockId]?.name ?? fallback;
  return fallback;
}

export function getItemLocalized(
  itemId: number,
  fallbackName: string,
  fallbackDesc: string,
  lang: LanguageCode = currentLang
): { name: string; description: string } {
  if (lang === 'ar') {
    const ar = AR_ITEMS[itemId] ?? AR_BLOCKS[itemId];
    if (ar) return { name: ar.name, description: ar.desc };
  }
  return { name: fallbackName, description: fallbackDesc };
}

export function getSizeLabel(size: 'small' | 'medium' | 'large', lang: LanguageCode = currentLang): string {
  const s = UI_STRINGS[lang];
  return size === 'small' ? s.sizeSmall : size === 'large' ? s.sizeLarge : s.sizeMedium;
}

export function getCategoryLabel(cat: 'all' | ItemCategory, lang: LanguageCode = currentLang): string {
  const s = UI_STRINGS[lang];
  switch (cat) {
    case 'all': return s.catAll;
    case 'natural': return s.catNatural;
    case 'building': return s.catBuilding;
    case 'ores': return s.catOres;
    case 'wool': return s.catWool;
    case 'tools': return s.catTools;
    case 'food': return s.catFood;
    case 'utility': return s.catUtility;
  }
}

export function applyLanguageToDom(lang: LanguageCode): void {
  currentLang = lang;
  const s = UI_STRINGS[lang];
  if (typeof document !== 'undefined') {
    if (document.documentElement) {
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    }
    if (document.body) {
      document.body.classList?.toggle('lang-ar', lang === 'ar');
      document.body.classList?.toggle('lang-en', lang === 'en');
    }
    const textEls = document.querySelectorAll?.('[data-i18n]') ?? [];
    textEls.forEach((el) => {
      const key = (el as HTMLElement).dataset?.i18n as keyof UiStrings | undefined;
      if (key && key in s) el.textContent = s[key];
    });
    const phEls = document.querySelectorAll?.('[data-i18n-placeholder]') ?? [];
    phEls.forEach((el) => {
      const key = (el as HTMLElement).dataset?.i18nPlaceholder as keyof UiStrings | undefined;
      if (key && key in s) (el as HTMLInputElement).placeholder = s[key];
    });
    const ariaEls = document.querySelectorAll?.('[data-i18n-aria]') ?? [];
    ariaEls.forEach((el) => {
      const key = (el as HTMLElement).dataset?.i18nAria as keyof UiStrings | undefined;
      if (key && key in s) el.setAttribute('aria-label', s[key]);
    });
  }
}
