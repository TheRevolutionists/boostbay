import {
  Activity, ArrowDownUp, ArrowRight, ArrowUpRight, Box, CarFront, ChevronDown, ChevronLeft, ChevronRight,
  CircleHelp, CircleDot, CloudUpload, Download, ExternalLink, FileUp, Gem, Grid2X2, History, Layers,
  List, Package, Paintbrush, Plus, Radio, RefreshCw, Search, Settings, Shield, Sparkles, Tag, Trophy,
  Upload, UserRound, X, Zap, createElement,
  AudioLines, Check, Copy, Crown, Diamond, Disc3, DraftingCompass, Flag, Frame,
  Globe, ImagePlus, Link2, Medal, Palette, PanelTop, Rocket, Share2, Star,
  SwatchBook, Waves, UserRoundPlus, Trash2,
  Award, CalendarDays, ChartNoAxesCombined, ClipboardList, Clock3, Compass, Film, MessageCircle, Mic, Target, Undo2,
} from 'lucide';

const icons = {
  Activity, ArrowDownUp, ArrowRight, ArrowUpRight, Box, CarFront, ChevronDown, ChevronLeft, ChevronRight,
  CircleHelp, CircleDot, CloudUpload, Download, ExternalLink, FileUp, Gem, Grid2X2, History, Layers,
  List, Package, Paintbrush, Plus, Radio, RefreshCw, Search, Settings, Shield, Sparkles, Tag, Trophy,
  Upload, UserRound, X, Zap,
  AudioLines, Check, Copy, Crown, Diamond, Disc3, DraftingCompass, Flag, Frame,
  Globe, ImagePlus, Link2, Medal, Palette, PanelTop, Rocket, Share2, Star,
  SwatchBook, Waves, UserRoundPlus, Trash2,
  Award, CalendarDays, ChartNoAxesCombined, ClipboardList, Clock3, Compass, Film, MessageCircle, Mic, Target, Undo2,
};

export function icon(name, className = '') {
  return createElement(icons[name], { class: className, 'aria-hidden': 'true', 'stroke-width': '1.8' }).outerHTML;
}

const collectionIcons = {
  'All items': 'Package', Cars: 'CarFront', Decals: 'Layers', Wheels: 'Disc3',
  Boosts: 'Rocket', 'Goal Explosions': 'Sparkles', Titles: 'Medal', Toppers: 'Star',
  Antennas: 'Flag', Trails: 'Waves', 'Paint Finishes': 'SwatchBook', Banners: 'PanelTop',
  'Avatar Borders': 'Frame', Anthems: 'AudioLines', Blueprints: 'DraftingCompass',
};

export const itemIcon = (category) => icon(collectionIcons[category] || 'Box');

export function rankBadge(rank) {
  const tier = rank.toLowerCase();
  if (tier.startsWith('supersonic legend')) return { theme: 'supersonic', symbol: 'Star' };
  if (tier.startsWith('grand champion')) return { theme: 'grand', symbol: 'Crown' };
  if (tier.startsWith('champion')) return { theme: 'champion', symbol: 'Trophy' };
  if (tier.startsWith('diamond')) return { theme: 'diamond', symbol: 'Gem' };
  if (tier.startsWith('platinum')) return { theme: 'platinum', symbol: 'Diamond' };
  const metal = ['gold', 'silver', 'bronze'].find((name) => tier.startsWith(name));
  return metal ? { theme: metal, symbol: 'Medal' } : { theme: 'unranked', symbol: 'Shield' };
}
