/**
 * The app's icons, in one place.
 *
 * Google's Material set, taken as React components rather than as the Material
 * Symbols font: a font would have to be fetched before anything could be drawn,
 * and until it arrived every button would show the ligature's raw text. These
 * are inlined SVG, so they are there on first paint and offline.
 *
 * Exported under the names the app already used, so a change of icon set is a
 * change to this file rather than to every component. Where Material has no
 * equivalent the nearest one stands in — an apple becomes cutlery, a dumbbell
 * becomes a gym.
 *
 * One thing to know when adding to this list: these icons are drawn as filled
 * paths, where the previous set was drawn as strokes. Any rule that colours an
 * icon has to set `fill`, not `stroke`, or the icon is there but invisible.
 */
export {
  // actions
  MdAdd as Plus,
  MdRemove as Minus,
  MdOpenInNew as ExternalLink,
  MdLink as LinkIcon,
  MdCheck as Check,
  MdInfoOutline as Info,
  MdClose as X,
  MdEdit as Pencil,
  MdDeleteOutline as Trash2,
  MdContentCopy as Copy,
  MdRestore as RotateCcw,
  MdUndo as Undo,
  MdBackHand as OneArm,
  MdHourglassBottom as Hourglass,
  MdPlaylistAdd as ListPlus,
  MdPlayArrow as Play,
  MdSettings as Settings,
  MdPalette as Palette,
  MdCheckCircle as CheckCircle2,
  MdPushPin as Pin,
  MdOutlinePushPin as PinOff,
  MdImageNotSupported as ImageOff,
  MdCalendarToday as CalendarDays,
  MdPause as Pause,
  MdSearch as Search,
  MdArchive as Archive,
  MdUnarchive as Unarchive,
  MdFormatQuote as Quote,
  MdLightbulb as Lightbulb,
  MdLocalFireDepartment as Flame,
  MdSchedule as Clock,
  MdWarning as Warning,
  MdDragIndicator as GripVertical,
  MdDragHandle as ReorderLines,
  MdTune as Tune,
  MdFileUpload as Upload,

  // direction
  MdArrowUpward as ArrowUp,
  MdArrowDownward as ArrowDown,
  MdKeyboardArrowDown as ChevronDown,
  MdKeyboardArrowRight as ChevronRight,

  // navigation and sections
  MdMenu as Menu,
  MdTrackChanges as Target,
  MdRepeat as Repeat,
  MdToday as Today,
  MdOutlineSchool as School,
  MdOutlineViewKanban as Kanban,
  MdOutlineMonitorHeart as Health,
  MdChevronLeft as ChevronLeft,
  MdEvent as CalendarEvent,
  MdNotes as Notes,
  MdFitnessCenter as Dumbbell,
  MdRestaurant as Apple,
  MdLocalDrink as Water,
  MdBedtime as Moonlight,
  MdMenuBook as BookOpen,
  MdOutlineMonitorWeight as Scale,
  MdTaskAlt as TaskDone,
  MdOutlineSmartDisplay as Video,
  MdSwapHoriz as Swap,
  MdBarChart as BarChart3,
  MdReceiptLong as ScrollText,
  MdLogout as LogOut,
  MdMoreHoriz as MoreHorizontal,
  MdApps as Apps,
  MdPersonOutline as Person,

  // theme
  MdLightMode as Sun,
  MdDarkMode as Moon,
  MdBrightnessAuto as Auto,
} from "react-icons/md";
