import {
  Activity, Ambulance, AppWindow, ArrowLeft, ArrowRight, Banknote, BookOpen, BookmarkCheck, BrickWall,
  Building2, Calculator, Calendar, ChartArea, ChartColumn, ChartPie, ChartSpline, Check, ChevronDown,
  ChevronRight, ChevronUp, CircleAlert, CircleCheck, CircleCheckBig, CirclePlus, CircleUser, CircleX,
  ClipboardList, Clock, Cloud, CloudCheck, CloudRain, CloudSun, Columns3, Construction, Copy,
  CornerDownLeft, Crosshair, Dice5, Download, Droplet, Fan, FileDown, FileOutput, FileText, FileUp,
  FileWarning, Flag, FlaskConical, Focus, Folder, FolderOpen, Funnel, Gavel, Grid3x3, GripVertical,
  History, Hourglass, House, IdCard, Inbox, Info, Layers, LibraryBig, Lightbulb, List, ListChecks,
  ListMinus, ListPlus, ListX, Lock, LogIn, Mail, MapPin, Menu, Minus, Moon, Network, OctagonAlert,
  Pentagon, Percent, PiggyBank, Plus, RefreshCw, RotateCcw, Rows3, Ruler, Save, Search, Shield,
  ShieldAlert, ShieldCheck, ShieldPlus, Sigma, Siren, SlidersHorizontal, Snowflake, Sparkles, Sun,
  Table, Thermometer, Tractor, Trash2, TrendingDown, TriangleAlert, Users, Warehouse, Wind, Workflow,
  Wrench, Zap, type LucideIcon,
} from "lucide-react";

/**
 * Ikonnavn (historisk Material Symbols-navn) → Lucide-ikon.
 * Navnene beholdes slik at eksisterende kall (`<Icon name="warning" />`) fungerer uendret.
 */
const IKONER: Record<string, LucideIcon> = {
  ac_unit: Snowflake, account_circle: CircleUser, account_tree: Network, add: Plus, add_circle: CirclePlus,
  add_circle_outline: CirclePlus, agriculture: Tractor, air: Wind, analytics: ChartColumn, area_chart: ChartArea,
  arrow_back: ArrowLeft, arrow_forward: ArrowRight, assignment: ClipboardList, auto_fix_high: Sparkles,
  badge: IdCard, bar_chart: ChartColumn, bolt: Zap, business: Building2, calculate: Calculator,
  calendar_today: Calendar, cancel: CircleX, casino: Dice5, center_focus_strong: Focus, check: Check,
  check_circle: CircleCheck, chevron_right: ChevronRight, close: CircleX, cloud: Cloud, cloud_done: CloudCheck,
  cloud_sync: RefreshCw, construction: Construction, content_copy: Copy, crisis_alert: Siren,
  dangerous: OctagonAlert, dark_mode: Moon, delete: Trash2, delete_outline: Trash2, delete_sweep: ListX,
  description: FileText, device_hub: Network, download: Download, drag_indicator: GripVertical,
  emergency: Ambulance, emoji_objects: Lightbulb, error: CircleAlert, expand_less: ChevronUp,
  expand_more: ChevronDown, fact_check: ListChecks, filter_alt: Funnel, flag: Flag, folder: Folder,
  folder_open: FolderOpen, foundation: BrickWall, functions: Sigma, gavel: Gavel, gpp_maybe: ShieldAlert,
  grid_on: Grid3x3, health_and_safety: ShieldPlus, history: History, home: House, home_work: Warehouse,
  hourglass_empty: Hourglass, hourglass_top: Hourglass, hub: Workflow, inbox: Inbox, info: Info,
  keyboard_return: CornerDownLeft, layers: Layers, library_add: LibraryBig, light_mode: Sun, list: List,
  list_alt: List, location_on: MapPin, lock: Lock, login: LogIn, mail: Mail, menu: Menu, menu_book: BookOpen,
  mode_fan: Fan, my_location: Crosshair, output: FileOutput, partly_cloudy_day: CloudSun, payments: Banknote,
  pentagon: Pentagon, percent: Percent, picture_as_pdf: FileDown, pie_chart: ChartPie, playlist_add: ListPlus,
  playlist_remove: ListMinus, plumbing: Wrench, query_stats: Activity, rainy: CloudRain, refresh: RefreshCw,
  remove: Minus, report: FileWarning, restart_alt: RotateCcw, roofing: House, rule: ListChecks, save: Save,
  saved: BookmarkCheck, savings: PiggyBank, schedule: Clock, science: FlaskConical, search: Search,
  shield: Shield, square_foot: Ruler, ssid_chart: ChartSpline, straighten: Ruler, supervisor_account: Users,
  sync: RefreshCw, table_chart: Table, table_rows: Rows3, task_alt: CircleCheckBig, thermostat: Thermometer,
  trending_down: TrendingDown, tune: SlidersHorizontal, upload_file: FileUp, verified_user: ShieldCheck,
  view_week: Columns3, warning: TriangleAlert, water_drop: Droplet, wb_sunny: Sun, window: AppWindow,
};

/** Felles ikon (Lucide). Dekorativt (aria-hidden) med mindre `label` er satt. */
export default function Icon({
  name,
  size = 18,
  className = "",
  label,
}: {
  name: string;
  size?: number;
  className?: string;
  label?: string;
  /** Beholdt for bakoverkompatibilitet; Lucide-ikoner er alltid strekbaserte. */
  filled?: boolean;
}) {
  const Ikon = IKONER[name];
  if (!Ikon && process.env.NODE_ENV !== "production") console.warn(`[Icon] mangler ikon for «${name}»`);
  const Komp = Ikon ?? Info;
  return (
    <Komp
      size={size}
      strokeWidth={1.75}
      className={`inline-block shrink-0 ${className}`}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
    />
  );
}
