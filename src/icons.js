import {
  Activity, ArrowDownUp, ArrowRight, ArrowUpRight, Box, CarFront, ChevronDown, ChevronLeft, ChevronRight,
  CircleHelp, CircleDot, CloudUpload, Download, ExternalLink, FileUp, Gem, Grid2X2, History, Layers,
  List, Package, Paintbrush, Plus, Radio, RefreshCw, Search, Settings, Shield, Sparkles, Tag, Trophy,
  Upload, UserRound, X, Zap, createElement,
} from 'lucide';

const icons = {
  Activity, ArrowDownUp, ArrowRight, ArrowUpRight, Box, CarFront, ChevronDown, ChevronLeft, ChevronRight,
  CircleHelp, CircleDot, CloudUpload, Download, ExternalLink, FileUp, Gem, Grid2X2, History, Layers,
  List, Package, Paintbrush, Plus, Radio, RefreshCw, Search, Settings, Shield, Sparkles, Tag, Trophy,
  Upload, UserRound, X, Zap,
};

export function icon(name, className = '') {
  return createElement(icons[name], { class: className, 'aria-hidden': 'true', 'stroke-width': '1.8' }).outerHTML;
}
